// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const css = readFileSync("app/globals.css", "utf8");
const [lightBlock, darkBlock] = [...css.matchAll(/:root \{([^}]*)\}/g)].map(
  (m) => m[1],
);
const colors = (block: string) =>
  Object.fromEntries(
    [...block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((m) => [
      m[1],
      m[2],
    ]),
  );
const themes = { light: colors(lightBlock), dark: colors(darkBlock) };

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

const surfaces = ["background", "card", "fill"];
const texts = [
  "foreground",
  "muted-foreground",
  "brand",
  "destructive",
  "positive",
  "warning",
];
const pairs: [text: string, surface: string, minimum: number][] = [
  ...texts.flatMap((text) =>
    surfaces.map((surface): [string, string, number] => [text, surface, 4.5]),
  ),
  ...surfaces.map((surface): [string, string, number] => ["input", surface, 3]),
  ...["positive", "warning", "brand", "destructive"].map(
    (tone): [string, string, number] => [tone, `${tone}-tint`, 4.5],
  ),
  ["primary-foreground", "foreground", 4.5],
  ["primary-foreground", "destructive", 4.5],
];

for (const [theme, color] of Object.entries(themes)) {
  test(`${theme} theme meets WCAG AA`, () => {
    const failed = pairs.filter(
      ([text, surface, minimum]) =>
        !(contrast(color[text], color[surface]) >= minimum),
    );
    expect(failed).toEqual([]);
  });
}

test("focus rings keep full opacity and nothing has a shadow", () => {
  const found = ["app", "components"].flatMap((dir) =>
    readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((file) => /\.(tsx?|css)$/.test(file))
      .map((file) => join(dir, file))
      .filter((file) =>
        /ring-ring\/|ring-destructive\/|shadow-/.test(
          readFileSync(file, "utf8"),
        ),
      ),
  );
  expect(found).toEqual([]);
});
