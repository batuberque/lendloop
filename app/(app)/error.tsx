"use client";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export default function PageError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <div role="alert">
      <PageHeader title="We couldn’t load this page." />
      <Button onClick={() => retry()}>Try again</Button>
    </div>
  );
}
