import { beforeEach, describe, expect, it } from "vitest";
import { STORE_GATE, chamberOpen, grantPurchase, startTrial, storeGateState } from "./storeGate";

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
});

describe("store gate", () => {
  it("is off by default, so every chamber opens", () => {
    expect(STORE_GATE.enabled).toBe(false);
    expect(chamberOpen("sky", storeGateState(0, ""))).toBe(true);
  });

  it("locks chambers but not the demo once on", () => {
    const s = storeGateState(0, "?gate=1");
    expect(chamberOpen("sky", s)).toBe(false);
    expect(chamberOpen("home", s)).toBe(true);
    expect(s.trialAvailable).toBe(true);
  });

  it("opens for the trial window, then closes", () => {
    startTrial(1000);
    const day = 86_400_000;
    expect(chamberOpen("sky", storeGateState(1000 + day, "?gate=1"))).toBe(true);
    const after = storeGateState(1000 + (STORE_GATE.trialDays + 1) * day, "?gate=1");
    expect(after.trialAvailable).toBe(false);
    expect(chamberOpen("sky", after)).toBe(false);
  });

  it("a purchase opens everything", () => {
    grantPurchase();
    expect(chamberOpen("rings", storeGateState(0, "?gate=1"))).toBe(true);
  });
});
