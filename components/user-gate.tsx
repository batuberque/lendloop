"use client";

import {
  RedirectToSignIn,
  SignOutButton,
  useAuth,
  useClerk,
} from "@clerk/nextjs";
import {
  Authenticated,
  AuthLoading,
  Unauthenticated,
  useMutation,
  useQuery,
} from "convex/react";
import { useEffect, useState } from "react";
import { api } from "@/convex/_generated/api";
import { errorMessage } from "@/lib/format";
import { EmptyState } from "./empty-state";
import { ListSkeleton } from "./list-skeleton";
import { Button } from "./ui/button";

type Props = { children: React.ReactNode; skeleton?: React.ReactNode };

/** Mounts its children only when the signed-in user has a row, so their queries cannot fail for that reason. */
export function UserGate({ children, skeleton = <ListSkeleton /> }: Props) {
  return (
    <>
      <AuthLoading>
        <SigningIn skeleton={skeleton} />
      </AuthLoading>
      <Unauthenticated>
        <NoConvexUser skeleton={skeleton} />
      </Unauthenticated>
      <Authenticated>
        <WithUserRow skeleton={skeleton}>{children}</WithUserRow>
      </Authenticated>
    </>
  );
}

/** Convex waits for Clerk without an end, also when the script of Clerk is blocked or cannot be reached. */
function SigningIn({ skeleton }: { skeleton: React.ReactNode }) {
  if (useClerk().status !== "error") return skeleton;
  return (
    <div role="alert">
      <EmptyState
        title="We couldn’t load sign-in."
        text="Check your connection, or allow this page in your content blocker."
        action={<Button onClick={() => location.reload()}>Try again</Button>}
      />
    </div>
  );
}

function NoConvexUser({ skeleton }: { skeleton: React.ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return skeleton;
  // A redirect for a signed-in Clerk user could loop, for example with a wrong issuer setting.
  return isSignedIn ? (
    <AccountProblem title="We couldn’t verify your sign-in." />
  ) : (
    <RedirectToSignIn />
  );
}

function WithUserRow({ children, skeleton }: Props) {
  const me = useQuery(api.users.me);
  const store = useMutation(api.users.store);
  const [error, setError] = useState<string>();

  useEffect(() => {
    store().catch((e) => setError(errorMessage(e)));
  }, [store]);

  if (me) return children;
  if (error)
    return (
      <AccountProblem title="We couldn’t set up your account." text={error} />
    );
  return skeleton;
}

function AccountProblem({ title, text }: { title: string; text?: string }) {
  return (
    <div role="alert">
      <EmptyState
        title={title}
        text={text}
        action={
          <SignOutButton>
            <Button variant="outline">Sign out</Button>
          </SignOutButton>
        }
      />
    </div>
  );
}
