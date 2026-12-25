// Starts a throwaway local Convex backend from a temp copy of convex/, so the real deployment is never touched.
import { execFileSync, spawn } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { ConvexHttpClient } from "convex/browser";
import { anyApi } from "convex/server";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "../..");
const CLI = path.join(REPO, "node_modules/convex/bin/main.js");
export const SECRETS = { toN8n: randomUUID(), toConvex: randomUUID() };

// All waits divided by 20, so their order stays the same. Production needs up to 34 minutes for one event.
export const SHORT_WAITS = [
  ["CLAIM_WAIT_MS = 60 * 1000", "CLAIM_WAIT_MS = 3 * 1000"],
  ["CLAIM_LEASE_MS = 15 * 60 * 1000", "CLAIM_LEASE_MS = 45 * 1000"],
  ["AbortSignal.timeout(10_000)", "AbortSignal.timeout(500)"],
  ["10_000 * 4 ** (attempts - 1)", "500 * 4 ** (attempts - 1)"],
];

export const hmac = (secret, timestamp, scope, body) =>
  createHmac("sha256", secret)
    .update(`${timestamp}.${scope}.${body}`)
    .digest("hex");

export async function until(what, seconds, check) {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const result = await check();
    if (result) return result;
    await sleep(200);
  }
  throw new Error(`Timed out after ${seconds} s: ${what}`);
}

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

const run = (command, args, options) =>
  execFileSync(command, args, { encoding: "utf8", ...options });

