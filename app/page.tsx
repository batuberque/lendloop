import { fetchQuery } from "convex/nextjs";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState } from "@/components/empty-state";
import { ListLimit } from "@/components/list";
import { ThemeToggle } from "@/components/theme-toggle";
import { api } from "@/convex/_generated/api";
import { LazyToolField } from "./lazy-tool-field";
import { PublicBoard, PublicBoardSkeleton } from "./public-board";
import { SignInCta } from "./sign-in-cta";

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-page px-4 sm:px-6">
      <header className="flex items-center justify-between py-4">
        <p className="font-display text-xl font-semibold tracking-title">
          LendLoop
        </p>
        <ThemeToggle />
      </header>
      <main>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 gap-y-6 pt-10 pb-12 min-[68rem]:grid-rows-[1fr_auto_1fr] min-[68rem]:pt-8">
          <h1 className="col-span-2 self-end font-display text-[clamp(1.75rem,8.6vw,4rem)] leading-[1.05] font-semibold tracking-tagline text-balance min-[68rem]:col-span-1">
            {/* The size keeps each sentence on one line, from 320px up. */}
            <span className="inline-block">Borrow what you need.</span>{" "}
            <span className="inline-block">Lend what you don&rsquo;t.</span>
          </h1>
          <p className="col-span-2 max-w-[40ch] text-lg leading-[1.45] text-pretty text-muted-foreground md:col-span-1">
            LendLoop is a tool board for your neighborhood. Find a drill for the
            weekend, or lend the one in your garage.
          </p>
          <div className="col-start-1">
            <SignInCta />
          </div>
          {/* Has its size before the drawing loads, so that nothing moves. */}
          <div className="relative col-start-2 size-32 md:row-span-2 md:row-start-2 md:size-52 min-[68rem]:row-span-3 min-[68rem]:row-start-1 min-[68rem]:size-88">
            <LazyToolField />
          </div>
        </div>
        <section aria-labelledby="available" className="pb-10">
          <h2
            id="available"
            className="mb-4 text-xl font-semibold tracking-title"
          >
            Available now
          </h2>
          <Suspense fallback={<PublicBoardSkeleton />}>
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
  const tools = await fetchQuery(api.tools.listPublic, {}).catch(
    (error: unknown) => {
      console.error(error);
      return null;
    },
  );

  if (!tools) {
    return (
      <EmptyState
        title="We couldn't load the tools."
        action={
          // A full page load, so the retry is sure to fetch again.
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a
            href="/"
            className="text-sm font-medium text-brand underline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Try again
          </a>
        }
      />
    );
  }
  if (tools.length === 0) {
    return (
      <EmptyState title="Nothing to borrow right now. You can lend a tool of your own." />
    );
  }
  return (
    <>
      <PublicBoard tools={tools} />
      <ListLimit count={tools.length} />
    </>
  );
}
