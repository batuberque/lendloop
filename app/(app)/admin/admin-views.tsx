"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { FilterLinks } from "@/components/filter-links";
import { ListLimit, ListSection } from "@/components/list";
import { ListSkeleton } from "@/components/list-skeleton";
import { LoanRow } from "@/components/loan-row";
import { PageHeader } from "@/components/page-header";
import { Row } from "@/components/row";
import { TrustedBadge } from "@/components/status-badge";
import { ToolRow } from "@/components/tool-row";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { eventLabel, formatTime, loanState } from "@/lib/format";
import { useSubmit } from "@/lib/use-submit";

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
  if (me?.role !== "admin") {
    return (
      <EmptyState
        title={<h1 className="text-2xl leading-tight font-semibold tracking-title">Page not found</h1>}
        action={<Button asChild><Link href="/tools">Browse tools</Link></Button>}
      />
    );
  }
  const view = VIEWS.some((v) => v.value === param) ? param! : "loans";
  return (
    <>
      <PageHeader title="Admin" />
      <FilterLinks label="Admin views" param="view" options={VIEWS} current={view} />
      {view === "loans" && <Loans />}
      {view === "listings" && <Listings />}
      {view === "members" && <Members />}
      {view === "automation" && <Automation />}
    </>
  );
}

function Loans() {
  const loans = useQuery(api.loans.listAll);
  if (!loans) return <ListSkeleton />;
  if (loans.length === 0) return <EmptyState title="No loans yet." />;
  const overdueFirst = [...loans].sort(
    (a, b) => Number(loanState(b) === "overdue") - Number(loanState(a) === "overdue"),
  );
  return (
    <>
      <ul className="grid gap-2">
        {overdueFirst.map((loan) => <LoanRow key={loan._id} loan={loan} viewer="admin" />)}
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
                title={`Remove "${tool.name}"?`}
                text="Neighbors won't see it any more. Pending requests will be declined. A running loan stays open until it is returned."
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
        {members.map((member) => <Member key={member._id} member={member} />)}
      </ul>
      <ListLimit count={members.length} />
    </>
  );
}

function Member({ member }: { member: FunctionReturnType<typeof api.users.listForAdmin>[number] }) {
  const setTrusted = useMutation(api.users.setTrustedLender);
  const { pending, error, submit } = useSubmit();
  const { _id: userId, name, email, role, trustedLender } = member;
  return (
    <Row
      name={name}
      badge={trustedLender && <TrustedBadge />}
      actions={
        <>
          <Button
            variant="outline"
            disabled={pending}
            onClick={() =>
              submit(
                () => setTrusted({ userId, trusted: !trustedLender }),
                trustedLender ? `${name} is no longer a Trusted Lender.` : `${name} is a Trusted Lender.`,
              )
            }
          >
            {pending ? "Saving…" : trustedLender ? "Remove trusted mark" : "Mark as trusted"}
          </Button>
          {error && <p role="alert" className="text-destructive">{error}</p>}
        </>
      }
    >
      <div className="text-sm text-muted-foreground wrap-break-word">
        {email && <p>{email}</p>}
        {role === "admin" && <p>Admin</p>}
      </div>
    </Row>
  );
}

function Automation() {
  const problems = useQuery(api.automation.problems);
  if (!problems) return <ListSkeleton />;
  const { runs, events } = problems;
  if (runs.length === 0 && events.length === 0) return <EmptyState title="No failures recorded." />;
  return (
    <div className="grid gap-10">
      <Failures
        title="Failed n8n runs"
        rows={runs.map(({ _id, at, where, message }) => ({ _id, at, what: where, message }))}
      />
      <Failures
        title="Failed notifications"
        rows={events.map((e) => ({ _id: e._id, at: e.at, what: `${eventLabel(e)} for ${e.toolName}`, message: e.message }))}
      />
    </div>
  );
}

type Failure = { _id: string; at: number; what: string; message: string };

function Failures({ title, rows }: { title: string; rows: Failure[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="tabular-nums">
      <ListSection title={title}>
        {rows.map((row) => (
          <Row key={row._id} name={formatTime(row.at)} badge={null}>
            <div className="text-sm wrap-break-word">
              <p>{row.what}</p>
              <p className="text-muted-foreground">{row.message}</p>
            </div>
          </Row>
        ))}
      </ListSection>
      <ListLimit count={rows.length} max={20} />
    </div>
  );
}
