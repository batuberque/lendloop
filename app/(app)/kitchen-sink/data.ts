import type { Id } from "@/convex/_generated/dataModel";
import { addDays, utcToday, type Loan, type Tool } from "@/lib/format";

/** Names have 80 characters at most, descriptions 500, see `convex/tools.ts`. */
export const LONGEST_NAME =
  "Professional 18V cordless hammer drill with two batteries, charger and carry box";
const LONG_TEXT =
  "Works well on brick and concrete. The box has two batteries, a charger, a depth stop and a set of masonry bits from 5 to 12 mm.\nPlease charge both batteries before you bring it back. The second one holds less than it used to, so start with the first. The chuck needs a firm turn by hand to close, and it can slip when it is only half closed. Use ear protection. If the drill stops, let it cool down for ten minutes and try again. I am at home in the evening after 18:00, so please bring it back then.";

/** The first one has 280 characters, the most a note can have, see `convex/loans.ts`. */
export const NOTES = [
  "Tighten the chain every ten minutes, and keep the spare key in the side pocket of the bag. The zip on the left side sticks, so pull it slowly and never by the loose thread. Dry everything before you pack it. The pegs bend in stony ground, so bring a mallet. Ask if it jams at all.",
  "Tighten the chain every ten minutes.",
];

export const TOOLS: Tool[] = [
  {
    _id: "sample-drill" as Id<"tools">,
    name: LONGEST_NAME,
    category: "power tools",
    condition: "like new",
    description: LONG_TEXT,
    available: true,
    ownerName: "Maximiliane Featherstonehaugh-Oyelaran",
    trustedLender: true,
  },
  {
    _id: "sample-shovel" as Id<"tools">,
    name: "Garden shovel",
    category: "garden",
    condition: "worn",
    description: "",
    available: false,
    ownerName: "Deniz",
    trustedLender: false,
  },
  {
    _id: "sample-tent" as Id<"tools">,
    name: "Two-person tent",
    category: "camping",
    condition: "good",
    description: "Dry it before you fold it.",
    available: true,
    ownerName: "Benjamin Smith",
    trustedLender: true,
  },
];

/** The fields that `tools.mine` returns. */
export const MY_TOOLS: Tool[] = TOOLS.map(
  ({ _id, name, category, condition, description, available }) => ({
    _id,
    name,
    category,
    condition,
    description,
    available,
  }),
);

/** One loan for each state. A function, because the states depend on today. */
export function sampleLoans(): Loan[] {
  const today = utcToday();
  const loan = (
    key: string,
    status: Loan["status"],
    start: number,
    end: number,
    more?: Partial<Loan>,
  ): Loan => ({
    _id: `sample-${key}` as Id<"loans">,
    toolId: "sample-tent" as Id<"tools">,
    toolBooked: false,
    toolName: "Two-person tent",
    ownerName: "Benjamin Smith",
    borrowerName: "Deniz",
    startDate: addDays(today, start),
    endDate: addDays(today, end),
    status,
    note: undefined,
    activity: [],
    ...more,
  });
  return [
    loan("pending", "pending", 2, 6),
    loan("taken", "pending", 1, 3, {
      toolBooked: true,
      toolName: LONGEST_NAME,
      ownerName: "Maximiliane Featherstonehaugh-Oyelaran",
    }),
    loan("overdue", "approved", -9, -2, {
      toolName: "Garden shovel",
      activity: [
        {
          _id: "sample-event-2" as Id<"automationEvents">,
          kind: "overdue_reminder",
          loanStatus: "approved",
          state: "failed",
          at: Date.parse(today),
        },
        {
          _id: "sample-event-1" as Id<"automationEvents">,
          kind: "status_changed",
          loanStatus: "approved",
          state: "sent",
          at: Date.parse(addDays(today, -9)),
        },
      ],
    }),
    loan("running", "approved", -3, 4),
    loan("later", "approved", 5, 8),
    loan("expired", "pending", -5, -1),
    loan("declined", "declined", 1, 2),
    loan("cancelled", "cancelled", 1, 2),
    loan("returned", "returned", -12, -8, { note: NOTES[0] }),
  ];
}
