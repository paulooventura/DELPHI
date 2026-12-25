import { describe, expect, it } from "vitest";
import { DEEP_SKY_OBJECTS } from "./deepSkyCatalog";
import { PLACES, SGR_A, galaxyHeart, heartView, starSwarm } from "./skyHeart";
import { INNER_SKY_LY } from "./universe";

describe("the heart of everything", () => {
  it("covers every nebula and cluster on the map", () => {
    for (const d of DEEP_SKY_OBJECTS) if (INNER_SKY_LY[d.id]) expect(PLACES[d.id], d.id).toBeTruthy();
  });
  it("puts a black hole where one is known and a star in the small ones", () => {
    const m87 = galaxyHeart({ cat: "M87", common: "Virgo A", kind: "e", size: 120_000 });
    expect(m87).toMatchObject({ kind: "hole", measured: true });
    expect(galaxyHeart({ cat: "Phoenix", common: "Phoenix Dwarf", kind: "i", size: 2_000 })).toMatchObject({ kind: "star", imagined: true });
    expect(galaxyHeart({ cat: "M33", common: "Triangulum", kind: "s", size: 61_000 }).kind).toBe("star");
    // Sagittarius A* is about 12.7 million km in radius
    expect(SGR_A.kind === "hole" && SGR_A.radiusLy * 9.4607e12).toBeGreaterThan(12.5e6);
    expect(heartView(SGR_A).close).toBeLessThan(1e-4);
  });
  it("has stars to show at every depth", () => {
    const s = starSwarm(6000, 40_000, 5);
    const within = (a: number, b: number) => {
      let n = 0;
      for (let i = 0; i < s.length; i += 5) {
        const r = Math.hypot(s[i]!, s[i + 1]!, s[i + 2]!);
        if (r >= a && r < b) n++;
      }
      return n;
    };
    for (const r of [30, 300, 3000, 20_000]) expect(within(r / 3, r)).toBeGreaterThan(300);
    expect(within(0, 5)).toBeLessThan(200);
  });
});
