import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-page px-4 sm:px-6">
      <header className="py-3">
        <p className="font-semibold tracking-title">LendLoop</p>
      </header>
      <main className="py-8">
        <EmptyState
          title={<h1 className="text-2xl leading-tight font-semibold tracking-title">Page not found</h1>}
          action={<Button asChild><Link href="/tools">Browse tools</Link></Button>}
        />
      </main>
    </div>
  );
}
