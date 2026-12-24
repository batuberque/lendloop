import { fetchQuery } from "convex/nextjs";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { ListLimit } from "@/components/list";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import { CATEGORY_LABELS } from "@/lib/format";
import { SignInCta } from "./sign-in-cta";

const gridClass = "grid gap-2 sm:grid-cols-2";

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-page px-4 sm:px-6">
      <header className="py-3">
        <p className="font-semibold tracking-title">LendLoop</p>
      </header>
      <main>
        <div className="flex flex-col items-start gap-6 py-16 sm:py-20">
          <h1 className="text-3xl font-semibold tracking-display text-balance sm:text-5xl sm:leading-[1.1]">
            {/* inline-block, so a phone breaks between the sentences and not inside one. */}
            <span className="inline-block">Borrow what you need.</span>{" "}
            <span className="inline-block">Lend what you don&apos;t.</span>
          </h1>
          <p className="max-w-[65ch] text-xl leading-[1.4] text-pretty text-muted-foreground">
            LendLoop is a tool board for your neighborhood. Find a drill for the weekend, or lend the one in your garage.
          </p>
          <SignInCta />
        </div>
        <section aria-labelledby="available" className="pb-10">
          <h2 id="available" className="mb-6 text-xl font-semibold tracking-title">Available now</h2>
          <Suspense fallback={<TileSkeleton />}>
            <AvailableTools />
          </Suspense>
        </section>
      </main>
    </div>
  );
}

async function AvailableTools() {
  // The Convex client uses a random number, so the fetch cannot be prerendered.
  await connection();
  const tools = await fetchQuery(api.tools.listPublic, {}).catch((error: unknown) => {
    console.error(error);
    return null;
  });

  if (!tools) {
    return (
      <EmptyState
        title="We couldn't load the tools."
        action={
          // A full page load, so the retry is sure to fetch again.
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a href="/" className="text-sm font-medium text-brand underline focus-visible:outline-2 focus-visible:outline-offset-2">
            Try again
          </a>
        }
      />
    );
  }
  if (tools.length === 0) {
    return <EmptyState title="Nothing to borrow right now. You can lend a tool of your own." />;
  }
  return (
    <>
      <ul className={gridClass}>
        {tools.map((tool, i) => (
          <li key={i} className="flex min-w-0 items-baseline justify-between gap-3 rounded-xl bg-card p-4">
            <span className="min-w-0 font-medium wrap-break-word">{tool.name}</span>
            <span className="shrink-0 text-sm text-muted-foreground">{CATEGORY_LABELS[tool.category]}</span>
          </li>
        ))}
      </ul>
      <ListLimit count={tools.length} />
    </>
  );
}

// ListSkeleton has the shape of the signed-in rows, not of these one-line tiles.
function TileSkeleton() {
  return (
    <div>
      <span className="sr-only">Loading</span>
      <div aria-hidden className={gridClass}>
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-3 rounded-xl bg-card p-4">
            <div className="flex h-[1.59375rem] items-center"><Skeleton className="h-4 w-32" /></div>
            <Skeleton className="h-3 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
