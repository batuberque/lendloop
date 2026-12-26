"use client";

import { useMutation } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ErrorText } from "@/components/error-text";
import { PendingButton } from "@/components/pending-button";
import { Row } from "@/components/row";
import { TrustedBadge } from "@/components/status-badge";
import { api } from "@/convex/_generated/api";
import { useSubmit } from "@/lib/use-submit";

type Member = FunctionReturnType<typeof api.users.listForAdmin>[number];

export function MemberRow({
  member: { _id: userId, name, email, role, trustedLender },
}: {
  member: Member;
}) {
  const setTrusted = useMutation(api.users.setTrustedLender);
  const { pending, error, submit } = useSubmit();
  return (
    <Row
      name={name}
      badge={trustedLender && <TrustedBadge />}
      actions={
        <>
          <PendingButton
            variant="outline"
            pending={pending}
            aria-label={`${trustedLender ? "Remove trusted mark" : "Mark as trusted"}: ${name}`}
            onClick={(e) => {
              // The second click of a double click would undo the first one.
              if (e.detail > 1) return;
              submit(
                () => setTrusted({ userId, trusted: !trustedLender }),
                trustedLender
                  ? `${name} is no longer a Trusted Lender.`
                  : `${name} is a Trusted Lender.`,
              );
            }}
          >
            {trustedLender ? "Remove trusted mark" : "Mark as trusted"}
          </PendingButton>
          {error && (
            <ErrorText>{error}</ErrorText>
          )}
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
