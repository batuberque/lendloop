import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/list-skeleton";
import { UserGate } from "@/components/user-gate";
import { AdminViews } from "./admin-views";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  const skeleton = <ListSkeleton title filter />;
  return (
    <Suspense fallback={skeleton}>
      <UserGate skeleton={skeleton}>
        <AdminViews />
      </UserGate>
    </Suspense>
  );
}
