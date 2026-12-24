import type { Metadata } from "next";
import { PageNotFound } from "@/components/page-not-found";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-page px-4 sm:px-6">
      <header className="py-4">
        <p className="font-display text-xl font-semibold tracking-title">
          LendLoop
        </p>
      </header>
      <main className="py-8">
        <PageNotFound />
      </main>
    </div>
  );
}
