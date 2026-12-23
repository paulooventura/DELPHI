import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => [] as string[]);
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock("@capacitor/haptics", () => ({
  ImpactStyle: { Light: "light", Medium: "medium", Heavy: "heavy" },
  NotificationType: { Success: "ok" },
  Haptics: {
    impact: async ({ style }: { style: string }) => void calls.push(style),
    vibrate: async ({ duration }: { duration: number }) => void calls.push(`hum ${duration}`),
    notification: async () => void calls.push("chime"),
  },
}));
vi.stubGlobal("window", { addEventListener: () => {} });
vi.stubGlobal("document", { visibilityState: "visible", addEventListener: () => {} });

import { muteHaptics, pulseHaptic, unmuteHaptics } from "./haptics";

beforeEach(() => {
  calls.length = 0;
  unmuteHaptics();
});

describe("the felt clock on a phone", () => {
  it("each second is a heartbeat, firmer then softer", async () => {
    await pulseHaptic("second");
    expect(calls).toEqual(["medium", "light"]);
  });
  it("the minute hums and the hour is longer and deeper", async () => {
    await pulseHaptic("minute");
    expect(calls).toEqual(["hum 220"]);
    calls.length = 0;
    await pulseHaptic("hour");
    expect(calls).toEqual(["heavy", "hum 700", "heavy"]);
  });
  it("goes silent halfway when the app is left", async () => {
    const beat = pulseHaptic("second");
    await Promise.resolve();
    muteHaptics();
    await beat;
    expect(calls).toEqual(["medium"]);
  });
});
