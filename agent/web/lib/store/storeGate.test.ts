import { beforeEach, describe, expect, it } from "vitest";
import { STORE_GATE, chamberOpen, grantPurchase, previewFor, storeGateState } from "./storeGate";

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
});

describe("store gate (demo: Agon, Heliodrome, Studies)", () => {
  it("is off by default, so every room opens", () => {
    expect(STORE_GATE.enabled).toBe(false);
    expect(STORE_GATE.priceLabel).toBe("US$2.29");
    expect(chamberOpen("sky", storeGateState(0, ""))).toBe(true);
  });

  it("the demo opens the Heliodrome, the Studies and the Omphalos only", () => {
    const s = storeGateState(0, "?gate=1");
    for (const open of ["home", "rings", "studies", "about"]) expect(chamberOpen(open, s)).toBe(true);
    for (const locked of ["sky", "you", "cast", "atlas", "senses", "decompose"]) {
      expect(chamberOpen(locked, s)).toBe(false);
    }
    expect(s.trialAvailable).toBe(false);
  });

  it("each locked room has its narrated preview", () => {
    expect(previewFor("sky")).toBe("aether");
    expect(previewFor("you")).toBe("psyche");
    expect(previewFor("cast")).toBe("cast");
    expect(previewFor("atlas")).toBe("instruments");
  });

  it("a purchase opens everything", () => {
    grantPurchase();
    expect(chamberOpen("sky", storeGateState(0, "?gate=1"))).toBe(true);
  });
});
