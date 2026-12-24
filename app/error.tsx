"use client";

import PageError from "./(app)/error";

export default function RootError(
  props: React.ComponentProps<typeof PageError>,
) {
  return (
    <main className="mx-auto w-full max-w-page px-4 py-8 sm:px-6">
      <PageError {...props} />
    </main>
  );
}
