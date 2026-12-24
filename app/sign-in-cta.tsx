"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export function SignInCta() {
  const { isSignedIn } = useAuth();
  if (isSignedIn) {
    return (
      <Button asChild>
        <Link href="/tools" transitionTypes={["nav"]}>
          Browse tools
        </Link>
      </Button>
    );
  }
  return (
    <SignInButton
      mode="modal"
      forceRedirectUrl="/tools"
      signUpForceRedirectUrl="/tools"
    >
      <Button>Sign in to lend or borrow</Button>
    </SignInButton>
  );
}
