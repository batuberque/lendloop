"use client";

import { UserButton } from "@clerk/nextjs";
import { useConvex, useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useSyncExternalStore } from "react";
import { api } from "@/convex/_generated/api";
import { loanState } from "@/lib/format";

const LINKS = [
  { href: "/tools", label: "Tools" },
  { href: "/listings", label: "My listings" },
  { href: "/requests", label: "My requests" },
  { href: "/incoming", label: "Incoming requests" },
] as const;
const ADMIN_LINK = { href: "/admin", label: "Admin" } as const;

const linkClass =
  "inline-flex min-h-9 items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 pointer-coarse:min-h-11";

export function SiteHeader() {
  const pathname = usePathname();
  const me = useQuery(api.users.me);
  const incoming = useQuery(api.loans.incoming, me ? {} : "skip");
  const waiting = incoming?.filter((loan) => loanState(loan) === "pending").length ?? 0;

  return (
    <header className="border-b">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:m-2 focus:rounded-md focus:bg-card focus:p-2 focus:text-sm focus:font-medium"
      >
        Skip to content
      </a>
      <div className="mx-auto flex w-full max-w-page flex-wrap items-center justify-between gap-x-8 px-4 py-3 sm:px-6">
        <Link href="/tools" className={`${linkClass} font-semibold tracking-title`}>LendLoop</Link>
        <nav aria-label="Main" className="order-last w-full py-1 md:order-none md:w-auto md:flex-1 md:px-1">
          {/* 20rem breaks before "Incoming requests" on every phone, so the late count and Admin link move nothing above them. */}
          <ul className="flex max-w-80 flex-wrap gap-x-5 whitespace-nowrap sm:max-w-none">
            {(me?.role === "admin" ? [...LINKS, ADMIN_LINK] : LINKS).map(({ href, label }) => {
              const current = pathname === href;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={current ? "page" : undefined}
                    className={`${linkClass} text-sm font-medium ${current ? "underline" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {label}
                    {href === "/incoming" && waiting > 0 && <WaitingCount count={waiting} />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="flex min-h-9 min-w-7 items-center justify-end pointer-coarse:min-h-11 pointer-coarse:min-w-11">
          <UserButton
            // Important, because the styles of Clerk are not in a cascade layer and win over plain utilities.
            appearance={{ elements: { userButtonTrigger: "pointer-coarse:min-h-11! pointer-coarse:min-w-11! justify-end!" } }}
          />
        </div>
      </div>
      <ConnectionLine />
    </header>
  );
}

function WaitingCount({ count }: { count: number }) {
  return (
    <>
      <span aria-hidden className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs text-primary-foreground tabular-nums">
        {count}
      </span>
      <span className="sr-only">, {count} {count === 1 ? "needs" : "need"} your answer</span>
    </>
  );
}

function ConnectionLine() {
  const convex = useConvex();
  // Not useConvexConnectionState: it reads the state while rendering, which opens a WebSocket on the server.
  const offline = useSyncExternalStore(
    useCallback((notify) => convex.subscribeToConnectionState(notify), [convex]),
    () => {
      const { isWebSocketConnected, connectionRetries } = convex.connectionState();
      return !isWebSocketConnected && connectionRetries >= 2;
    },
    () => false,
  );
  return (
    <div role="status" className="mx-auto w-full max-w-page px-4 text-sm sm:px-6">
      {offline && <p className="pb-3">We can&apos;t reach the server. Retrying.</p>}
    </div>
  );
}
