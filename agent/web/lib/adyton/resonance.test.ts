import { describe, expect, it } from "vitest";
import { pageKey, readResonance, RESONANCE_ON, RESONANCE_STEPS } from "./resonance";

describe("Adyton truth scale", () => {
  it("asks on every page, from not accurate to very accurate", () => {
    expect(RESONANCE_ON).toBe(true);
    expect(RESONANCE_STEPS.map(s => s.label)).toEqual(["Not accurate", "Mostly not", "Half and half", "Accurate", "Very accurate"]);
  });
  it("keeps only the page and the answer", () => {
    expect(readResonance({ page: "aloe-vera", value: 2, email: "a@b.c" })).toEqual({ page: "aloe-vera", value: 2 });
  });
  it("refuses anything that isn't one of the five answers or a page name", () => {
    for (const bad of [null, {}, { page: "aloe-vera", value: 5 }, { page: "aloe-vera", value: "2" }, { page: "A b", value: 1 }, { page: "x".repeat(61), value: 1 }]) {
      expect(readResonance(bad)).toBeNull();
    }
  });
  it("makes a plain key from a name", () => {
    expect(pageKey("Amphetamine / MDMA (class)")).toBe("amphetamine-mdma-class");
  });
});
