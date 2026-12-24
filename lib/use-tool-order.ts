import { useLayoutEffect, useState } from "react";
import type { Tool } from "./format";

const NONE: ReadonlyMap<string, boolean> = new Map();

/**
 * Available tools first, otherwise the server order. A tool that is booked or returned while the list is open keeps
 * its place, so nobody loses sight of it. The list is sorted again when it has other tools or when the page opens.
 */
export function useToolOrder(tools: Tool[] | undefined) {
  // Which tools were available at the last sort.
  const [free, setFree] = useState(NONE);
  if (
    tools &&
    (tools.length !== free.size || tools.some((tool) => !free.has(tool._id)))
  ) {
    setFree(new Map(tools.map((tool) => [tool._id, tool.available])));
  }
  // Next keeps a visited route mounted but hidden, so forget the order when the route goes away.
  useLayoutEffect(() => () => setFree(NONE), []);

  // The sort is stable, so each group keeps the server order.
  return (
    tools &&
    [...tools].sort((a, b) => Number(free.get(b._id)) - Number(free.get(a._id)))
  );
}
