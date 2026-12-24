// @vitest-environment node
import { createHmac } from "node:crypto";
import { expect, test } from "vitest";
import { sign, verify } from "../convex/lib/signature";
import errors from "./workflows/automation-errors.json";
import notifications from "./workflows/loan-notifications.json";
import overdue from "./workflows/overdue-reminders.json";
import signedCall from "./workflows/signed-call-to-convex.json";

type Node = {
  name: string;
  parameters: object;
  credentials?: object;
  retryOnFail?: boolean;
};

/** Runs the code of one exported node on one item. The Crypto nodes in between are replaced by `hmac`. */
async function runNode(
  nodes: Node[],
  name: string,
  item: { json: object; binary?: object },
  rawBody = "",
) {
  const { jsCode } = nodes.find((n) => n.name === name)!.parameters as {
    jsCode: string;
  };
  const run = new Function("$input", `return (async () => {${jsCode}\n})()`);
  const context = {
    helpers: { getBinaryDataBuffer: async () => Buffer.from(rawBody) },
  };
  const input = { first: () => item, all: () => [item] };
  return (await run.call(context, input))[0].json;
}

const hmac = (secret: string, text: string) =>
  createHmac("sha256", secret).update(text).digest("hex");
const now = () => String(Math.floor(Date.now() / 1000));

async function receive(headers: Record<string, string>, body: string) {
  const read = await runNode(
    notifications.nodes,
    "Read raw body",
    { json: { headers }, binary: { data: {} } },
    body,
  );
  const expected = hmac("secret", read.toSign);
  return await runNode(notifications.nodes, "Compare", {
    json: { ...read, expected },
  });
}

test("n8n accepts what Convex signs and refuses everything else", async () => {
  const body = '{"key":"k","toolName":"Bohrer für Ötzi"}';
  const headers = async (secret: string, timestamp: string) => ({
    "x-lendloop-timestamp": timestamp,
    "x-lendloop-signature": await sign(secret, timestamp, "loan-events", body),
  });
  const good = await headers("secret", now());
  const refused = { valid: false, event: null };

  expect(await receive(good, body)).toEqual({
    valid: true,
    event: JSON.parse(body),
  });
  expect(await receive(good, body.replace("k", "x"))).toEqual(refused);
  expect(await receive(await headers("guess", now()), body)).toEqual(refused);
  const old = String(Number(now()) - 360);
  expect(await receive(await headers("secret", old), body)).toEqual(refused);
  expect(await receive({}, body)).toEqual(refused);
});

test("Convex accepts what n8n signs, for that endpoint only", async () => {
  const call = await runNode(signedCall.nodes, "Prepare text to sign", {
    json: { path: "/n8n/overdue", body: { runId: "7" } },
  });
  const check = (scope: string) =>
    verify("secret", {
      timestamp: call.timestamp,
      signature: hmac("secret", call.toSign),
      scope,
      body: call.body,
      now: Date.now(),
    });
  expect(await check("/n8n/overdue")).toBe(true);
  expect(await check("/n8n/failures")).toBe(false);
});

test("no exported workflow holds a secret, and no failed run stays unseen", () => {
  for (const { nodes } of [errors, notifications, overdue, signedCall])
    for (const { credentials = {} } of nodes as Node[])
      for (const credential of Object.values(credentials))
        expect(Object.keys(credential).sort()).toEqual(["id", "name"]);
  for (const { settings } of [notifications, overdue])
    expect(settings.errorWorkflow).toBe(errors.id);
  const post = (signedCall.nodes as Node[]).find(
    (n) => n.name === "POST to Convex",
  );
  expect(post?.retryOnFail).toBe(true);
});
