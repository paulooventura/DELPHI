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

/** Where each displayed field starts in the single spoken line (title → then → now). */
export type ReadalongPart = { text: string; start: number };

export function readalongParts(parts: readonly string[]): ReadalongPart[] {
  let cursor = 0;
  return parts.map(text => {
    const part = { text, start: cursor };
    cursor += (text.match(/\S+/g) || []).length;
    return part;
  });
}

/** Load a line's word map; a missing file simply leaves the words unhighlighted. */
export async function loadWordTiming(lineId: string): Promise<GuideWordTiming | null> {
  if (typeof fetch !== "function") return null;
  try {
    const file = `/voice/${lineId.replace(/\./g, "-")}.words.json`;
    const res = await fetch(file, { cache: "force-cache" });
    if (!res.ok) return null;
    const data = await res.json() as GuideWordTiming;
    return Array.isArray(data.words) && data.words.length ? data : null;
  } catch {
    return null;
  }
}
