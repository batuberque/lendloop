import { expect, test } from "vitest";
import {
  CHANGE,
  letterAt,
  restDelay,
  SCRAMBLE,
  scrambledLetter,
  WORDS,
} from "./tool-field";

const columns = 54;
const cells = Array.from({ length: columns * 42 }, (_, i) => i);

test("a row can be read as the words of the loop", () => {
  const row = Array.from({ length: columns }, (_, column) =>
    letterAt(column, 3),
  ).join("");
  expect(row).toContain("LENDBORROWRETURN");
});

test("a changing cell shows only letters of the words", () => {
  const seen = new Set(cells.map((cell) => scrambledLetter(cell, cell * 16)));
  expect([...seen].sort()).toEqual([...new Set(WORDS)].sort());
});

test("every cell scrambles in full and rests before the change ends", () => {
  const delays = cells.map((cell) => restDelay(cell, columns));
  expect(Math.min(...delays)).toBeGreaterThanOrEqual(SCRAMBLE);
  expect(Math.max(...delays)).toBeLessThanOrEqual(CHANGE);
});

test("a change moves from left to right", () => {
  const mean = (from: number, to: number) => {
    const delays = cells
      .filter((cell) => cell % columns >= from && cell % columns < to)
      .map((cell) => restDelay(cell, columns));
    return delays.reduce((a, b) => a + b) / delays.length;
  };
  expect(mean(0, 18)).toBeLessThan(mean(18, 36));
  expect(mean(18, 36)).toBeLessThan(mean(36, 54));
});
