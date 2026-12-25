// Stress run against real local Convex backends: node scripts/stress/run.mjs
// Needs macOS or Linux with git, tar, lsof and ps. Exits with 1 when any scenario fails.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import http from "node:http";
import os from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { anyApi as api } from "convex/server";
import { hmac, SECRETS, SHORT_WAITS, startBackend, until } from "./backend.mjs";

// The last commit of main before removals were split into batches.
const BASELINE = "c8545f3";
const DAY = 24 * 60 * 60 * 1000;
const day = (offset) =>
  new Date(Date.now() + offset * DAY).toISOString().slice(0, 10);

// ---------- helpers ----------

const timed = async (work) => {
  const start = performance.now();
  const value = await work();
  return { value, ms: performance.now() - start };
};
const summary = (times) => {
  const sorted = [...times].sort((a, b) => a - b);
  const at = (p) => sorted[Math.ceil(p * sorted.length) - 1].toFixed(0);
  return `p50 ${at(0.5)} ms, p95 ${at(0.95)} ms, max ${at(1)} ms`;
};
const count = (values) =>
  values.reduce((all, v) => ({ ...all, [v]: (all[v] ?? 0) + 1 }), {});
const times = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const log = (...parts) => console.log("  ", ...parts);

/** Runs all calls at once and keeps the time and the outcome of each one. */
const together = (calls) =>
  Promise.all(
    calls.map((call) =>
      timed(() =>
        call().then(
          (value) => ({ value }),
          (error) => ({ error }),
        ),
      ).then(({ value, ms }) => ({ ...value, ms })),
    ),
  );

// ---------- fake n8n ----------

const n8n = { backend: null, chaos: false, modes: [], sends: [], errors: [] };
let runs = 0;

/** Same order as the real workflow: claim, send, report. */
async function workflowRun(backend, key) {
  const runId = `run-${++runs}`;
  try {
    const { claimed } = await backend.signed("/n8n/events/claim", {
      key,
      runId,
    });
    if (!claimed) return;
    n8n.sends.push({ key, runId });
    await sleep(Math.random() * 50);
    await backend.signed("/n8n/events/complete", {
      key,
      runId,
      outcome: "sent",
    });
  } catch (e) {
    n8n.errors.push(String(e));
  }
}

function pickMode() {
  if (!n8n.chaos) return "normal";
  const r = Math.random();
  if (r < 0.2) return "502";
  if (r < 0.35) return "hang";
  if (r < 0.55) return "accept without claim";
  if (r < 0.75) return "deliver twice";
  return "normal";
}

const fakeN8n = http.createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const timestamp = request.headers["x-lendloop-timestamp"];
  const expected = hmac(SECRETS.toN8n, timestamp, "loan-events", body);
  if (request.headers["x-lendloop-signature"] !== expected) {
    n8n.errors.push("bad signature from Convex");
    return response.writeHead(401).end();
  }
  const { backend } = n8n;
  const { key } = JSON.parse(body);
  const mode = pickMode();
  n8n.modes.push(mode);
  if (mode === "502") return response.writeHead(502).end();
  if (mode === "hang") {
    // Longer than the shortened webhook timeout. The run starts anyway, so it meets the next try of Convex.
    await sleep(700);
    void workflowRun(backend, key);
    return response.destroy();
  }
  response.writeHead(202).end();
  if (mode === "accept without claim") return;
  void workflowRun(backend, key);
  if (mode === "deliver twice") void workflowRun(backend, key);
});

// ---------- data ----------

const signUp = (b, names) =>
  Promise.all(names.map((n) => b.as(n).mutation(api.users.store, {})));
const idOf = async (b, name) => (await b.as(name).query(api.users.me, {}))._id;
const toolDoc = (ownerId, name) => ({
  ownerId,
  name,
  category: "garden",
  condition: "good",
  description: "Made by the stress run. ".repeat(10),
  removed: false,
});
const loanDoc = (toolId, ownerId, borrowerId, rest = {}) => ({
  toolId,
  ownerId,
  borrowerId,
  startDate: day(0),
  endDate: day(3),
  status: "pending",
  ...rest,
});

