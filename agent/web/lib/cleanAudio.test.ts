import { describe, expect, it } from "vitest";
import { seamlessNoise } from "./cleanAudio";

describe("sound without clicks", () => {
  it("joins the end of a noise loop to its beginning", () => {
    let b = 0;
    const d = seamlessNoise(24000, () => (b = 0.98 * b + 0.02 * (Math.random() * 2 - 1)) * 3);
    let step = 0;
    for (let i = 1; i < d.length; i++) step = Math.max(step, Math.abs(d[i]! - d[i - 1]!));
    expect(Math.abs(d[0]! - d[d.length - 1]!)).toBeLessThanOrEqual(step * 1.5);
    expect(Math.abs(d.reduce((a, v) => a + v, 0) / d.length)).toBeLessThan(1e-4);
  });
});
