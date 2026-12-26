"use client";

import { useMutation, useQuery } from "convex/react";
import { useSearchParams } from "next/navigation";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { ErrorText } from "@/components/error-text";
import { FilterLinks } from "@/components/filter-links";
import { ListLimit, ListSection } from "@/components/list";
import { ListSkeleton } from "@/components/list-skeleton";
import { LoanRow } from "@/components/loan-row";
import { PageHeader } from "@/components/page-header";
import { PageNotFound } from "@/components/page-not-found";
import { PendingButton } from "@/components/pending-button";
import { Row } from "@/components/row";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { eventLabel, formatTime, loanState } from "@/lib/format";
import { useLive } from "@/lib/use-live";
import { useSubmit } from "@/lib/use-submit";
import { MemberRow } from "./member-row";
import { ToolRow } from "./tool-row";

const VIEWS = [
  { value: "loans", label: "Loans" },
  { value: "listings", label: "Listings" },
  { value: "members", label: "Members" },
  { value: "automation", label: "Automation" },
];

/** Render inside UserGate. The admin queries belong below the role check, so they never run for other users. */
export function AdminViews() {
  const me = useQuery(api.users.me);
  const param = useSearchParams().get("view");
  if (me?.role !== "admin") return <PageNotFound />;
  const view = VIEWS.some((v) => v.value === param) ? param! : "loans";
  return (
    <>
      <PageHeader title="Admin" />
      <FilterLinks
        label="Admin views"
        param="view"
        options={VIEWS}
        current={view}
      />
      {view === "loans" && <Loans />}
      {view === "listings" && <Listings />}
      {view === "members" && <Members />}
      {view === "automation" && <Automation />}
    </>
  );
}

function Loans() {
  const loans = useLive(useQuery(api.loans.listAll));
  if (!loans) return <ListSkeleton />;
  if (loans.length === 0) return <EmptyState title="No loans yet." />;
  const overdueFirst = [...loans].sort(
    (a, b) =>
      Number(loanState(b) === "overdue") - Number(loanState(a) === "overdue"),
  );
  return (
    <>
      <ul className="grid gap-2">
        {overdueFirst.map((loan) => (
          <LoanRow key={loan._id} loan={loan} viewer="admin" />
        ))}
      </ul>
      <ListLimit count={loans.length} />
    </>
  );
}

function Listings() {
  const tools = useQuery(api.tools.list, {});
  const remove = useMutation(api.tools.remove);
  if (!tools) return <ListSkeleton />;
  if (tools.length === 0) return <EmptyState title="No tools listed." />;
  return (
    <>
      <ul className="grid gap-2">
        {tools.map((tool) => (
          <ToolRow
            key={tool._id}
            tool={tool}
            action={
              <ConfirmButton
                label="Remove"
                name={`Remove: ${tool.name}`}
                title={`Remove "${tool.name}"?`}
                text="Neighbors won’t see it any more. Pending requests will be declined. A running loan stays open until it is returned."
                confirmLabel="Remove listing"
                done={`${tool.name} is removed.`}
                run={() => remove({ toolId: tool._id })}
              />
            }
          />
        ))}
      </ul>
      <ListLimit count={tools.length} />
    </>
  );
}

function Members() {
  const members = useQuery(api.users.listForAdmin);
  if (!members) return <ListSkeleton />;
  return (
    <>
      <ul className="grid gap-2">
        {members.map((member) => (
          <MemberRow key={member._id} member={member} />
        ))}
      </ul>
      <ListLimit count={members.length} />
    </>
  );
}

function Automation() {
  const problems = useQuery(api.automation.problems);
  if (!problems) return <ListSkeleton />;
  const { runs, events } = problems;
  if (runs.length === 0 && events.length === 0)
    return <EmptyState title="No failures recorded." />;
  return (
    <div className="grid gap-10">
      <Failures
        title="Failed n8n runs"
        max={20}
        rows={runs.map(({ _id, at, where, message }) => ({
          _id,
          at,
          what: where,
          message,
        }))}
      />
      <Failures
        title="Failed notifications"
        rows={events.map((e) => {
          const what = `${eventLabel(e)} for ${e.toolName}`;
          return {
            _id: e._id,
            at: e.at,
            what,
            message: e.message,
            actions: e.canResend && (
              <ResendButton
                eventId={e._id}
                name={`Send again: ${what}, ${formatTime(e.at)}`}
                mayHaveArrived={e.mayHaveArrived}
              />
            ),
          };
        })}
      />
    </div>
  );
}

function ResendButton({
  eventId,
  name,
  mayHaveArrived,
}: {
  eventId: Id<"automationEvents">;
  name: string;
  mayHaveArrived: boolean;
}) {
  const resend = useMutation(api.automation.resend);
  const { pending, error, submit } = useSubmit();
  const run = () => resend({ eventId });
  const done = "The notification is queued again.";
  if (mayHaveArrived)
    return (
      <ConfirmButton
        label="Send again"
        name={name}
        title="Send this notification again?"
        text="The first message may already have gone out, so the member could get it twice."
        confirmLabel="Send again"
        done={done}
        run={run}
        variant="default"
      />
    );
  return (
    <>
      <PendingButton
        variant="outline"
        aria-label={name}
        pending={pending}
        onClick={() => submit(run, done)}
      >
        Send again
      </PendingButton>
      {error && (
        <ErrorText>{error}</ErrorText>
      )}
    </>
  );
}

type Failure = {
  _id: string;
  at: number;
  what: string;
  message: string;
  actions?: React.ReactNode;
};

function Failures({
  title,
  rows,
  max,
}: {
  title: string;
  rows: Failure[];
  /** The limit of the query, when it is not the usual one. */
  max?: number;
}) {
  if (rows.length === 0) return null;
  return (
    <div className="tabular-nums">
      <ListSection title={title}>
        {rows.map((row) => (
          <Row
            key={row._id}
            name={formatTime(row.at)}
            badge={null}
            actions={row.actions}
          >
            <div className="text-sm wrap-break-word">
              <p>{row.what}</p>
              <p className="text-muted-foreground">{row.message}</p>
            </div>
          </Row>
        ))}
      </ListSection>
      <ListLimit count={rows.length} max={max} />
    </div>
  );
}