// ---------- scenarios ----------

async function approvals(b) {
  const names = times(50, (i) => `Approval${i}`);
  await signUp(b, ["Olive", ...names]);
  const olive = await idOf(b, "Olive");
  const [toolId] = await b.insert("tools", [toolDoc(olive, "Hammer drill")]);
  const borrowers = await Promise.all(names.map((n) => idOf(b, n)));
  const loanIds = await b.insert(
    "loans",
    borrowers.map((id) => loanDoc(toolId, olive, id)),
  );
  const results = await together(
    loanIds.map(
      (loanId) => () =>
        b.as("Olive").mutation(api.loans.decide, { loanId, approve: true }),
    ),
  );
  log(summary(results.map((r) => r.ms)));
  log(
    "losers:",
    count(
      results
        .filter((r) => r.error)
        .map(({ error }) => error.data ?? error.message),
    ),
  );
  const winners = loanIds.filter((_, i) => !results[i].error);
  assert.equal(winners.length, 1, "exactly one approval wins");
  const loans = await b.dump("loans");
  assert.deepEqual(count(loans.map((l) => l.status)), {
    approved: 1,
    pending: 49,
  });
  const [tool] = await b.dump("tools");
  assert.equal(tool.activeLoanId, winners[0], "the tool points to the winner");
  const events = await b.dump("automationEvents");
  assert.deepEqual(
    events.map((e) => e.loanId),
    winners,
    "one notification",
  );
}

async function claims(b) {
  await signUp(b, ["Clara", "Carl"]);
  const [owner, borrower] = [await idOf(b, "Clara"), await idOf(b, "Carl")];
  const [toolId] = await b.insert("tools", [toolDoc(owner, "Ladder")]);
  const [loanId] = await b.insert("loans", [loanDoc(toolId, owner, borrower)]);
  const key = `${loanId}:request_created:pending`;
  await b.insert("automationEvents", [
    {
      key,
      loanId,
      kind: "request_created",
      loanStatus: "pending",
      recipientId: owner,
      state: "queued",
      attempts: 0,
      updatedAt: Date.now(),
    },
  ]);
  const results = await together(
    times(
      50,
      (i) => () => b.signed("/n8n/events/claim", { key, runId: `claim-${i}` }),
    ),
  );
  log(summary(results.map((r) => r.ms)));
  log(
    "answers:",
    count(results.map((r) => r.error?.message ?? `claimed ${r.value.claimed}`)),
  );
  assert.equal(results.filter((r) => r.error).length, 0, "every call answers");
  const winners = results.flatMap((r, i) => (r.value.claimed ? [i] : []));
  assert.equal(winners.length, 1, "exactly one run gets the claim");
  const event = (await b.dump("automationEvents")).find((e) => e.key === key);
  assert.equal(event.state, "sending");
  assert.equal(event.runId, `claim-${winners[0]}`);
}

/** Returns the error of the removal, so the baseline can be compared. */
async function removal(b) {
  await signUp(b, ["Rita", "Rob"]);
  const [owner, borrower] = [await idOf(b, "Rita"), await idOf(b, "Rob")];
  const [toolId] = await b.insert("tools", [toolDoc(owner, "Chainsaw")]);
  const ids = new Set(
    await b.insert(
      "loans",
      times(501, () => loanDoc(toolId, owner, borrower)),
    ),
  );
  const mine = async (table, field) =>
    (await b.dump(table)).filter((row) => ids.has(row[field]));
  const statuses = async () =>
    count((await mine("loans", "_id")).map((l) => l.status));

  const start = performance.now();
  const since = () => `${((performance.now() - start) / 1000).toFixed(1)} s`;
  const [{ error, ms }] = await together([
    () => b.as("Rita").mutation(api.tools.remove, { toolId }),
  ]);
  log(`remove answered in ${ms.toFixed(0)} ms, ${error ? "failed" : "ok"}`);
  if (error) {
    log("status of the 501 requests:", await statuses());
    return error;
  }
  await until("all 501 declined", 60, async () => {
    return (await statuses()).declined === 501;
  });
  log(`all 501 declined after ${since()}`);
  await until("all 501 borrowers notified", 180, async () => {
    const events = await mine("automationEvents", "loanId");
    assert.ok(events.length <= 501, "one notification per request");
    return events.filter((e) => e.state === "sent").length === 501;
  });
  log(`all 501 notifications sent after ${since()}`);
}

