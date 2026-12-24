"use client";

import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";

export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div role="alert">
      <EmptyState
        title={<h1>We couldn&apos;t load this page.</h1>}
        action={<Button onClick={() => retry()}>Try again</Button>}
      />
    </div>
  );
}
