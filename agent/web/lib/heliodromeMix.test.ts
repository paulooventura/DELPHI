import { describe, expect, it } from "vitest";
import { MIX_DEFAULT, mixGain, readMix } from "./heliodromeMix";

describe("Heliodrome mixer", () => {
  it("leaves the tuned sound untouched at rest, silent at 0, louder at 100", () => {
    expect(mixGain(MIX_DEFAULT.high)).toBe(1);
    expect(mixGain(0)).toBe(0);
    expect(mixGain(100)).toBeCloseTo(2.04, 2);
  });
  it("survives missing, broken or out-of-range saved values", () => {
    expect(readMix(null)).toEqual(MIX_DEFAULT);
    expect(readMix("nonsense")).toEqual(MIX_DEFAULT);
    expect(readMix('{"high":400,"low":-3,"bells":"x"}')).toEqual({ high: 100, low: 0, temple: 70, ticks: 70, bells: 70 });
  });
});