async function baselineRemoval(b) {
  const error = await removal(b);
  assert.ok(error, `${BASELINE} was expected to fail here`);
  log("error:", error.message);
}

async function reads(b) {
  const lenders = times(4, (i) => `Lender${i}`);
  const readers = times(10, (i) => `Reader${i}`);
  await signUp(b, ["Ada", ...lenders, ...readers]);
  await b.admin.mutation(api.users.setRole, {
    email: "ada@example.com",
    role: "admin",
  });
  const reader = await idOf(b, "Reader0");
  let owner, toolIds;
  for (const name of lenders) {
    owner = await idOf(b, name);
    toolIds = await b.insert(
      "tools",
      times(50, (i) => toolDoc(owner, `Tool ${i}`)),
    );
  }
  const loanIds = await b.insert(
    "loans",
    times(200, (i) => loanDoc(toolIds[i % 50], owner, reader)),
  );
  await b.insert(
    "automationEvents",
    loanIds.flatMap((loanId) =>
      times(3, (i) => ({
        key: `${loanId}:read:${i}`,
        loanId,
        kind: "status_changed",
        loanStatus: "pending",
        recipientId: owner,
        state: "sent",
        attempts: 0,
        updatedAt: Date.now(),
      })),
    ),
  );
  // Who asks is fixed for two lists: only this lender has 200 loans, only an admin sees all.
  const lists = {
    "tools.list": (c) => b.as(readers[c]).query(api.tools.list, {}),
    "loans.incoming": () => b.as(lenders[3]).query(api.loans.incoming, {}),
    "loans.listAll": () => b.as("Ada").query(api.loans.listAll, {}),
    "tools.listPublic": () => b.as(null).query(api.tools.listPublic, {}),
  };
  const measure = async (title) => {
    const start = performance.now();
    const all = Object.fromEntries(Object.keys(lists).map((k) => [k, []]));
    await Promise.all(
      readers.map(async (_, c) => {
        for (let round = 0; round < 30; round++)
          for (const [name, read] of Object.entries(lists))
            all[name].push(...(await together([() => read(c)])));
      }),
    );
    const seconds = (performance.now() - start) / 1000;
    log(
      `${title}: 10 clients, 1200 reads, ${(1200 / seconds).toFixed(0)} per second`,
    );
    for (const [name, results] of Object.entries(all)) {
      const errors = results.filter((r) => r.error);
      log(
        `  ${name}: ${summary(results.map((r) => r.ms))}, errors ${errors.length}`,
      );
      if (errors.length) log("  ", count(errors.map((r) => r.error.message)));
      assert.equal(errors.length, 0, `${name} has no errors`);
      assert.ok(
        results.every((r) => r.value.length === 200),
        `${name} returns 200 rows`,
      );
    }
  };
  await measure("quiet, Convex may answer from its cache");

  // Every list reads this tool, so each edit makes all four cached results useless.
  let writing = true;
  const edits = [];
  const writer = (async () => {
    while (writing) {
      edits.push(
        ...(await together([
          () =>
            b.as(lenders[3]).mutation(api.tools.update, {
              toolId: toolIds[0],
              name: `Edit ${edits.length}`,
              category: "garden",
              condition: "good",
              description: "",
            }),
        ])),
      );
    }
  })();
  try {
    await measure("while one lender edits a listing without pause");
  } finally {
    writing = false;
    await writer;
  }
  log(`  ${edits.length} edits: ${summary(edits.map((r) => r.ms))}`);
  assert.equal(edits.filter((r) => r.error).length, 0, "every edit works");
}

