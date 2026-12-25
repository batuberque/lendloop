/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { isoDay } from "./lib/dates";
import schema from "./schema";

// The rules one by one are in lendloop.test.ts. This file tries every combination, then random sequences.

const modules = import.meta.glob("./**/*.ts");
const DAY_MS = 24 * 60 * 60_000;
const drill = {
  name: "Hammer drill",
  category: "power tools" as const,
  condition: "good" as const,
  description: "",
};
type Status = Doc<"loans">["status"];
type EventState = Doc<"automationEvents">["state"];

async function setup() {
  const t = convexTest(schema, modules);
  const [owner, borrower, stranger, admin] = ["Olive", "Ben", "Sam", "Ada"].map(
    (name) =>
      t.withIdentity({
        name,
        email: `${name.toLowerCase()}@example.com`,
        subject: name,
      }),
  );
  const actors = { owner, borrower, stranger, admin };
  for (const actor of Object.values(actors))
    await actor.mutation(api.users.store, {});
  await t.mutation(internal.users.setRole, {
    email: "ada@example.com",
    role: "admin",
  });
  const toolId = await owner.mutation(api.tools.create, drill);
  const requestLoan = (who: typeof owner, id: Id<"tools">) =>
    who.mutation(api.loans.request, {
      toolId: id,
      startDate: isoDay(Date.now()),
      endDate: isoDay(Date.now() + 2 * DAY_MS),
    });
  return { t, actors, toolId, requestLoan };
}
type T = Awaited<ReturnType<typeof setup>>["t"];

/** Everything a transition can touch. The scheduled jobs show a delivery that should not have started. */
const snapshot = (t: T) =>
  t.run(async (ctx) => ({
    loans: await ctx.db.query("loans").collect(),
    tools: await ctx.db.query("tools").collect(),
    events: await ctx.db.query("automationEvents").collect(),
    jobs: await ctx.db.system.query("_scheduled_functions").collect(),
  }));

/** The error as a value, because `rejects` leaves the label out of its message when nothing was thrown. */
const outcomeOf = (attempt: Promise<unknown>) =>
  attempt.catch((e: unknown) => e);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse("2026-12-24T10:00:00Z"));
  vi.stubEnv("CONVEX_TO_N8N_SECRET", "outbound-secret");
  vi.stubEnv("N8N_WEBHOOK_URL", "https://n8n.test/webhook");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("every loan status, action and actor", () => {
  type Actors = Awaited<ReturnType<typeof setup>>["actors"];
  type Actor = Actors[keyof Actors];
  const actions = {
    approve: (who: Actor, loanId: Id<"loans">) =>
      who.mutation(api.loans.decide, { loanId, approve: true }),
    decline: (who: Actor, loanId: Id<"loans">) =>
      who.mutation(api.loans.decide, { loanId, approve: false }),
    cancel: (who: Actor, loanId: Id<"loans">) =>
      who.mutation(api.loans.cancel, { loanId }),
    markReturned: (who: Actor, loanId: Id<"loans">) =>
      who.mutation(api.loans.markReturned, { loanId }),
  };
  type Action = keyof typeof actions;

  const pathTo: Record<Status, [Action, keyof Actors][]> = {
    pending: [],
    approved: [["approve", "owner"]],
    declined: [["decline", "owner"]],
    cancelled: [["cancel", "borrower"]],
    returned: [
      ["approve", "owner"],
      ["markReturned", "owner"],
    ],
  };
  // The whole table. A combination that is not listed must be refused.
  const allowed: Record<string, { to: Status; tells: keyof Actors }> = {
    "pending approve owner": { to: "approved", tells: "borrower" },
    "pending decline owner": { to: "declined", tells: "borrower" },
    "pending cancel borrower": { to: "cancelled", tells: "owner" },
    "approved markReturned owner": { to: "returned", tells: "borrower" },
  };

  test.each(Object.keys(pathTo) as Status[])("from %s", async (from) => {
    for (const action of Object.keys(actions) as Action[])
      for (const actor of ["owner", "borrower", "stranger", "admin"] as const) {
        const label = `${from} ${action} ${actor}`;
        const { t, actors, toolId, requestLoan } = await setup();
        const loanId = await requestLoan(actors.borrower, toolId);
        for (const [step, who] of pathTo[from])
          await actions[step](actors[who], loanId);
        const before = await snapshot(t);
        expect(before.loans[0].status, label).toBe(from);
        const attempt = actions[action](actors[actor], loanId);

        const expected = allowed[label];
        if (!expected) {
          expect(await outcomeOf(attempt), label).toBeInstanceOf(ConvexError);
          expect(await snapshot(t), label).toEqual(before);
          continue;
        }
        await attempt;
        const { loans, tools, events } = await snapshot(t);
        expect(loans, label).toEqual([
          { ...before.loans[0], status: expected.to },
        ]);
        expect(tools[0].activeLoanId, label).toBe(
          expected.to === "approved" ? loanId : undefined,
        );
        // Nothing was delivered yet, so every older notice is out of date.
        expect(
          events.map((e) => e.state),
          label,
        ).toEqual([...before.events.map(() => "skipped"), "queued"]);
        const told = await actors[expected.tells].query(api.users.me, {});
        expect(events.at(-1), label).toMatchObject({
          loanStatus: expected.to,
          recipientId: told!._id,
        });
      }
  });
});

