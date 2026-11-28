/** Word timings for the Pythia read-along, generated at build time by local Whisper. */

export type TimedWord = { w: string; s: number; e: number };
export type GuideWordTiming = { id: string; text: string; duration: number; words: TimedWord[] };

/** Index of the word being spoken at `at` seconds; the first word is index 0. */
export function activeWordIndex(words: readonly TimedWord[], at: number): number {
  let index = 0;
  for (let i = 1; i < words.length; i += 1) {
    if (words[i]!.s <= at) index = i;
    else break;
  }
  return index;
}
