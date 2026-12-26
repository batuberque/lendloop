/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { sign } from "./lib/signature";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const NOW = Date.parse("2026-12-24T10:00:00Z");
const drill = {
  name: "Hammer drill",
  category: "power tools" as const,
  condition: "good" as const,
  description: "SDS bits included",
};

async function setup() {
  const t = convexTest(schema, modules);
  const as = (name: string) =>
    t.withIdentity({
      name: `${name} Smith`,
      email: `${name.toLowerCase()}@example.com`,
      subject: name,
    });
  const [owner, borrower, stranger, admin] = ["Olive", "Ben", "Sam", "Ada"].map(
    as,
  );
  for (const u of [owner, borrower, stranger, admin])
    await u.mutation(api.users.store, {});
  await t.mutation(internal.users.setRole, {
    email: "ada@example.com",
    role: "admin",
  });
  const toolId = await owner.mutation(api.tools.create, drill);
  const requestLoan = (who = borrower, id = toolId) =>
    who.mutation(api.loans.request, {
      toolId: id,
      startDate: "2026-12-24",
      endDate: "2026-12-26",
    });
  return { t, owner, borrower, stranger, admin, toolId, requestLoan };
}

/** Fires one timer at a time. `finishAllScheduledFunctions` would move the clock on while a delivery still runs. */
async function runScheduled(t: Awaited<ReturnType<typeof setup>>["t"]) {
  while (vi.getTimerCount() > 0) {
    vi.advanceTimersToNextTimer();
    await t.finishInProgressScheduledFunctions();
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.stubEnv("N8N_TO_CONVEX_SECRET", "inbound-secret");
  vi.stubEnv("CONVEX_TO_N8N_SECRET", "outbound-secret");
  vi.stubEnv("N8N_WEBHOOK_URL", "https://n8n.test/webhook");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("ok", { status: 202 })),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("privacy of the public page", () => {
  test("shows name and category only, and hides tools that are out", async () => {
    const { t, owner, requestLoan } = await setup();
    expect(await t.query(api.tools.listPublic, {})).toEqual([
      { name: "Hammer drill", category: "power tools" },
    ]);
    await owner.mutation(api.loans.decide, {
      loanId: await requestLoan(),
      approve: true,
    });
    expect(await t.query(api.tools.listPublic, {})).toEqual([]);
  });

  test("booked tools do not use up the 200 rows", async () => {
    const { t, owner, toolId, requestLoan } = await setup();
    const loanId = await requestLoan();
    const { _id: ownerId } = (await owner.query(api.users.me, {}))!;
    await t.run(async (ctx) => {
      for (let i = 0; i < 200; i++)
        await ctx.db.insert("tools", {
          ...drill,
          ownerId,
          removed: false,
          activeLoanId: loanId,
        });
      expect((await ctx.db.get("tools", toolId))?.activeLoanId).toBeUndefined();
    });
    expect(await t.query(api.tools.listPublic, {})).toHaveLength(1);
  });

  test("everything else needs a signed-in user", async () => {
    const { t, toolId } = await setup();
    await expect(t.query(api.tools.list, {})).rejects.toThrow("Sign in");
    await expect(t.query(api.loans.incoming, {})).rejects.toThrow("Sign in");
    await expect(t.mutation(api.tools.remove, { toolId })).rejects.toThrow(
      "Sign in",
    );
  });
});

describe("access rules live in Convex, not in the UI", () => {
  test("a user cannot edit or remove someone else's listing", async () => {
    const { stranger, toolId } = await setup();
    await expect(
      stranger.mutation(api.tools.update, {
        toolId,
        ...drill,
        name: "Mine now",
      }),
    ).rejects.toThrow("your own");
    await expect(
      stranger.mutation(api.tools.remove, { toolId }),
    ).rejects.toThrow("your own");
  });

  test("an owner can edit a listing, and the edit does not free a booked tool", async () => {
    const { owner, stranger, toolId, requestLoan } = await setup();
    await owner.mutation(api.loans.decide, {
      loanId: await requestLoan(),
      approve: true,
    });
    await owner.mutation(api.tools.update, {
      toolId,
      ...drill,
      name: " Garden drill ",
      category: "garden",
    });
    // Another member finds it under the new category only, still booked and still owned by the lender.
    expect(
      await stranger.query(api.tools.list, { category: "garden" }),
    ).toMatchObject([
      { name: "Garden drill", available: false, ownerName: "Olive Smith" },
    ]);
    expect(
      await stranger.query(api.tools.list, { category: "power tools" }),
    ).toEqual([]);
  });

  test("only the owner answers a request and confirms the return", async () => {
    const { owner, borrower, stranger, admin, requestLoan } = await setup();
    const loanId = await requestLoan();
    for (const u of [borrower, stranger, admin]) {
      await expect(
        u.mutation(api.loans.decide, { loanId, approve: true }),
      ).rejects.toThrow("Only the owner");
    }
    await owner.mutation(api.loans.decide, { loanId, approve: true });
    await expect(
      borrower.mutation(api.loans.markReturned, { loanId }),
    ).rejects.toThrow("Only the owner");
    await owner.mutation(api.loans.markReturned, { loanId });
  });

  test("only the borrower cancels a request", async () => {
    const { stranger, borrower, requestLoan } = await setup();
    const loanId = await requestLoan();
    await expect(
      stranger.mutation(api.loans.cancel, { loanId }),
    ).rejects.toThrow("your own");
    await borrower.mutation(api.loans.cancel, { loanId });
  });

  test("a stranger gets the same refusal whatever the status is", async () => {
    const { owner, stranger, requestLoan } = await setup();
    const loanId = await requestLoan();
    await expect(
      stranger.mutation(api.loans.markReturned, { loanId }),
    ).rejects.toThrow("Only the owner of the tool can confirm the return.");
    await owner.mutation(api.loans.decide, { loanId, approve: true });
    await expect(
      stranger.mutation(api.loans.cancel, { loanId }),
    ).rejects.toThrow("You can cancel only your own requests.");
    await expect(
      stranger.mutation(api.loans.decide, { loanId, approve: true }),
    ).rejects.toThrow("Only the owner of the tool can answer this request.");
  });

  test("only an admin gets member emails, newest member first", async () => {
    const { t, stranger, admin } = await setup();
    await expect(t.query(api.users.listForAdmin, {})).rejects.toThrow(
      "Sign in",
    );
    await expect(stranger.query(api.users.listForAdmin, {})).rejects.toThrow(
      "Only admins",
    );
    expect(
      (await admin.query(api.users.listForAdmin, {})).map((u) => u.email),
    ).toEqual([
      "ada@example.com",
      "sam@example.com",
      "ben@example.com",
      "olive@example.com",
    ]);
  });

  test("an account without an email is refused, because no notification could reach it", async () => {
    const t = convexTest(schema, modules);
    await expect(
      t
        .withIdentity({ name: "No Mail", subject: "nomail" })
        .mutation(api.users.store, {}),
    ).rejects.toThrow("no email address");
    expect(await t.run((ctx) => ctx.db.query("users").collect())).toEqual([]);
  });

  test("people see only loans they take part in", async () => {
    const { owner, borrower, stranger, requestLoan } = await setup();
    await requestLoan();
    expect(await owner.query(api.loans.incoming, {})).toHaveLength(1);
    expect(await borrower.query(api.loans.myRequests, {})).toHaveLength(1);
    expect(await stranger.query(api.loans.incoming, {})).toEqual([]);
    expect(await stranger.query(api.loans.myRequests, {})).toEqual([]);
    await expect(stranger.query(api.loans.listAll, {})).rejects.toThrow(
      "Only admins",
    );
    await expect(stranger.query(api.automation.problems, {})).rejects.toThrow(
      "Only admins",
    );
  });

  test("admin powers: remove any listing, see all loans, mark trusted lenders", async () => {
    const { owner, stranger, admin, toolId, requestLoan } = await setup();
    const { _id: userId } = (await owner.query(api.users.me, {}))!;
    await expect(
      stranger.mutation(api.users.setTrustedLender, { userId, trusted: true }),
    ).rejects.toThrow("Only admins");
    await admin.mutation(api.users.setTrustedLender, { userId, trusted: true });
    expect((await stranger.query(api.tools.list, {}))[0].trustedLender).toBe(
      true,
    );
    await requestLoan();
    expect(await admin.query(api.loans.listAll, {})).toHaveLength(1);
    await admin.mutation(api.tools.remove, { toolId });
    expect(await stranger.query(api.tools.list, {})).toEqual([]);
    // The open request must not stay pending on a tool that is gone.
    expect((await admin.query(api.loans.listAll, {}))[0].status).toBe(
      "declined",
    );
  });
});

describe("loan rules", () => {
  test("one tool cannot be lent to two people at once", async () => {
    const { owner, stranger, requestLoan } = await setup();
    const first = await requestLoan();
    const second = await requestLoan(stranger);
    await owner.mutation(api.loans.decide, { loanId: first, approve: true });
    await expect(
      owner.mutation(api.loans.decide, { loanId: second, approve: true }),
    ).rejects.toThrow("already booked");
    await owner.mutation(api.loans.markReturned, { loanId: first });
    await owner.mutation(api.loans.decide, { loanId: second, approve: true });
  });

  test("an expired request cannot be approved, only declined", async () => {
    const { owner, stranger, requestLoan } = await setup();
    const loanId = await requestLoan();
    vi.setSystemTime(Date.parse("2026-12-27T00:00:00Z"));
    await expect(
      owner.mutation(api.loans.decide, { loanId, approve: true }),
    ).rejects.toThrow("This request has expired.");
    expect((await stranger.query(api.tools.list, {}))[0].available).toBe(true);
    await owner.mutation(api.loans.decide, { loanId, approve: false });
    expect((await owner.query(api.loans.incoming, {}))[0].status).toBe(
      "declined",
    );
  });

  test("a request can be approved on its last day", async () => {
    const { owner, requestLoan } = await setup();
    const loanId = await requestLoan();
    vi.setSystemTime(Date.parse("2026-12-26T23:59:00Z"));
    await owner.mutation(api.loans.decide, { loanId, approve: true });
    expect((await owner.query(api.loans.incoming, {}))[0].status).toBe(
      "approved",
    );
  });

  test("a request blocks a new one until it expires", async () => {
    const { borrower, toolId, requestLoan } = await setup();
    await requestLoan();
    const askAgain = () =>
      borrower.mutation(api.loans.request, {
        toolId,
        startDate: "2026-12-27",
        endDate: "2026-12-28",
      });
    vi.setSystemTime(Date.parse("2026-12-26T23:59:00Z"));
    await expect(askAgain()).rejects.toThrow("already have a pending request");
    vi.setSystemTime(Date.parse("2026-12-27T00:00:00Z"));
    await askAgain();
    expect(await borrower.query(api.loans.myRequests, {})).toHaveLength(2);
  });

  test("only the other request sees the tool as booked", async () => {
    const { owner, borrower, stranger, toolId, requestLoan } = await setup();
    const first = await requestLoan();
    const second = await requestLoan(stranger);
    const booked = async () => {
      const loans = await owner.query(api.loans.incoming, {});
      return Object.fromEntries(loans.map((l) => [l._id, l.toolBooked]));
    };
    await owner.mutation(api.loans.decide, { loanId: first, approve: true });
    expect(await booked()).toEqual({ [first]: false, [second]: true });
    expect((await stranger.query(api.loans.myRequests, {}))[0]).toMatchObject({
      toolId,
      toolBooked: true,
    });
    await expect(requestLoan(borrower)).rejects.toThrow("booked right now");
    await expect(owner.mutation(api.tools.remove, { toolId })).rejects.toThrow(
      "This tool is booked.",
    );
    await owner.mutation(api.loans.markReturned, { loanId: first });
    expect(await booked()).toEqual({ [first]: false, [second]: false });
  });

  test("an answered request cannot be answered again", async () => {
    const { owner, requestLoan } = await setup();
    const loanId = await requestLoan();
    await owner.mutation(api.loans.decide, { loanId, approve: false });
    await expect(
      owner.mutation(api.loans.decide, { loanId, approve: true }),
    ).rejects.toThrow("already declined");
  });

  test("an approved loan cannot be cancelled, so the tool can always be freed", async () => {
    const { owner, borrower, requestLoan } = await setup();
    const loanId = await requestLoan();
    await owner.mutation(api.loans.decide, { loanId, approve: true });
    await expect(
      borrower.mutation(api.loans.cancel, { loanId }),
    ).rejects.toThrow("already approved");
  });

  test("an approval and a refusal are reported to the borrower", async () => {
    const { t, owner, borrower, stranger, requestLoan } = await setup();
    const refused = await requestLoan(stranger);
    const approved = await requestLoan();
    await owner.mutation(api.loans.decide, { loanId: refused, approve: false });
    await owner.mutation(api.loans.decide, { loanId: approved, approve: true });
    const { _id: strangerId } = (await stranger.query(api.users.me, {}))!;
    const { _id: borrowerId } = (await borrower.query(api.users.me, {}))!;
    const events = await t.run((ctx) =>
      ctx.db.query("automationEvents").collect(),
    );
    expect(events.find((e) => e.loanStatus === "declined")?.recipientId).toBe(
      strangerId,
    );
    expect(events.find((e) => e.loanStatus === "approved")?.recipientId).toBe(
      borrowerId,
    );
  });

  test("a cancellation is reported to the lender, not to the person who cancelled", async () => {
    const { t, owner, borrower, requestLoan } = await setup();
    const loanId = await requestLoan();
    await borrower.mutation(api.loans.cancel, { loanId });
    const { _id: ownerId } = (await owner.query(api.users.me, {}))!;
    const events = await t.run((ctx) =>
      ctx.db.query("automationEvents").collect(),
    );
    expect(events.find((e) => e.loanStatus === "cancelled")?.recipientId).toBe(
      ownerId,
    );
  });

  test("an admin can remove a booked tool, and the lender can still close the loan", async () => {
    const { owner, admin, toolId, requestLoan } = await setup();
    const loanId = await requestLoan();
    await owner.mutation(api.loans.decide, { loanId, approve: true });
    await admin.mutation(api.tools.remove, { toolId });
    await owner.mutation(api.loans.markReturned, { loanId });
  });

  test("a removed tool cannot be requested or approved", async () => {
    const { t, owner, stranger, toolId, requestLoan } = await setup();
    const loanId = await requestLoan();
    await t.run((ctx) => ctx.db.patch("tools", toolId, { removed: true }));
    await expect(requestLoan(stranger)).rejects.toThrow("no longer listed");
    await expect(
      owner.mutation(api.loans.decide, { loanId, approve: true }),
    ).rejects.toThrow("no longer listed");
  });

  test("closed loans do not push an open loan out of the 200 rows", async () => {
    const { t, owner, admin, toolId, requestLoan } = await setup();
    const loanId = await requestLoan();
    await owner.mutation(api.loans.decide, { loanId, approve: true });
    await t.run(async (ctx) => {
      const { ownerId, borrowerId, startDate, endDate } = (await ctx.db.get(
        "loans",
        loanId,
      ))!;
      for (let i = 0; i < 200; i++)
        await ctx.db.insert("loans", {
          toolId,
          ownerId,
          borrowerId,
          startDate,
          endDate,
          status: "cancelled",
        });
    });
    for (const rows of [
      await owner.query(api.loans.incoming, {}),
      await admin.query(api.loans.listAll, {}),
    ]) {
      expect(rows).toHaveLength(200);
      expect(rows.map((l) => l._id)).toContain(loanId);
    }
  });

  test("one member cannot fill the board and push the tools of others out of it", async () => {
    const { t, borrower } = await setup();
    for (let i = 0; i < 50; i++)
      await borrower.mutation(api.tools.create, drill);
    await expect(borrower.mutation(api.tools.create, drill)).rejects.toThrow(
      "at most 50",
    );
    expect(await t.query(api.tools.listPublic, {})).toHaveLength(51);
    // A removed listing makes room for a new one.
    const [{ _id: toolId }] = await borrower.query(api.tools.mine, {});
    await borrower.mutation(api.tools.remove, { toolId });
    await borrower.mutation(api.tools.create, drill);
  });

  test("one member cannot flood lenders with requests, and cancelling does not reset the count", async () => {
    const { borrower, stranger, requestLoan } = await setup();
    for (let i = 0; i < 20; i++)
      await borrower.mutation(api.loans.cancel, {
        loanId: await requestLoan(),
      });
    await expect(requestLoan()).rejects.toThrow("at most 20 requests");
    await requestLoan(stranger);
    vi.setSystemTime(NOW + 24 * 60 * 60_000 + 1000);
    await requestLoan();
  });

  test("removing a tool with many requests declines all of them, batch by batch", async () => {
    const { t, owner, toolId, requestLoan } = await setup();
    const loanId = await requestLoan();
    await t.run(async (ctx) => {
      const { ownerId, borrowerId, startDate, endDate, status } =
        (await ctx.db.get("loans", loanId))!;
      for (let i = 0; i < 249; i++)
        await ctx.db.insert("loans", {
          toolId,
          ownerId,
          borrowerId,
          startDate,
          endDate,
          status,
        });
    });
    const declined = async () =>
      (await t.run((ctx) => ctx.db.query("loans").collect())).filter(
        (l) => l.status === "declined",
      ).length;
    await owner.mutation(api.tools.remove, { toolId });
    // More than one batch here would bring back the risk of the limit of 1000 scheduled functions.
    expect(await declined()).toBe(100);
    await runScheduled(t);
    expect(await declined()).toBe(250);
    // Every borrower is told once.
    const events = await t.run((ctx) =>
      ctx.db.query("automationEvents").collect(),
    );
    expect(events.filter((e) => e.loanStatus === "declined")).toHaveLength(250);
  });

  test("names and descriptions have length limits", async () => {
    const { owner } = await setup();
    const create = (change: Partial<typeof drill>) =>
      owner.mutation(api.tools.create, { ...drill, ...change });
    await expect(create({ name: " a " })).rejects.toThrow("2 to 80");
    await expect(create({ name: "a".repeat(81) })).rejects.toThrow("2 to 80");
    await expect(create({ description: "a".repeat(501) })).rejects.toThrow(
      "500",
    );
  });

  test("a changed profile is taken over at the next sign-in", async () => {
    const { t, borrower } = await setup();
    await t
      .withIdentity({
        name: "Benjamin Smith",
        email: "new@example.com",
        subject: "Ben",
      })
      .mutation(api.users.store, {});
    expect(await borrower.query(api.users.me, {})).toMatchObject({
      name: "Benjamin Smith",
    });
    expect(await t.run((ctx) => ctx.db.query("users").collect())).toHaveLength(
      4,
    );
  });

  test("own tools, repeated requests and bad date ranges are refused", async () => {
    const { owner, borrower, toolId, requestLoan } = await setup();
    await expect(requestLoan(owner)).rejects.toThrow("your own tool");
    const ask = (startDate: string, endDate: string) =>
      borrower.mutation(api.loans.request, { toolId, startDate, endDate });
    await expect(ask("2026-12-26", "2026-12-25")).rejects.toThrow(
      "on or after",
    );
    await expect(ask("2026-12-01", "2026-12-25")).rejects.toThrow(
      "in the past",
    );
    // Yesterday is a valid start, because the borrower may be behind UTC, but not a valid end.
    await expect(ask("2026-12-23", "2026-12-23")).rejects.toThrow(
      "The end date is in the past.",
    );
    await expect(ask("2027-02-30", "2027-03-01")).rejects.toThrow("valid");
    await expect(ask("2026-12-24", "2027-03-01")).rejects.toThrow("30 days");
    await requestLoan();
    await expect(requestLoan()).rejects.toThrow(
      "already have a pending request",
    );
  });
});

describe("notes for the next neighbor", () => {
  async function returnedLoan(s: Awaited<ReturnType<typeof setup>>) {
    const loanId = await s.requestLoan();
    await s.owner.mutation(api.loans.decide, { loanId, approve: true });
    await s.owner.mutation(api.loans.markReturned, { loanId });
    return loanId;
  }

  test("only the borrower writes, because the note speaks from use, and only after the return", async () => {
    const s = await setup();
    const { owner, borrower, stranger, admin } = s;
    const loanId = await s.requestLoan();
    const write = (who = borrower) =>
      who.mutation(api.loans.leaveNote, { loanId, note: "Charge it first." });
    await expect(write()).rejects.toThrow("already pending");
    await owner.mutation(api.loans.decide, { loanId, approve: true });
    await expect(write()).rejects.toThrow("already approved");
    await owner.mutation(api.loans.markReturned, { loanId });
    for (const who of [owner, stranger, admin])
      await expect(write(who)).rejects.toThrow("your own loans");
    await write();
    expect(await borrower.query(api.loans.myRequests, {})).toMatchObject([
      { note: "Charge it first." },
    ]);
  });

  test("a stranger gets the same refusal whatever the status is, so a loan id reveals nothing", async () => {
    const s = await setup();
    const { owner, stranger } = s;
    const loanId = await s.requestLoan();
    const refused = async () => {
      await expect(
        stranger.mutation(api.loans.leaveNote, { loanId, note: "x" }),
      ).rejects.toThrow("You can write a note only about your own loans.");
      await expect(
        stranger.mutation(api.loans.removeNote, { loanId }),
      ).rejects.toThrow("Only the owner of the tool can remove a note.");
    };
    await refused();
    await owner.mutation(api.loans.decide, { loanId, approve: true });
    await refused();
    await owner.mutation(api.loans.markReturned, { loanId });
    await refused();
  });

  test("only the lender removes a note, and the borrower cannot put it back", async () => {
    const s = await setup();
    const { owner, borrower, admin, toolId } = s;
    const loanId = await returnedLoan(s);
    const remove = (who = owner) =>
      who.mutation(api.loans.removeNote, { loanId });
    const write = (note: string) =>
      borrower.mutation(api.loans.leaveNote, { loanId, note });
    await expect(remove()).rejects.toThrow("no note");
    await write("First try");
    await write("Second try");
    expect(await owner.query(api.loans.notes, { toolId })).toEqual([
      "Second try",
    ]);
    for (const who of [borrower, admin])
      await expect(remove(who)).rejects.toThrow("Only the owner");
    await remove();
    await expect(write("Back again")).rejects.toThrow("removed your note");
    await expect(remove()).rejects.toThrow("no note");
    expect(await owner.query(api.loans.notes, { toolId })).toEqual([]);
  });

  test("a note is trimmed and short, so it stays one readable hint", async () => {
    const s = await setup();
    const loanId = await returnedLoan(s);
    const write = (note: string) =>
      s.borrower.mutation(api.loans.leaveNote, { loanId, note });
    for (const bad of ["", "   \n ", "x".repeat(281)])
      await expect(write(bad)).rejects.toThrow("1 to 280");
    await write("x");
    await write(`  ${"x".repeat(280)}  `);
    expect(await s.owner.query(api.loans.notes, { toolId: s.toolId })).toEqual([
      "x".repeat(280),
    ]);
  });

  test("members read the 3 newest notes as bare text, so nobody learns who borrowed what", async () => {
    const s = await setup();
    const { t, owner, borrower, stranger, toolId } = s;
    const loanIds = [];
    for (let i = 0; i < 5; i++) {
      loanIds.push(await returnedLoan(s));
      vi.advanceTimersByTime(1000);
    }
    // Written oldest last, so the order follows the loans and not the writing. The newest loan has none.
    for (const i of [3, 2, 1, 0])
      await borrower.mutation(api.loans.leaveNote, {
        loanId: loanIds[i],
        note: `Loan ${i}`,
      });
    expect(await stranger.query(api.loans.notes, { toolId })).toEqual([
      "Loan 3",
      "Loan 2",
      "Loan 1",
    ]);
    await expect(t.query(api.loans.notes, { toolId })).rejects.toThrow(
      "Sign in",
    );
    await owner.mutation(api.tools.remove, { toolId });
    expect(await stranger.query(api.loans.notes, { toolId })).toEqual([]);
  });

  test("a note stays inside the app: no notification, and nothing on the public page", async () => {
    const s = await setup();
    const loanId = await returnedLoan(s);
    const events = () =>
      s.t.run((ctx) => ctx.db.query("automationEvents").collect());
    const before = await events();
    await s.borrower.mutation(api.loans.leaveNote, {
      loanId,
      note: "Charge it first.",
    });
    expect(await events()).toEqual(before);
    await s.owner.mutation(api.loans.removeNote, { loanId });
    expect(await events()).toEqual(before);
    expect(await s.t.query(api.tools.listPublic, {})).toEqual([
      { name: "Hammer drill", category: "power tools" },
    ]);
  });
});

describe("automation", () => {
  const call = async (
    t: Awaited<ReturnType<typeof setup>>["t"],
    path: string,
    input: unknown,
    o: { secret?: string; signedPath?: string; at?: number } = {},
  ) => {
    const body = JSON.stringify(input);
    const timestamp = String(Math.floor((o.at ?? Date.now()) / 1000));
    return await t.fetch(path, {
      method: "POST",
      body,
      headers: {
        "x-lendloop-timestamp": timestamp,
        "x-lendloop-signature": await sign(
          o.secret ?? "inbound-secret",
          timestamp,
          o.signedPath ?? path,
          body,
        ),
      },
    });
  };
  const eventsOf = (
    t: Awaited<ReturnType<typeof setup>>["t"],
    loanId: Id<"loans">,
  ) =>
    t.run((ctx) =>
      ctx.db
        .query("automationEvents")
        .withIndex("by_loan", (q) => q.eq("loanId", loanId))
        .collect(),
    );
  async function overdueLoan() {
    const s = await setup();
    const loanId = await s.requestLoan();
    await s.owner.mutation(api.loans.decide, { loanId, approve: true });
    vi.setSystemTime(Date.parse("2026-12-28T08:00:00Z"));
    return { ...s, loanId };
  }

  test("the signature format is fixed, because the n8n workflows build the same one", async () => {
    // printf '1700000000.loan-events.{"a":1}' | openssl dgst -sha256 -hmac test-secret
    expect(
      await sign("test-secret", "1700000000", "loan-events", '{"a":1}'),
    ).toBe("334e9e9b4cdcb473dc26b7b7aecf805864fe4023cc3a06c798ba3d32023bbd16");
  });

  test("the webhook is signed and carries only what the message needs", async () => {
    const { t, requestLoan } = await setup();
    const loanId = await requestLoan();
    await runScheduled(t);
    const [url, init] = vi.mocked(fetch).mock.calls[0] as [
      string,
      RequestInit & { headers: Record<string, string>; body: string },
    ];
    expect(url).toBe("https://n8n.test/webhook");
    expect(init.headers["x-lendloop-signature"]).toBe(
      await sign(
        "outbound-secret",
        init.headers["x-lendloop-timestamp"],
        "loan-events",
        init.body,
      ),
    );
    expect(JSON.parse(init.body)).toEqual({
      key: `${loanId}:request_created:pending`,
      kind: "request_created",
      loanStatus: "pending",
      toolName: "Hammer drill",
      startDate: "2026-12-24",
      endDate: "2026-12-26",
      recipient: { firstName: "Olive", email: "olive@example.com" },
    });
  });

  test("a dead n8n is retried five times, then the event is visibly failed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("down", { status: 502 })),
    );
    const { t, admin, requestLoan } = await setup();
    const loanId = await requestLoan();
    await runScheduled(t);
    expect(fetch).toHaveBeenCalledTimes(5);
    expect((await eventsOf(t, loanId))[0]).toMatchObject({
      state: "failed",
      attempts: 5,
      error: "n8n answered 502",
    });
    expect(
      (await admin.query(api.automation.problems, {})).events,
    ).toMatchObject([
      {
        kind: "request_created",
        loanStatus: "pending",
        toolName: "Hammer drill",
        message: "n8n answered 502",
      },
    ]);
  });

  test("an event that n8n accepts but never claims is delivered again, then visibly failed", async () => {
    const { t, requestLoan } = await setup();
    const loanId = await requestLoan();
    await runScheduled(t);
    expect(fetch).toHaveBeenCalledTimes(5);
    expect((await eventsOf(t, loanId))[0]).toMatchObject({
      state: "failed",
      error: "n8n did not claim the event",
    });
  });

  test("a delivery that never runs is tried again, then visibly failed", async () => {
    const { t, requestLoan } = await setup();
    const loanId = await requestLoan();
    // Convex does not repeat a scheduled action, so a restart can lose the first delivery.
    await t.run(async (ctx) => {
      const jobs = await ctx.db.system.query("_scheduled_functions").collect();
      const delivery = jobs.find((job) => job.name.endsWith("deliver"))!;
      await ctx.scheduler.cancel(delivery._id);
    });
    await runScheduled(t);
    expect(fetch).toHaveBeenCalledTimes(4);
    expect((await eventsOf(t, loanId))[0]).toMatchObject({
      state: "failed",
      attempts: 5,
    });
  });

  test("a claimed event is not delivered again, and a run that goes silent is visibly failed", async () => {
    const { t, admin, requestLoan } = await setup();
    const key = `${await requestLoan()}:request_created:pending`;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        await t.mutation(internal.automation.claim, { key, runId: "run-1" });
        return new Response("ok", { status: 202 });
      }),
    );
    await runScheduled(t);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(
      (await admin.query(api.automation.problems, {})).events,
    ).toMatchObject([{ message: "n8n did not report a result" }]);
  });

  test("a silent run for a reminder is visibly failed too", async () => {
    const { t, admin } = await overdueLoan();
    await call(t, "/n8n/overdue", { runId: "run-1" });
    await runScheduled(t);
    const { events } = await admin.query(api.automation.problems, {});
    expect(events.find((e) => e.kind === "overdue_reminder")).toMatchObject({
      message: "n8n did not report a result",
    });
  });

  test("bad signatures are refused: wrong secret, wrong endpoint, old timestamp, none", async () => {
    const { t } = await setup();
    const input = { runId: "1" };
    expect(
      (await call(t, "/n8n/overdue", input, { secret: "guess" })).status,
    ).toBe(401);
    expect(
      (await call(t, "/n8n/overdue", input, { signedPath: "/n8n/failures" }))
        .status,
    ).toBe(401);
    expect(
      (await call(t, "/n8n/overdue", input, { at: Date.now() - 6 * 60_000 }))
        .status,
    ).toBe(401);
    expect(
      (await t.fetch("/n8n/overdue", { method: "POST", body: "{}" })).status,
    ).toBe(401);
    expect((await call(t, "/n8n/overdue", input)).status).toBe(200);
  });

  test("a loan is not overdue on its last day", async () => {
    const { t } = await overdueLoan();
    vi.setSystemTime(Date.parse("2026-12-26T23:00:00Z"));
    expect(
      await (await call(t, "/n8n/overdue", { runId: "1" })).json(),
    ).toEqual({ reminders: [] });
  });

  test("one reminder per loan and day, however often runs repeat", async () => {
    const { t, loanId } = await overdueLoan();
    const overdue = async (runId: string) =>
      (await (await call(t, "/n8n/overdue", { runId })).json()).reminders;
    const [first] = await overdue("run-1");
    expect(first).toMatchObject({
      daysOverdue: 2,
      recipient: { firstName: "Ben" },
    });
    // Same run, lost answer: it gets the loan again. Another run at the same time does not.
    expect(await overdue("run-1")).toHaveLength(1);
    expect(await overdue("run-2")).toEqual([]);
    const done = { key: first.key, runId: "run-1", outcome: "sent" };
    expect(await (await call(t, "/n8n/events/complete", done)).json()).toEqual({
      updated: true,
    });
    expect(await (await call(t, "/n8n/events/complete", done)).json()).toEqual({
      updated: false,
    });
    // A late failure must not turn a sent reminder back into an unsent one.
    await call(t, "/n8n/events/complete", { ...done, outcome: "failed" });
    expect(await overdue("run-3")).toEqual([]);
    const reminders = (await eventsOf(t, loanId)).filter(
      (e) => e.kind === "overdue_reminder",
    );
    expect(reminders).toHaveLength(1);
    expect(reminders[0].state).toBe("sent");
    vi.setSystemTime(Date.parse("2026-12-29T08:00:00Z"));
    expect(await overdue("run-4")).toHaveLength(1);
  });

  test("a returned tool gets no reminder", async () => {
    const { t, owner, loanId } = await overdueLoan();
    await owner.mutation(api.loans.markReturned, { loanId });
    expect(
      await (await call(t, "/n8n/overdue", { runId: "1" })).json(),
    ).toEqual({ reminders: [] });
  });

  test("a delivery that arrives twice is sent once", async () => {
    const { t, requestLoan } = await setup();
    const key = `${await requestLoan()}:request_created:pending`;
    const claim = async (runId: string) =>
      (await (await call(t, "/n8n/events/claim", { key, runId })).json())
        .claimed;
    expect(await claim("run-1")).toBe(true);
    expect(await claim("run-2")).toBe(false);
    // A crashed run frees its claim after the lease.
    vi.setSystemTime(Date.now() + 16 * 60_000);
    expect(await claim("run-2")).toBe(true);
  });

  test("a run that does not hold the claim cannot write the result", async () => {
    const { t, requestLoan } = await setup();
    const key = `${await requestLoan()}:request_created:pending`;
    await call(t, "/n8n/events/claim", { key, runId: "run-1" });
    const result = await call(t, "/n8n/events/complete", {
      key,
      runId: "run-2",
      outcome: "sent",
    });
    expect(await result.json()).toEqual({ updated: false });
  });

  test("a late delivery failure does not overwrite an event that n8n took", async () => {
    const { t, requestLoan } = await setup();
    const loanId = await requestLoan();
    const key = `${loanId}:request_created:pending`;
    await t.mutation(internal.automation.claim, { key, runId: "run-1" });
    await t.mutation(internal.automation.deliveryFailed, {
      key,
      attempt: 0,
      error: "timeout",
    });
    expect((await eventsOf(t, loanId))[0]).toMatchObject({
      state: "sending",
      attempts: 0,
    });
  });

  test("a notice that the loan has overtaken is never sent", async () => {
    const { t, owner, stranger, requestLoan } = await setup();
    const claim = (key: string) =>
      t.mutation(internal.automation.claim, { key, runId: "late" });
    const waiting = await requestLoan();
    const failed = await requestLoan(stranger);
    await t.run(async (ctx) => {
      const event = await ctx.db
        .query("automationEvents")
        .withIndex("by_loan", (q) => q.eq("loanId", failed))
        .unique();
      await ctx.db.patch("automationEvents", event!._id, { state: "failed" });
    });
    for (const loanId of [waiting, failed])
      await owner.mutation(api.loans.decide, { loanId, approve: false });
    const states = async (loanId: Id<"loans">) =>
      (await eventsOf(t, loanId)).map((e) => e.state);
    expect(await states(waiting)).toEqual(["skipped", "queued"]);
    // A failure stays visible to admins, but n8n cannot pick it up any more.
    expect(await states(failed)).toEqual(["failed", "queued"]);
    for (const loanId of [waiting, failed]) {
      expect(await claim(`${loanId}:request_created:pending`)).toEqual({
        claimed: false,
      });
      expect(await claim(`${loanId}:status_changed:declined`)).toEqual({
        claimed: true,
      });
    }
  });

  test("a notice that a run is already sending survives a change of the loan", async () => {
    const { t, owner, requestLoan } = await setup();
    const loanId = await requestLoan();
    const run = {
      key: `${loanId}:request_created:pending`,
      runId: "run-1",
    };
    await t.mutation(internal.automation.claim, run);
    await owner.mutation(api.loans.decide, { loanId, approve: false });
    expect((await eventsOf(t, loanId)).map((e) => e.state)).toEqual([
      "sending",
      "queued",
    ]);
    // The message went out, so the activity must be able to say so.
    expect(
      await t.mutation(internal.automation.complete, {
        ...run,
        outcome: "sent",
      }),
    ).toEqual({ updated: true });
  });

  test("a run that claims again gets a full new lease", async () => {
    const { t, requestLoan } = await setup();
    const loanId = await requestLoan();
    const claim = () =>
      t.mutation(internal.automation.claim, {
        key: `${loanId}:request_created:pending`,
        runId: "run-1",
      });
    const stateAfter = async (minutes: number) => {
      vi.advanceTimersByTime(minutes * 60_000);
      await t.finishInProgressScheduledFunctions();
      return (await eventsOf(t, loanId))[0].state;
    };
    await claim();
    expect(await stateAfter(10)).toBe("sending");
    await claim();
    // The first lease ends at 15 minutes, the second at 25.
    expect(await stateAfter(6)).toBe("sending");
    expect(await stateAfter(10)).toBe("failed");
  });

  test("a reminder cannot be claimed once the tool is back", async () => {
    const { t, owner, loanId } = await overdueLoan();
    const [{ key }] = await t.mutation(internal.automation.claimOverdue, {
      runId: "run-1",
    });
    await t.mutation(internal.automation.complete, {
      key,
      runId: "run-1",
      outcome: "failed",
    });
    const claim = () =>
      t.mutation(internal.automation.claim, { key, runId: "run-2" });
    await owner.mutation(api.loans.markReturned, { loanId });
    expect(await claim()).toEqual({ claimed: false });
  });

  test("a late success corrects a failure, but only from the run that held the claim", async () => {
    const { t, requestLoan } = await setup();
    const loanId = await requestLoan();
    const key = `${loanId}:request_created:pending`;
    const complete = (runId: string, outcome: "sent" | "failed") =>
      t.mutation(internal.automation.complete, {
        key,
        runId,
        outcome,
        error: outcome === "failed" ? "no result" : undefined,
      });
    await t.mutation(internal.automation.claim, { key, runId: "run-1" });
    expect(await complete("run-1", "failed")).toEqual({ updated: true });
    expect(await complete("run-1", "failed")).toEqual({ updated: false });
    expect(await complete("run-2", "sent")).toEqual({ updated: false });
    expect(await complete("run-1", "sent")).toEqual({ updated: true });
    expect(await complete("run-1", "failed")).toEqual({ updated: false });
    const [event] = await eventsOf(t, loanId);
    expect(event.state).toBe("sent");
    expect(event.error).toBeUndefined();
  });

  test("an admin can send a failed notice again, but no reminder and nothing out of date", async () => {
    const { t, owner, borrower, admin, loanId } = await overdueLoan();
    await t.mutation(internal.automation.claimOverdue, { runId: "run-1" });
    await t.run(async (ctx) => {
      for (const e of await ctx.db.query("automationEvents").collect())
        await ctx.db.patch("automationEvents", e._id, {
          state: "failed",
          attempts: 5,
          error: "n8n answered 502",
        });
    });
    const { events } = await admin.query(api.automation.problems, {});
    const row = (kind: string) => events.find((e) => e.kind === kind)!;
    const resend = (kind: string, who = admin) =>
      who.mutation(api.automation.resend, { eventId: row(kind)._id });
    // The request is out of date, because the loan is approved by now.
    for (const kind of ["request_created", "overdue_reminder"]) {
      expect(row(kind).canResend).toBe(false);
      await expect(resend(kind)).rejects.toThrow("Only a failed notification");
    }
    expect(row("status_changed").canResend).toBe(true);
    for (const u of [owner, borrower])
      await expect(resend("status_changed", u)).rejects.toThrow("Only admins");
    await resend("status_changed");
    const event = (await eventsOf(t, loanId)).find(
      (e) => e.kind === "status_changed",
    )!;
    expect(event).toMatchObject({ state: "queued", attempts: 0 });
    expect(event.error).toBeUndefined();
    // A double click must not start a second delivery.
    await expect(resend("status_changed")).rejects.toThrow(
      "Only a failed notification",
    );
  });

  test("the list still warns about a double send after a resend that n8n never took", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("down", { status: 502 })),
    );
    const { t, admin, stranger, requestLoan } = await setup();
    const claimed = await requestLoan();
    const run = {
      key: `${claimed}:request_created:pending`,
      runId: "run-1",
    };
    await t.mutation(internal.automation.claim, run);
    await t.mutation(internal.automation.complete, {
      ...run,
      outcome: "failed",
    });
    const [{ _id: eventId }] = await eventsOf(t, claimed);
    await admin.mutation(api.automation.resend, { eventId });
    await requestLoan(stranger);
    await runScheduled(t);
    const { events } = await admin.query(api.automation.problems, {});
    // Newest first. Both failed with the same error, but only run-1 may have sent before.
    expect(events).toMatchObject([
      { message: "n8n answered 502", canResend: true, mayHaveArrived: false },
      { message: "n8n answered 502", canResend: true, mayHaveArrived: true },
    ]);
  });

  test("failed reminders do not push a notice out of the list", async () => {
    const { t, admin, loanId } = await overdueLoan();
    await t.run(async (ctx) => {
      const events = await ctx.db.query("automationEvents").collect();
      const notice = events.find((e) => e.kind === "status_changed")!;
      await ctx.db.patch("automationEvents", notice._id, { state: "failed" });
      for (let i = 0; i < 199; i++)
        await ctx.db.insert("automationEvents", {
          key: `${loanId}:overdue_reminder:${i}`,
          loanId,
          kind: "overdue_reminder",
          loanStatus: "approved",
          recipientId: notice.recipientId,
          state: "failed",
          attempts: 0,
          updatedAt: NOW,
        });
    });
    const { events } = await admin.query(api.automation.problems, {});
    expect(events.filter((e) => e.canResend)).toHaveLength(1);
  });

  test("timers from before a resend do not touch the new delivery", async () => {
    const { t, admin, requestLoan } = await setup();
    const loanId = await requestLoan();
    const key = `${loanId}:request_created:pending`;
    const claim = (runId: string) =>
      t.mutation(internal.automation.claim, { key, runId });
    const elapse = async (seconds: number) => {
      vi.advanceTimersByTime(seconds * 1000);
      await t.finishInProgressScheduledFunctions();
    };
    await elapse(1);
    await claim("run-1");
    await t.mutation(internal.automation.complete, {
      key,
      runId: "run-1",
      outcome: "failed",
    });
    await elapse(29);
    const [{ _id: eventId }] = await eventsOf(t, loanId);
    await admin.mutation(api.automation.resend, { eventId });
    // The first claim check is due at 60 s. The resend has its own at 90 s.
    await elapse(35);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect((await eventsOf(t, loanId))[0]).toMatchObject({
      state: "queued",
      attempts: 0,
    });
    // The lease of run-1 ends 15 min after its claim, while run-2 still holds the event.
    await claim("run-2");
    await elapse(14 * 60);
    expect((await eventsOf(t, loanId))[0]).toMatchObject({
      state: "sending",
      runId: "run-2",
    });
  });

  test("a signature from the future is refused", async () => {
    const { t } = await setup();
    expect(
      (
        await call(
          t,
          "/n8n/overdue",
          { runId: "1" },
          { at: Date.now() + 6 * 60_000 },
        )
      ).status,
    ).toBe(401);
  });

  test("a signed call with a missing field or an unknown outcome is refused", async () => {
    const { t } = await setup();
    expect((await call(t, "/n8n/events/claim", { key: "k" })).status).toBe(400);
    expect(
      (
        await call(t, "/n8n/events/complete", {
          key: "k",
          runId: "1",
          outcome: "SENT",
        })
      ).status,
    ).toBe(400);
    const report = {
      executionId: "1",
      workflow: "w",
      node: { name: "n" },
      message: "boom",
    };
    expect((await call(t, "/n8n/failures", report)).status).toBe(400);
  });

  test("without a secret the endpoints refuse every call", async () => {
    const { t } = await setup();
    vi.stubEnv("N8N_TO_CONVEX_SECRET", "");
    expect((await call(t, "/n8n/overdue", { runId: "1" })).status).toBe(503);
  });

  test("a new failure with a reused execution id is still recorded", async () => {
    const { t, admin } = await setup();
    const failure = {
      executionId: "1",
      workflow: "Loan notifications",
      node: "Send",
      message: "boom",
    };
    await call(t, "/n8n/failures", failure);
    await call(t, "/n8n/failures", { ...failure, message: "another problem" });
    expect((await admin.query(api.automation.problems, {})).runs).toHaveLength(
      2,
    );
  });

  test("a crashed n8n run is recorded once and releases what it held", async () => {
    const { t, admin, stranger, requestLoan } = await setup();
    const key = `${await requestLoan()}:request_created:pending`;
    await call(t, "/n8n/events/claim", { key, runId: "77" });
    const otherLoanId = await requestLoan(stranger);
    const otherKey = `${otherLoanId}:request_created:pending`;
    await call(t, "/n8n/events/claim", { key: otherKey, runId: "78" });
    const failure = {
      executionId: "77",
      workflow: "Loan notifications",
      node: "Send",
      message: "boom",
    };
    await call(t, "/n8n/failures", failure);
    await call(t, "/n8n/failures", failure);
    const problems = await admin.query(api.automation.problems, {});
    expect(problems.runs).toHaveLength(1);
    expect(problems.events).toHaveLength(1);
    expect((await eventsOf(t, otherLoanId))[0].state).toBe("sending");
    // A crash after the result is saved must not undo it.
    await call(t, "/n8n/events/complete", {
      key: otherKey,
      runId: "78",
      outcome: "sent",
    });
    await call(t, "/n8n/failures", { ...failure, executionId: "78" });
    expect((await eventsOf(t, otherLoanId))[0].state).toBe("sent");
  });
});