describe("every event state and call", () => {
  const states = ["queued", "sending", "sent", "failed", "skipped"] as const;
  // The row was claimed by run-1, sent again once by an admin, and has one failed try since.
  const row = { runId: "run-1", resends: 1, attempts: 1, error: "old" };

  const claim = (runId: string) => (t: T, key: string) =>
    t.mutation(internal.automation.claim, { key, runId });
  const complete =
    (runId: string, outcome: "sent" | "failed") => (t: T, key: string) =>
      t.mutation(internal.automation.complete, { key, runId, outcome });
  const deliveryFailed =
    (attempt: number, resends?: number) => (t: T, key: string) =>
      t.mutation(internal.automation.deliveryFailed, {
        key,
        attempt,
        resends,
        error: "down",
      });
  const calls = {
    "claim, same run": claim("run-1"),
    "claim, other run": claim("run-2"),
    "claim, other run after the lease": (t: T, key: string) => {
      vi.setSystemTime(Date.now() + 16 * 60_000);
      return claim("run-2")(t, key);
    },
    "sent, by the holder": complete("run-1", "sent"),
    "failed, by the holder": complete("run-1", "failed"),
    "sent, by another run": complete("run-2", "sent"),
    "failed, by another run": complete("run-2", "failed"),
    "delivery failed, this try": deliveryFailed(1, 1),
    "delivery failed, older try": deliveryFailed(0, 1),
    "delivery failed, before the resend": deliveryFailed(1),
  };

  // The state after the call, in the order of `states`. "-" means refused, and nothing may change.
  type Row = (EventState | "-")[];
  type Table = Record<keyof typeof calls | "resend", Row>;
  const current: Table = {
    "claim, same run": ["sending", "sending", "-", "sending", "-"],
    "claim, other run": ["sending", "-", "-", "sending", "-"],
    "claim, other run after the lease": [
      "sending",
      "sending",
      "-",
      "sending",
      "-",
    ],
    "sent, by the holder": ["-", "sent", "-", "sent", "-"],
    "failed, by the holder": ["-", "failed", "-", "-", "-"],
    "sent, by another run": ["-", "-", "-", "-", "-"],
    "failed, by another run": ["-", "-", "-", "-", "-"],
    "delivery failed, this try": ["queued", "-", "-", "-", "-"],
    "delivery failed, older try": ["-", "-", "-", "-", "-"],
    "delivery failed, before the resend": ["-", "-", "-", "-", "-"],
    resend: ["-", "-", "-", "queued", "-"],
  };
  // Once the loan has moved on nobody may start to send, but a run that already did may still report.
  const refused: Row = ["-", "-", "-", "-", "-"];
  const outdated: Table = {
    ...current,
    "claim, same run": refused,
    "claim, other run": refused,
    "claim, other run after the lease": refused,
    resend: refused,
  };

  /** One pending loan whose only event is in the given state. */
  async function eventIn(state: EventState, loanStatus: Status, attempts = 1) {
    const s = await setup();
    const loanId = await s.requestLoan(s.actors.borrower, s.toolId);
    const { _id: eventId, key } = (await snapshot(s.t)).events[0];
    await s.t.run(async (ctx) => {
      await ctx.db.patch("loans", loanId, { status: loanStatus });
      await ctx.db.patch("automationEvents", eventId, {
        ...row,
        state,
        attempts,
        claimedAt: Date.now(),
      });
    });
    return { ...s, eventId, key };
  }

  test.each([
    ["is unchanged", "pending" as const, current],
    ["has moved on", "declined" as const, outdated],
  ])("while the loan %s", async (_, loanStatus, table) => {
    for (const [name, expectedRow] of Object.entries(table))
      for (const [i, state] of states.entries()) {
        const label = `${state}: ${name}`;
        const expected = expectedRow[i];
        const done = expected !== "-";
        const { t, actors, eventId, key } = await eventIn(state, loanStatus);
        const before = await snapshot(t);

        if (name === "resend") {
          const { events } = await actors.admin.query(
            api.automation.problems,
            {},
          );
          expect(
            events.some((e) => e.canResend),
            label,
          ).toBe(done);
          const attempt = actors.admin.mutation(api.automation.resend, {
            eventId,
          });
          if (done) await attempt;
          else
            expect(await outcomeOf(attempt), label).toBeInstanceOf(ConvexError);
        } else {
          const result = await calls[name as keyof typeof calls](t, key);
          if (result)
            expect(Object.values(result), `${label}, answer`).toEqual([done]);
        }

        const after = await snapshot(t);
        if (!done) expect(after, label).toEqual(before);
        else expect(after.events[0].state, label).toBe(expected);
      }
  });

  test("the fifth failed try is the last one, and a resend starts to count again", async () => {
    const { t, actors, eventId, key } = await eventIn("queued", "pending", 4);
    await deliveryFailed(4, 1)(t, key);
    expect((await snapshot(t)).events[0]).toMatchObject({
      state: "failed",
      attempts: 5,
    });
    await actors.admin.mutation(api.automation.resend, { eventId });
    expect((await snapshot(t)).events[0]).toMatchObject({
      state: "queued",
      attempts: 0,
    });
  });
});

