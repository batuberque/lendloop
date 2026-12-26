"use client";

import { ClerkFailed, SignInButton, useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { ErrorText } from "@/components/error-text";
import { Button } from "@/components/ui/button";

export function SignInCta() {
  const { isSignedIn } = useAuth();
  if (isSignedIn) {
    return (
      <Button asChild>
        <Link href="/tools" transitionTypes={["nav", "nav-forward"]}>
          Browse tools
        </Link>
      </Button>
    );
  }
  return (
    <div className="grid justify-items-start gap-2">
      <SignInButton
        mode="modal"
        forceRedirectUrl="/tools"
        signUpForceRedirectUrl="/tools"
      >
        <Button>Sign in to lend or borrow</Button>
      </SignInButton>
      <ClerkFailed>
        <ErrorText>We couldn’t load sign-in. Reload the page.</ErrorText>
      </ClerkFailed>
    </div>
  );
}