async function overdue(b) {
  await signUp(b, ["Owen", "Oda"]);
  const [owner, borrower] = [await idOf(b, "Owen"), await idOf(b, "Oda")];
  const [toolId] = await b.insert("tools", [toolDoc(owner, "Tent")]);
  // The approved loan of the first scenario ends in the future, so it is not part of this.
  await b.insert(
    "loans",
    times(200, () =>
      loanDoc(toolId, owner, borrower, {
        startDate: day(-9),
        endDate: day(-2),
        status: "approved",
      }),
    ),
  );
  const fetchReminders = (runId) =>
    timed(async () => (await b.signed("/n8n/overdue", { runId })).reminders);
  const first = await fetchReminders("overdue-1");
  log(
    `first call: ${first.value.length} reminders in ${first.ms.toFixed(0)} ms`,
  );
  assert.equal(new Set(first.value.map((r) => r.key)).size, 200);
  const second = await fetchReminders("overdue-2");
  log(
    `second run: ${second.value.length} reminders in ${second.ms.toFixed(0)} ms`,
  );
  assert.equal(second.value.length, 0, "a second run gets nothing");
  // The HTTP node of n8n has no batching set, so it sends the results of all 200 items at once.
  const report = () =>
    together(
      first.value.map(
        ({ key }) =>
          () =>
            b.signed("/n8n/events/complete", {
              key,
              runId: "overdue-1",
              outcome: "sent",
            }),
      ),
    );
  // The second round is what a retry of the n8n node does.
  for (const [title, updated] of [
    ["200 results at once", true],
    ["the same 200 again", false],
  ]) {
    const results = await report();
    const answers = count(
      results.map((r) => r.error?.message ?? `updated ${r.value.updated}`),
    );
    log(`${title}: ${summary(results.map((r) => r.ms))}`, answers);
    // A result can be saved while its answer gets lost. The repeated call then changes nothing.
    if (updated && b.lostCalls.length)
      assert.equal(results.filter((r) => r.error).length, 0);
    else assert.deepEqual(answers, { [`updated ${updated}`]: 200 });
  }
  const states = (await b.dump("automationEvents"))
    .filter((e) => e.kind === "overdue_reminder")
    .map((e) => e.state);
  assert.deepEqual(count(states), { sent: 200 });
}

async function chaos(b) {
  n8n.chaos = true;
  n8n.modes = [];
  n8n.sends = [];
  const names = times(5, (i) => `Chaos${i}`);
  await signUp(b, ["Cora", ...names]);
  const owner = await idOf(b, "Cora");
  const toolIds = await b.insert(
    "tools",
    times(50, (i) => toolDoc(owner, `Tool ${i}`)),
  );
  const start = performance.now();
  // 50 requests and 50 answers make 100 events. A short pause lets some first notices go out and others be overtaken.
  await Promise.all(
    toolIds.map(async (toolId, i) => {
      const borrower = b.as(names[i % names.length]);
      const loanId = await borrower.mutation(api.loans.request, {
        toolId,
        startDate: day(0),
        endDate: day(3),
      });
      await sleep(Math.random() * 6000);
      if (i % 5 === 0) await borrower.mutation(api.loans.cancel, { loanId });
      else
        await b
          .as("Cora")
          .mutation(api.loans.decide, { loanId, approve: i % 2 === 0 });
    }),
  );
  const allFinal = (rows) =>
    rows.every((e) => ["sent", "failed", "skipped"].includes(e.state));
  const first = await until("every event is final", 240, async () => {
    const rows = await b.dump("automationEvents");
    return allFinal(rows) && rows;
  });
  log(
    `${first.length} events final after ${((performance.now() - start) / 1000).toFixed(0)} s:`,
    count(first.map((e) => e.state)),
  );
  log("webhook calls:", count(n8n.modes));
  // Late runs and old timers may do one thing only: a slow run can still claim and send a "failed" event.
  await sleep(5000);
  const events = await b.dump("automationEvents");
  assert.ok(allFinal(events), "every event is still final");
  const changes = first.flatMap(({ key, state }) => {
    const now = events.find((e) => e.key === key).state;
    return now === state ? [] : [`${state} -> ${now}`];
  });
  log("changes in the next 5 s:", count(changes));
  assert.ok(
    changes.every((c) => c === "failed -> sent"),
    "sent and skipped are final",
  );
  assert.equal(events.length, 100);
  assert.equal(new Set(n8n.modes).size, 5, "every kind of trouble happened");
  const sends = count(n8n.sends.map((s) => s.key));
  for (const e of events)
    assert.equal(
      sends[e.key] ?? 0,
      e.state === "sent" ? 1 : 0,
      `${e.key} is ${e.state} and was sent ${sends[e.key] ?? 0} times`,
    );
  log(`${n8n.sends.length} sends, none twice`);
}