describe("random sequences", () => {
  const SEEDS = 40;
  const STEPS = 60;

  /** mulberry32: the same seed always gives the same sequence. */
  function generator(seed: number) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 2 ** 32;
    };
  }

  /** Plays one sequence and adds every step that worked and every event state it saw to `seen`. */
  async function play(seed: number, trail: string[], seen: Set<string>) {
    const random = generator(seed);
    const pick = <V>(items: readonly V[]) =>
      items[Math.floor(random() * items.length)];
    const { t, actors, requestLoan } = await setup();
    const { owner, borrower, stranger, admin } = actors;
    await owner.mutation(api.tools.create, { ...drill, name: "Ladder" });
    const borrowers = new Map(
      await Promise.all(
        [borrower, stranger, admin].map(
          async (who) =>
            [(await who.query(api.users.me, {}))!._id, who] as const,
        ),
      ),
    );

    // Collected and not thrown, because `deliver` catches every error of the webhook call.
    const wrongClaims: string[] = [];
    const checkClaimed = async (key: string) => {
      const { loans, events } = await snapshot(t);
      const event = events.find((e) => e.key === key)!;
      const loan = loans.find((l) => l._id === event.loanId)!;
      if (event.loanStatus !== loan.status)
        wrongClaims.push(`${key} while ${loan.status}`);
    };
    const claim = async (key: string, runId: string) => {
      const { claimed } = await t.mutation(internal.automation.claim, {
        key,
        runId,
      });
      if (claimed) await checkClaimed(key);
      return claimed;
    };
    const complete = async (
      key: string,
      runId: string,
      outcome: "sent" | "failed",
    ) =>
      (
        await t.mutation(internal.automation.complete, { key, runId, outcome })
      ).updated;
    const crash = (executionId: string) =>
      t.mutation(internal.automation.recordFailure, {
        executionId,
        workflow: "w",
        node: "n",
        message: "boom",
      });

    let runs = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: { body: string }) => {
        const n8n = pick(["down", "loses it", "silent", "crash", "answers"]);
        if (n8n === "down") return new Response("", { status: 502 });
        const { key } = JSON.parse(init.body);
        const runId = `n8n-${++runs}`;
        if (n8n !== "loses it" && (await claim(key, runId))) {
          if (n8n === "crash") await crash(runId);
          if (n8n === "answers")
            await complete(key, runId, pick(["sent", "failed"]));
        }
        return new Response("", { status: 202 });
      }),
    );

    let last = await snapshot(t);
    const entered = new Map<Id<"loans">, Status[]>();
    async function check() {
      const now = await snapshot(t);
      expect(wrongClaims).toEqual([]);
      for (const tool of now.tools) {
        const approved = now.loans.filter(
          (l) => l.toolId === tool._id && l.status === "approved",
        );
        expect(approved.length).toBeLessThanOrEqual(1);
        expect(tool.activeLoanId).toBe(approved[0]?._id);
      }
      for (const old of last.loans)
        if (old.status !== "pending" && old.status !== "approved")
          expect(now.loans.find((l) => l._id === old._id)).toEqual(old);
      for (const old of last.events)
        if (old.state === "sent" || old.state === "skipped")
          expect(now.events.find((e) => e._id === old._id)).toEqual(old);
      for (const loan of now.loans) {
        const history = entered.get(loan._id) ?? [];
        if (history.at(-1) !== loan.status) history.push(loan.status);
        entered.set(loan._id, history);
        const events = now.events.filter((e) => e.loanId === loan._id);
        // One notice per status the loan entered, none missing and none twice.
        expect(
          events
            .filter((e) => e.kind !== "overdue_reminder")
            .map((e) => e.loanStatus),
        ).toEqual(history);
        for (const e of events)
          if (e.state === "queued") expect(e.loanStatus).toBe(loan.status);
      }
      expect(new Set(now.events.map((e) => e.key)).size).toBe(
        now.events.length,
      );
      for (const e of now.events) seen.add(`event ${e.state}`);
      last = now;
    }
    /** One timer at a time, as in lendloop.test.ts. */
    async function nextTimer() {
      vi.advanceTimersToNextTimer();
      await t.finishInProgressScheduledFunctions();
      await check();
    }

    // Each step returns false when it had nothing to do or was refused. Who may do what is the matrix above.
    const run = () => pick(["run-1", "run-2"]);
    const steps: Record<string, () => Promise<unknown>> = {
      request: () =>
        requestLoan(
          pick([...borrowers.values()]),
          pick(last.tools.filter((tool) => !tool.removed))._id,
        ),
      async decide() {
        const loan = pick(last.loans.filter((l) => l.status === "pending"));
        if (!loan) return false;
        await owner.mutation(api.loans.decide, {
          loanId: loan._id,
          approve: random() < 0.7,
        });
      },
      async cancel() {
        const loan = pick(last.loans);
        if (!loan) return false;
        await borrowers
          .get(loan.borrowerId)!
          .mutation(api.loans.cancel, { loanId: loan._id });
      },
      async markReturned() {
        const loan = pick(last.loans.filter((l) => l.status === "approved"));
        if (!loan) return false;
        await owner.mutation(api.loans.markReturned, { loanId: loan._id });
      },
      async remove() {
        // Not on every turn, because it ends all requests of the tool.
        if (random() < 0.8) return false;
        const tool = pick(last.tools.filter((x) => !x.removed));
        await pick([owner, admin]).mutation(api.tools.remove, {
          toolId: tool._id,
        });
        await owner.mutation(api.tools.create, drill);
      },
      async claim() {
        const event = pick(last.events);
        return !!event && (await claim(event.key, run()));
      },
      async claimOverdue() {
        const reminders = await t.mutation(internal.automation.claimOverdue, {
          runId: run(),
        });
        for (const { key } of reminders) await checkClaimed(key);
        return reminders.length > 0;
      },
      async complete() {
        const event = pick(last.events);
        return (
          !!event &&
          (await complete(event.key, run(), pick(["sent", "failed"])))
        );
      },
      async resend() {
        const event = pick(last.events.filter((e) => e.state === "failed"));
        if (!event) return false;
        await admin.mutation(api.automation.resend, { eventId: event._id });
      },
      async timers() {
        for (let i = 0; i < 4 && vi.getTimerCount() > 0; i++) await nextTimer();
      },
      // The timers do not fire here, as if the scheduler were late.
      async nextDay() {
        vi.setSystemTime(Date.now() + DAY_MS);
      },
    };

    for (let i = 0; i < STEPS; i++) {
      const name = pick(Object.keys(steps));
      trail.push(name);
      try {
        if ((await steps[name]()) !== false) seen.add(name);
      } catch (e) {
        // A refusal is a normal answer here. Anything else is a bug.
        if (!(e instanceof ConvexError)) throw e;
      }
      await check();
    }
    trail.push("all timers");
    while (vi.getTimerCount() > 0) await nextTimer();
    expect(
      last.events.filter((e) => e.state === "queued" || e.state === "sending"),
    ).toEqual([]);
    return Object.keys(steps);
  }

  test("keep the loans, tools and events consistent", async () => {
    const seen = new Set<string>();
    let names: string[] = [];
    for (let seed = 1; seed <= SEEDS; seed++) {
      const trail: string[] = [];
      try {
        names = await play(seed, trail, seen);
      } catch (e) {
        throw new Error(`seed ${seed}, after ${trail.join(", ")}: ${e}`, {
          cause: e,
        });
      }
      vi.clearAllTimers();
    }
    // Without this, sequences in which every step is refused would pass too.
    const eventStates = ["queued", "sending", "sent", "failed", "skipped"];
    expect([...seen].sort()).toEqual(
      [...names, ...eventStates.map((s) => `event ${s}`)].sort(),
    );
  }, 20_000);
});
