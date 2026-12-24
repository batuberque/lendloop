/** The words of the product in a loop. Without spaces, so that a tool has no holes. */
export const WORDS = "LENDBORROWRETURN";
/** Milliseconds in which a changing cell runs through other letters. */
export const SCRAMBLE = 260;
/** Milliseconds from the start of a change until its last cell rests. */
export const CHANGE = 1000;

/** A number from 0 to 1 that is always the same for one seed. */
const noise = (seed: number) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/** Each row starts five letters later, so that the words do not line up in columns. */
export const letterAt = (column: number, row: number) =>
  WORDS[(column + row * 5) % WORDS.length];

/** A new letter every 65 ms. */
export const scrambledLetter = (cell: number, time: number) =>
  WORDS[Math.floor(noise(cell + Math.floor(time / 65) * 7.13) * WORDS.length)];

/** Milliseconds until a cell rests. A change crosses the tool from left to right, with a ragged front. */
export const restDelay = (cell: number, columns: number) =>
  SCRAMBLE +
  (CHANGE - SCRAMBLE) *
    (0.7 * ((cell % columns) / columns) + 0.3 * noise(cell));
