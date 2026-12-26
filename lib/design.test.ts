// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";

const read = (file: string) => readFileSync(file, "utf8");
const css = read("app/globals.css");
const design = read("DESIGN.md");
const screens = ["app", "components"].flatMap((dir) =>
  readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".tsx"))
    .map((file) => join(dir, file)),
);
const components = screens.filter((file) => file.startsWith("components"));
/** The first column of the tables between two headings of DESIGN.md. A name in a sentence explains nothing. */
const listed = (from: string, to: string) =>
  design
    .slice(design.indexOf(from), design.indexOf(to))
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .map((line) => line.split("|")[1])
    .join();
const nameOf = (file: string) => file.split("/").pop()!.replace(".tsx", "");

/** Every file that `start` imports, directly or through another file. */
function reachable(start: string[]) {
  const seen = new Set<string>();
  const queue = [...start];
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    for (const [, path] of read(file).matchAll(
      /(?:from |import\()"([@.]\/?[^"]*)"/g,
    )) {
      const base = path.startsWith("@/")
        ? path.slice(2)
        : join(dirname(file), path);
      const found = `${base}.tsx`;
      if (existsSync(found)) queue.push(found);
    }
  }
  return seen;
}

test("DESIGN.md says what every color role is for", () => {
  const roles = [...css.matchAll(/--([\w-]+): light-dark\(/g)].map((m) => m[1]);
  expect(roles.length).toBeGreaterThan(0);
  const explained = listed("## Color", "## Type");
  expect(roles.filter((role) => !explained.includes(`\`${role}\``))).toEqual(
    [],
  );
});

test("DESIGN.md names every component, and every file it names exists", () => {
  const explained = listed("## Components", "## Writing");
  const missing = components.filter(
    (file) => !explained.includes(`\`${nameOf(file)}\``),
  );
  const gone = [...design.matchAll(/`((?:app|components|lib)\/[^`]+\.\w+)`/g)]
    .map((m) => m[1])
    .filter((file) => !existsSync(file));
  expect({ missing, gone }).toEqual({ missing: [], gone: [] });
});

test("the kitchen sink shows every component", () => {
  // It needs a signed-in user and has no look of its own.
  const invisible = ["components/user-gate.tsx"];
  const shown = reachable([
    "app/(app)/kitchen-sink/page.tsx",
    "app/(app)/layout.tsx",
  ]);
  expect(
    components.filter((file) => !shown.has(file) && !invisible.includes(file)),
  ).toEqual([]);
});

test("colors come from the roles, so both themes and the contrast test cover them", () => {
  const palette =
    /\b(?:bg|text|border|ring|fill|stroke|outline)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d+)\b/;
  const raw = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/i;
  const found = screens
    // The browser bar cannot read a CSS variable. The next test compares its values.
    .filter((file) => file !== "app/layout.tsx")
    .filter((file) => palette.test(read(file)) || raw.test(read(file)));
  expect(found).toEqual([]);
});

test("the browser bar has the color of the page", () => {
  const [, light, dark] = css.match(
    /--background: light-dark\((#\w+), (#\w+)\)/,
  )!;
  expect(read("app/layout.tsx")).toContain(
    `PAGE_COLOR = { light: "${light}", dark: "${dark}" }`,
  );
});

test("light surfaces stay a cool grey, because white was too bright and cream belongs to another product", () => {
  for (const surface of ["background", "card", "fill"]) {
    const [, hex] = css.match(
      new RegExp(`--${surface}: light-dark\\(#(\\w{6}),`),
    )!;
    const [red, , blue] = [0, 2, 4].map((i) =>
      parseInt(hex.slice(i, i + 2), 16),
    );
    expect(red, `${surface} is almost white`).toBeLessThanOrEqual(0xf0);
    expect(blue, `${surface} is warm`).toBeGreaterThan(red);
  }
});

test("every page header has the theme switch, so people know that there are two themes", () => {
  const headers = screens.filter((file) => /<header\b/.test(read(file)));
  expect(headers.length).toBeGreaterThan(0);
  expect(
    headers.filter((file) => !read(file).includes("<ThemeToggle")),
  ).toEqual([]);
});

test("nothing appears on scroll or grows on hover, because motion only shows a change", () => {
  const banned =
    /hover:(?:[\w-]+:)*(?:-?(?:scale|translate|size)-|\[(?:scale|translate|transform):)|whileInView|animation-timeline|animate-on-scroll/;
  expect(
    [...screens, "app/globals.css"].filter((file) => banned.test(read(file))),
  ).toEqual([]);
});
