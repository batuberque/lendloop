import { Badge } from "@/components/ui/badge";
import { Cell, Cells, Section } from "./cell";
import { BorderSample, TextSample } from "./measure";

const SURFACES = [
  { name: "background", className: "bg-background" },
  { name: "card", className: "bg-card" },
  { name: "fill (secondary, accent)", className: "bg-accent" },
];

const TEXTS = [
  { className: "text-foreground", text: "Cordless drill with two batteries" },
  { className: "text-muted-foreground", text: "Power tools · Like new" },
  { className: "text-brand", text: "View request" },
  { className: "text-destructive", text: "Choose the last day." },
  { className: "text-positive", text: "Available" },
  { className: "text-warning", text: "Pending" },
];

export function ColorSection() {
  return (
    <Section id="color" title="Color">
      <Cells>
        <Cell label="Text roles on every surface" wide>
          <div className="grid gap-3 md:grid-cols-3">
            {SURFACES.map((surface) => (
              <div
                key={surface.name}
                className={`grid content-start gap-3 rounded-xl p-4 ${surface.className}`}
              >
                <p className="text-xs">{surface.name}</p>
                {TEXTS.map(({ className, text }) => (
                  <TextSample key={className} className={className}>
                    {text}
                  </TextSample>
                ))}
              </div>
            ))}
          </div>
        </Cell>
        <Cell label="Borders on every surface" wide>
          <div className="grid gap-3 md:grid-cols-3">
            {SURFACES.map((surface) => (
              <div
                key={surface.name}
                className={`grid gap-3 rounded-xl p-4 ${surface.className}`}
              >
                <BorderSample className="border-border" label="border" />
                <BorderSample className="border-input" label="input" />
                <BorderSample className="border-ring" label="ring" />
              </div>
            ))}
          </div>
        </Cell>
        <Cell label="Surfaces as they nest: page, card, board, fill">
          <div className="rounded-xl bg-card p-6">
            <div className="rounded-md bg-background p-6">
              <div className="rounded-md bg-accent p-6 text-sm">
                Tool shape
              </div>
            </div>
          </div>
        </Cell>
        <Cell label="Scrim over the page">
          <div className="relative rounded-xl bg-card p-6 text-sm">
            Behind an open dialog
            <div className="absolute inset-0 rounded-xl bg-scrim" />
          </div>
        </Cell>
        <Cell label="Status colors as fill">
          <div className="grid gap-2">
            {(
              [
                ["bg-positive-tint text-positive", "Available"],
                ["bg-warning-tint text-warning", "Pending"],
                ["bg-brand-tint text-brand", "Approved"],
                ["bg-destructive-tint text-destructive", "Overdue"],
              ] as const
            ).map(([className, text]) => (
              <div key={text} className={`rounded-md px-3 py-2 ${className}`}>
                <TextSample className="">{text}</TextSample>
              </div>
            ))}
          </div>
        </Cell>
        <Cell label="Solid fills, and all badge tones">
          <div className="rounded-md bg-primary px-3 py-2 text-primary-foreground">
            <TextSample className="">Send request</TextSample>
          </div>
          <div className="rounded-md bg-destructive px-3 py-2 text-primary-foreground">
            <TextSample className="">Delete listing</TextSample>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="positive">Available</Badge>
            <Badge variant="warning">Pending</Badge>
            <Badge variant="accent">Approved</Badge>
            <Badge variant="destructive">Overdue</Badge>
            <Badge variant="neutral">Returned</Badge>
          </div>
        </Cell>
      </Cells>
    </Section>
  );
}
