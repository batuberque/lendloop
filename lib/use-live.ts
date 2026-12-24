import { useDeferredValue, useState } from "react";

/**
 * The list on screen for the result of a live query. The old list stays while the next one loads,
 * and a change renders in the background, because `ViewTransition` animates nothing else.
 */
export function useLive<T>(result: T | undefined) {
  const [last, setLast] = useState(result);
  if (result !== undefined && result !== last) setLast(result);
  // The first list appears at once, without motion.
  return useDeferredValue(last) ?? last;
}
