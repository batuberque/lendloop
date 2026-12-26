"use client";

import { Section } from "./cell";
import { useMeasured } from "./measure";

/** Each style with the classes of the place that uses it. */
const STYLES = [
  {
    name: "Tagline",
    className:
      "font-display text-[clamp(1.75rem,8.6vw,4rem)] leading-[1.05] font-semibold tracking-tagline text-balance",
    text: "Borrow what you need. Lend what you don’t.",
  },
  {
    name: "Page title",
    className:
      "font-display text-3xl leading-[1.15] font-semibold tracking-display sm:text-4xl sm:leading-[1.15]",
    text: "Incoming requests",
  },
  {
    name: "Wordmark",
    className: "font-display text-xl font-semibold tracking-title",
    text: "LendLoop",
  },
  {
    name: "Section and dialog title",
    className: "text-xl font-semibold tracking-title",
    text: "Needs your answer",
  },
  {
    name: "Public sentence",
    className:
      "max-w-[40ch] text-lg leading-[1.45] text-pretty text-muted-foreground",
    text: "LendLoop is a tool board for your neighborhood. Find a drill for the weekend, or lend the one in your garage.",
  },
  {
    name: "Tool name",
    className: "font-medium",
    text: "Cordless drill with two batteries",
  },
  {
    name: "Body and dialog text",
    className: "max-w-[65ch] text-muted-foreground",
    text: "Neighbors won’t see it any more. Pending requests will be declined. A running loan stays open until it is returned.",
  },
  {
    name: "Button, label, navigation",
    className: "text-sm font-medium",
    text: "Request to borrow",
  },
  {
    name: "Details, hints, errors",
    className: "text-sm text-muted-foreground",
    text: "All members can read this. Don’t add your address or phone number.",
  },
  {
    name: "Badge",
    className: "text-xs font-medium",
    text: "Trusted Lender",
  },
  {
    name: "Numbers",
    className: "text-sm whitespace-pre-line tabular-nums",
    text: "11–17 Dec, 7 days\n24–28 Dec, 5 days",
  },
];

function read(element: HTMLElement) {
  const s = getComputedStyle(element);
  const family = s.fontFamily.split(",")[0].replaceAll('"', "");
  const loaded = document.fonts.check(`${s.fontWeight} 16px "${family}"`);
  const px = (value: string) => `${Math.round(parseFloat(value) * 10) / 10}`;
  return `${family}${loaded ? "" : " (not loaded)"}, ${px(s.fontSize)}/${px(s.lineHeight)}, ${s.fontWeight}`;
}

function TypeRow({ name, className, text }: (typeof STYLES)[number]) {
  const [ref, value] = useMeasured<HTMLParagraphElement>(read);
  return (
    <div className="grid gap-2 border-b py-4 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8">
      <div className="text-xs text-muted-foreground">
        <p>{name}</p>
        <p className="tabular-nums">{value}</p>
      </div>
      <p ref={ref} className={`min-w-0 ${className}`}>
        {text}
      </p>
    </div>
  );
}

export function TypeSection() {
  return (
    <Section id="type" title="Type">
      <div className="border-t">
        {STYLES.map((style) => (
          <TypeRow key={style.name} {...style} />
        ))}
      </div>
    </Section>
  );
}
