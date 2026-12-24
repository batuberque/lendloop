import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { UserGate } from "@/components/user-gate";
import { MyRequests } from "./my-requests";

export const metadata: Metadata = { title: "My requests" };

export default function RequestsPage() {
  return (
    <>
      <PageHeader title="My requests" />
      <Suspense fallback={<ListSkeleton section />}>
        <UserGate skeleton={<ListSkeleton section />}>
          <MyRequests />
        </UserGate>
      </Suspense>
    </>
  );
}