/** `ref` takes convex/ from a git commit, otherwise the working tree is used. */
export async function startBackend({ webhookUrl, ref, replace = [] }) {
  // realpath, because macOS reports the temp folder of a process without the /var symlink.
  const dir = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "lendloop-stress-")),
  );
  let cli;
  const stop = () => {
    try {
      // The backend is a child of the CLI, so the whole process group must end. Nothing in it is worth saving.
      if (cli?.pid) process.kill(-cli.pid, "SIGKILL");
    } catch (e) {
      if (e.code !== "ESRCH") throw e;
    } finally {
      cli = undefined;
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10 });
    }
  };
  // Also covers a crash and Ctrl+C while the backend still starts.
  process.once("exit", stop);

  try {
    if (ref) {
      const tar = execFileSync("git", ["archive", ref, "convex"], {
        cwd: REPO,
      });
      execFileSync("tar", ["-x", "-C", dir], { input: tar });
    } else {
      fs.cpSync(path.join(REPO, "convex"), path.join(dir, "convex"), {
        recursive: true,
      });
    }
    for (const file of ["package.json", "tsconfig.json"])
      fs.copyFileSync(path.join(REPO, file), path.join(dir, file));
    fs.symlinkSync(
      path.join(REPO, "node_modules"),
      path.join(dir, "node_modules"),
    );
    fs.copyFileSync(
      path.join(HERE, "seed.js"),
      path.join(dir, "convex/seed.js"),
    );
    // Without this, the CLI also installs agent files.
    fs.writeFileSync(
      path.join(dir, "convex.json"),
      '{"aiFiles":{"enabled":false}}',
    );
    const automation = path.join(dir, "convex/automation.ts");
    let source = fs.readFileSync(automation, "utf8");
    for (const [from, to] of replace) {
      if (source.split(from).length !== 2)
        throw new Error(`Expected "${from}" exactly once in automation.ts`);
      source = source.replace(from, to);
    }
    fs.writeFileSync(automation, source);

    // Only these variables, so a CONVEX_DEPLOYMENT or deploy key in the shell cannot redirect the CLI.
    const env = {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      TMPDIR: os.tmpdir(),
      CONVEX_AGENT_MODE: "anonymous",
    };
    const cloudPort = await freePort();
    const sitePort = await freePort();
    let log = "";
    cli = spawn(
      process.execPath,
      [
        CLI,
        "dev",
        "--typecheck=disable",
        `--local-cloud-port=${cloudPort}`,
        `--local-site-port=${sitePort}`,
      ],
      { cwd: dir, env, detached: true, stdio: ["ignore", "pipe", "pipe"] },
    );
    const onOutput = (chunk) => (log += chunk);
    cli.stdout.on("data", onOutput);
    cli.stderr.on("data", onOutput);
    const waitFor = (what, check) =>
      until(what, 240, () => {
        if (cli.exitCode !== null || cli.signalCode)
          throw new Error("convex dev stopped");
        return check();
      }).catch((e) => {
        throw new Error(`${e.message}\n${log}`);
      });

    const url = `http://127.0.0.1:${cloudPort}`;
    const configFile = path.join(dir, ".convex/local/default/config.json");
    await waitFor("the backend did not start", async () => {
      const answer = await fetch(`${url}/instance_name`).catch(() => null);
      return answer?.ok && fs.existsSync(configFile);
    });

    // Every local agent deployment has the same name, so check the process behind the port instead.
    const pid = run("lsof", [
      "-nP",
      "-t",
      `-iTCP:${cloudPort}`,
      "-sTCP:LISTEN",
    ]);
    const command = run("ps", ["-ww", "-o", "command=", "-p", pid.trim()]);
    if (!command.includes(path.join(dir, ".convex/local/default")))
      throw new Error(`Port ${cloudPort} does not belong to the temp copy`);
    const { adminKey, ports, backendVersion } = JSON.parse(
      fs.readFileSync(configFile, "utf8"),
    );
    if (ports.cloud !== cloudPort || ports.site !== sitePort)
      throw new Error("The temp deployment uses other ports than requested");

    const variables = {
      CLERK_JWT_ISSUER_DOMAIN: "https://stress.invalid",
      CONVEX_TO_N8N_SECRET: SECRETS.toN8n,
      N8N_TO_CONVEX_SECRET: SECRETS.toConvex,
      N8N_WEBHOOK_URL: webhookUrl,
    };
    // The endpoint behind "convex env set". Four CLI starts would take much longer.
    const saved = await fetch(`${url}/api/update_environment_variables`, {
      method: "POST",
      headers: {
        authorization: `Convex ${adminKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        changes: Object.entries(variables).map(([name, value]) => ({
          name,
          value,
        })),
      }),
    });
    if (!saved.ok)
      throw new Error(`Setting variables failed: ${await saved.text()}`);
    await waitFor("the functions were not pushed", () =>
      log.includes("Convex functions ready"),
    );

    // A new client per caller, because one client sends its mutations one after another.
    const client = (name) => {
      const c = new ConvexHttpClient(url, { logger: false });
      if (name === null) return c;
      c.setAdminAuth(
        adminKey,
        name && {
          issuer: "https://stress.invalid",
          subject: name,
          name: `${name} Smith`,
          email: `${name.toLowerCase()}@example.com`,
        },
      );
      return c;
    };
    const lostCalls = [];
    return {
      stop,
      backendVersion,
      as: client,
      admin: client(),
      insert: (table, docs) =>
        client().mutation(anyApi.seed.insert, { table, docs }),
      dump: (table) => client().query(anyApi.seed.dump, { table }),
      lostCalls,
      /** A signed call as n8n makes it, with its three tries when the connection breaks. An error answer is not repeated. */
      async signed(endpoint, body, tries = 3) {
        const raw = JSON.stringify(body);
        const timestamp = String(Math.floor(Date.now() / 1000));
        const response = await fetch(
          `http://127.0.0.1:${sitePort}${endpoint}`,
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-lendloop-timestamp": timestamp,
              "x-lendloop-signature": hmac(
                SECRETS.toConvex,
                timestamp,
                endpoint,
                raw,
              ),
            },
            body: raw,
          },
        ).catch((e) => {
          lostCalls.push(`${endpoint}: ${e.cause ?? e}`);
          if (tries === 1) throw e;
        });
        if (!response) {
          await sleep(2000);
          return this.signed(endpoint, body, tries - 1);
        }
        const text = await response.text();
        if (!response.ok)
          throw new Error(`${endpoint} answered ${response.status}: ${text}`);
        return JSON.parse(text);
      },
    };
  } catch (e) {
    stop();
    throw e;
  }
}