// ---------- run ----------

let failed = 0;

async function onBackend(title, options, scenarios) {
  console.log(`\n== ${title}`);
  const { value: b, ms } = await timed(() =>
    startBackend({ webhookUrl, ...options }),
  );
  n8n.backend = b;
  log(`${b.backendVersion}, started in ${(ms / 1000).toFixed(1)} s`);
  try {
    for (const [name, scenario] of scenarios) {
      console.log(`\n${name}`);
      n8n.errors = [];
      b.lostCalls.length = 0;
      const start = performance.now();
      try {
        await scenario(b);
        if (b.lostCalls.length)
          log("BROKEN CONNECTIONS, repeated:", count(b.lostCalls));
        assert.deepEqual(n8n.errors, [], "the fake n8n saw no errors");
        console.log(
          `   PASS (${((performance.now() - start) / 1000).toFixed(1)} s)`,
        );
      } catch (e) {
        failed++;
        console.log("   FAIL", e);
      }
    }
  } finally {
    b.stop();
  }
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
  process.once(signal, () => process.exit(1));

await new Promise((resolve) => fakeN8n.listen(0, "127.0.0.1", resolve));
const webhookUrl = `http://127.0.0.1:${fakeN8n.address().port}/webhook`;
const git = (...args) =>
  execFileSync("git", args, {
    cwd: import.meta.dirname,
    encoding: "utf8",
  }).trim();
console.log(new Date().toISOString());
console.log(
  `${os.cpus()[0].model}, ${os.cpus().length} cores, ${os.totalmem() / 2 ** 30} GB, ${os.platform()} ${os.release()}, Node ${process.version}`,
);
console.log(
  `convex/ at ${git("rev-parse", "--short", "HEAD")}${git("status", "--porcelain", "../../convex") && " with uncommitted changes"}`,
);

try {
  await onBackend("convex/ of the working tree, unchanged", {}, [
    ["1. 50 approvals at once for one tool", approvals],
    ["2. 50 claims at once for one event", claims],
    [
      "3. Remove a tool with 501 pending requests",
      async (b) => assert.ifError(await removal(b)),
    ],
    // Before the overdue loans, because those would fill listAll and hide the loans that the edits touch.
    ["5. Lists at their 200 row cap", reads],
    ["4. 200 overdue loans", overdue],
  ]);
  await onBackend(`convex/ of commit ${BASELINE}`, { ref: BASELINE }, [
    ["3b. The same removal must fail here", baselineRemoval],
  ]);
  await onBackend(
    "convex/ of the working tree, SHORTENED waits (production waits / 20)",
    { replace: SHORT_WAITS },
    [["6. Unreliable n8n", chaos]],
  );
} catch (e) {
  failed++;
  console.error(e);
}
console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
process.exit(failed ? 1 : 0);
