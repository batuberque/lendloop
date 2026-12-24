import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { httpAction, type ActionCtx } from "./_generated/server";
import { verify } from "./lib/signature";

const http = httpRouter();

/** Registers a POST endpoint that runs `handler` only when the n8n signature is valid. */
function signedRoute(
  path: string,
  handler: (ctx: ActionCtx, body: Record<string, unknown>) => Promise<unknown>,
) {
  http.route({
    path,
    method: "POST",
    handler: httpAction(async (ctx, request) => {
      const secret = process.env.N8N_TO_CONVEX_SECRET;
      if (!secret) return new Response("Not configured", { status: 503 });
      const body = await request.text();
      const valid = await verify(secret, {
        timestamp: request.headers.get("x-lendloop-timestamp"),
        signature: request.headers.get("x-lendloop-signature"),
        scope: path,
        body,
        now: Date.now(),
      });
      if (!valid) return new Response("Invalid signature", { status: 401 });
      let input: unknown;
      try {
        input = JSON.parse(body);
      } catch {
        return new Response("Invalid JSON", { status: 400 });
      }
      if (typeof input !== "object" || input === null)
        return new Response("Invalid JSON", { status: 400 });
      try {
        return Response.json(
          await handler(ctx, input as Record<string, unknown>),
        );
      } catch (e) {
        if (e instanceof InputError)
          return new Response(e.message, { status: 400 });
        throw e;
      }
    }),
  });
}

class InputError extends Error {}

/** Refuses a missing or wrong field, so a broken workflow fails its run instead of ending green. */
function text(value: unknown, max = 200) {
  if (typeof value !== "string" || !value || value.length > max)
    throw new InputError("Missing or invalid field");
  return value;
}

// Error texts may be long or empty, and refusing one would lose the report. They are cut where they are stored.
function errorText(value: unknown) {
  if (typeof value !== "string")
    throw new InputError("Missing or invalid field");
  return value;
}

function outcomeOf(value: unknown) {
  if (value !== "sent" && value !== "failed")
    throw new InputError("Unknown outcome");
  return value;
}

signedRoute("/n8n/events/claim", (ctx, b) =>
  ctx.runMutation(internal.automation.claim, {
    key: text(b.key),
    runId: text(b.runId),
  }),
);
signedRoute("/n8n/overdue", async (ctx, b) => ({
  reminders: await ctx.runMutation(internal.automation.claimOverdue, {
    runId: text(b.runId),
  }),
}));
signedRoute("/n8n/events/complete", (ctx, b) =>
  ctx.runMutation(internal.automation.complete, {
    key: text(b.key),
    runId: text(b.runId),
    outcome: outcomeOf(b.outcome),
    error: b.error === undefined ? undefined : errorText(b.error),
  }),
);
signedRoute("/n8n/failures", (ctx, b) =>
  ctx.runMutation(internal.automation.recordFailure, {
    executionId: text(b.executionId),
    workflow: text(b.workflow),
    node: text(b.node),
    message: errorText(b.message),
  }),
);

export default http;
