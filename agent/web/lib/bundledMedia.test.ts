import { describe, expect, it } from "vitest";
import { mediaArrived } from "./bundledMedia";

describe("bundled sound files", () => {
  it("accepts the iPhone app's status-less media and a normal website reply", () => {
    expect(mediaArrived({ ok: false, status: 0, type: "basic" })).toBe(true);
    expect(mediaArrived({ ok: false, status: 0, type: "default" })).toBe(true);
    expect(mediaArrived({ ok: true, status: 200, type: "basic" })).toBe(true);
  });
  it("still refuses a missing file or a failed request", () => {
    expect(mediaArrived({ ok: false, status: 404, type: "basic" })).toBe(false);
    expect(mediaArrived({ ok: false, status: 0, type: "error" })).toBe(false);
    expect(mediaArrived({ ok: false, status: 0, type: "opaque" })).toBe(false);
  });
});
