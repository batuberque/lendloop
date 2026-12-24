import { clerkMiddleware } from "@clerk/nextjs/server";

// Early redirect for convenience. The access rules are in the Convex functions.
export default clerkMiddleware(async (auth, req) => {
  if (req.nextUrl.pathname === "/") return;
  const { isAuthenticated, redirectToSignIn } = await auth();
  if (!isAuthenticated) return redirectToSignIn();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|txt|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/(.*)",
  ],
};
