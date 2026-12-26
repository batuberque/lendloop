import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { ThemeToggle } from "@/components/theme-toggle";
import { LazySections } from "./lazy-sections";

export const metadata: Metadata = { title: "Kitchen sink" };

/** The whole design system on one page. Development only. Add a new shared component here by hand. */
export default function KitchenSinkPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <>
      <PageHeader title="Kitchen sink" action={<ThemeToggle />} />
      <Suspense>
        <LazySections />
      </Suspense>
    </>
  );
}
