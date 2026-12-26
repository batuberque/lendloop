"use client";

import dynamic from "next/dynamic";

/** Only in the browser: the sample loans depend on today, and Node and the browser format a range of days differently. */
export const LazySections = dynamic(() => import("./sections"), { ssr: false });
