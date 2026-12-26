"use client";

import { UserButton } from "@clerk/nextjs";
import { useConvex, useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useSyncExternalStore } from "react";
import { api } from "@/convex/_generated/api";
import { loanState } from "@/lib/format";
import { ThemeToggle } from "./theme-toggle";

const LINKS = [
  { href: "/tools", label: "Tools" },
  { href: "/listings", label: "My listings" },
  { href: "/requests", label: "My requests" },
  { href: "/incoming", label: "Incoming requests" },
] as const;
const ADMIN_LINK = { href: "/admin", label: "Admin" } as const;

const linkClass =
  "inline-flex min-h-9 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-11 md:h-15";

export function SiteHeader() {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const incoming = useQuery(api.loans.incoming, me ? {} : "skip");
  const links = me?.role === "admin" ? [...LINKS, ADMIN_LINK] : LINKS;
  const current = links.findIndex(({ href }) => href === pathname);
  /** The page moves the same way as the marker in the menu. */
  const directionTo = (index: number) =>
    index < current ? "nav-back" : "nav-forward";
  const waiting =
    incoming?.filter((loan) => loanState(loan) === "pending").length ?? 0;

  return (
    <header className="border-b">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:m-2 focus:rounded-md focus:bg-card focus:p-2 focus:text-sm focus:font-medium"
      >
        Skip to content
      </a>
      <div className="mx-auto flex w-full max-w-page flex-wrap items-center justify-between gap-x-9 px-4 pt-2 pb-1 sm:px-6 md:py-0">
        <Link
          href="/tools"
          transitionTypes={["nav", directionTo(0)]}
          className={`${linkClass} font-display text-xl font-semibold tracking-title active:text-muted-foreground`}
        >
          LendLoop
        </Link>
        <nav
          aria-label="Main"
          className="order-last w-full md:order-none md:w-auto md:flex-1"
        >
          {/* 20rem breaks before "Incoming requests" on every phone, so the late count and Admin link move nothing above them. */}
          <ul className="current-marker flex max-w-80 flex-wrap gap-x-5 whitespace-nowrap after:top-[calc(anchor(bottom)-6px)]! after:h-0.5! sm:max-w-none md:gap-x-6 md:after:top-auto! md:after:-bottom-px">
            {links.map(({ href, label }, i) => (
              <li key={href}>
                <Link
                  href={href}
                  transitionTypes={["nav", directionTo(i)]}
                  aria-current={pathname === href ? "page" : undefined}
                  className={`${linkClass} text-sm font-medium transition-colors ${
                    pathname === href
                      ? "not-supports-[anchor-name:--a]:underline"
                      : "text-muted-foreground hover:text-foreground active:text-foreground"
                  }`}
                >
                  {label}
                  {href === "/incoming" && waiting > 0 && (
                    <WaitingCount count={waiting} />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <div className="flex min-h-9 min-w-7 items-center justify-end pointer-coarse:min-h-11 pointer-coarse:min-w-11">
            <UserButton
              // Important, because the styles of Clerk are not in a cascade layer and win over plain utilities.
              appearance={{
                elements: {
                  userButtonTrigger:
                    "pointer-coarse:min-h-11! pointer-coarse:min-w-11! justify-end!",
                },
              }}
            />
          </div>
        </div>
      </div>
      <ConnectionLine />
    </header>
  );
}

function WaitingCount({ count }: { count: number }) {
  return (
    <>
      <span
        aria-hidden
        className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums"
      >
        {/* The length is in the key, so 9 to 10 changes at once instead of rolling back to 0. */}
        {[...String(count)].map((digit, i, all) => (
          <Digit key={`${all.length}-${i}`} value={Number(digit)} />
        ))}
      </span>
      <span className="sr-only">
        , {count} {count === 1 ? "needs" : "need"} your answer
      </span>
    </>
  );
}

function Digit({ value }: { value: number }) {
  return (
    <span className="h-4 overflow-hidden text-center leading-4 select-none">
      <span className="digit" style={{ translate: `0 ${value * -10}%` }}>
        {Array.from({ length: 10 }, (_, n) => (
          <span key={n} className="block">
            {n}
          </span>
        ))}
      </span>
    </span>
  );
}

function ConnectionLine() {
  const convex = useConvex();
  // Not useConvexConnectionState: it reads the state while rendering, which opens a WebSocket on the server.
  const offline = useSyncExternalStore(
    useCallback(
      (notify) => convex.subscribeToConnectionState(notify),
      [convex],
    ),
    () => {
      const { isWebSocketConnected, connectionRetries } =
        convex.connectionState();
      return !isWebSocketConnected && connectionRetries >= 2;
    },
    () => false,
  );
  return (
    // Over the page, so nothing moves and it also shows on a scrolled page and above a dialog.
    // Radix hides everything behind a dialog from screen readers, except what has aria-live.
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 left-4 z-60 text-sm"
    >
      {offline && (
        <p className="rounded-md border border-input bg-card px-3 py-2">
          We can’t reach the server. Retrying.
        </p>
      )}
    </div>
  );
}
