import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { UserGate } from "@/components/user-gate";
import { MyListings } from "./my-listings";
import { ToolFormDialog } from "./tool-form-dialog";

export const metadata: Metadata = { title: "My listings" };

export default function ListingsPage() {
  return (
    <>
      <PageHeader title="My listings" action={<ToolFormDialog />} />
      <Suspense fallback={<ListSkeleton cards />}>
        <UserGate skeleton={<ListSkeleton cards />}>
          <MyListings />
        </UserGate>
      </Suspense>
    </>
  );
}
