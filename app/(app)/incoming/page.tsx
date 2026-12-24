import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { UserGate } from "@/components/user-gate";
import { IncomingRequests } from "./incoming-requests";

export const metadata: Metadata = { title: "Incoming requests" };

export default function IncomingPage() {
  return (
    <>
      <PageHeader title="Incoming requests" />
      <Suspense fallback={<ListSkeleton section />}>
        <UserGate skeleton={<ListSkeleton section />}>
          <IncomingRequests />
        </UserGate>
      </Suspense>
    </>
  );
}
