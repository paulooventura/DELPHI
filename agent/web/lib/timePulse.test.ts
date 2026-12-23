import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startTimePulse, timeBeat } from "./timePulse";

describe("the felt clock", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("knows a second, a minute and an hour apart", () => {
    expect(timeBeat(new Date(2026, 11, 22, 20, 36, 5))).toBe("second");
    expect(timeBeat(new Date(2026, 11, 22, 20, 36, 0))).toBe("minute");
    expect(timeBeat(new Date(2026, 11, 22, 21, 0, 0))).toBe("hour");
  });

  it("beats once per second, with the hour in its place, and stops", () => {
    vi.setSystemTime(new Date(2026, 11, 22, 20, 59, 57, 300));
    const got: string[] = [];
    const stop = startTimePulse(b => got.push(b));
    vi.advanceTimersByTime(4000);
    expect(got).toEqual(["second", "second", "hour", "second"]);
    stop();
    vi.advanceTimersByTime(3000);
    expect(got).toHaveLength(4);
  });
});
