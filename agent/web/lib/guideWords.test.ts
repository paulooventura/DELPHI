import { describe, expect, it } from "vitest";
import { activeWordIndex, type TimedWord } from "./guideWords";

const words: TimedWord[] = [
  { w: "Arriving", s: 0, e: 0.8 },
  { w: "at", s: 0.8, e: 1 },
  { w: "Delphi", s: 1, e: 1.6 },
  { w: "Pilgrims", s: 3.1, e: 3.8 },
];

describe("activeWordIndex", () => {
  it("starts on the first word before any audio has played", () => {
    expect(activeWordIndex(words, 0)).toBe(0);
  });

  it("follows the timing, including across a long pause", () => {
    expect(activeWordIndex(words, 0.9)).toBe(1);
    expect(activeWordIndex(words, 3.2)).toBe(3);
  });

  it("holds the last word after the line ends", () => {
    expect(activeWordIndex(words, 99)).toBe(3);
  });
});
