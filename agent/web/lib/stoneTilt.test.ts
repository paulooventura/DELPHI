import { describe, expect, it } from "vitest";
import { tiltFrom } from "./stoneTilt";

describe("stone tilt", () => {
  it("is centred on however the phone is being held", () => {
    expect(tiltFrom({ x: 5, y: 48 }, 48, 5).tilt).toEqual({ x: 0, y: 0 });
  });
  it("reaches full effect at a comfortable tilt and stops there", () => {
    expect(tiltFrom({ x: 0, y: 40 }, 40, 24).tilt.x).toBe(1);
    expect(tiltFrom({ x: 0, y: 40 }, 40, 80).tilt.x).toBe(1);
    expect(tiltFrom({ x: 0, y: 40 }, 10, 0).tilt.y).toBe(-1);
  });
  it("slowly takes a new grip as the new centre", () => {
    let rest = { x: 0, y: 40 };
    for (let i = 0; i < 1500; i += 1) rest = tiltFrom(rest, 60, 0).rest;
    expect(rest.y).toBeGreaterThan(59);
  });
});
