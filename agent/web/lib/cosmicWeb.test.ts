import { describe, expect, it } from "vitest";
import { OBSERVABLE_LY, SUPERCLUSTERS, along, deepWeb, highways, nearWeb } from "./cosmicWeb";
import { LANIAKEA, galacticDir } from "./universe";

const len = (v: { x: number; y: number; z: number }) => Math.hypot(v.x, v.y, v.z);

describe("the galaxy highways", () => {
  it("puts the measured superclusters where they are", () => {
    expect(SUPERCLUSTERS.length).toBe(44);
    for (const s of SUPERCLUSTERS) expect(len(s.p) / s.dist).toBeCloseTo(1, 6);
    // Shapley lies near galactic (312, 31)
    const sh = SUPERCLUSTERS.find(s => s.name.startsWith("Shapley") && s.dist > 6e8)!;
    const want = galacticDir(312, 31);
    expect((sh.p.x * want.x + sh.p.y * want.y + sh.p.z * want.z) / sh.dist).toBeGreaterThan(0.98);
  });
  it("joins every supercluster, Laniakea included, into one web", () => {
    const roads = nearWeb();
    const reached = new Set([LANIAKEA.centre]);
    for (let grew = true; grew; ) {
      grew = false;
      for (const r of roads)
        if (reached.has(r.a) !== reached.has(r.b)) {
          reached.add(r.a).add(r.b);
          grew = true;
        }
    }
    expect(reached.size).toBe(45);
  });
  it("runs each road from end to end", () => {
    const [r] = highways([{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }], 20);
    expect(along(r!, 0)).toEqual({ x: 0, y: 0, z: 0 });
    expect(along(r!, 1)).toEqual({ x: 10, y: 0, z: 0 });
  });
  it("stays inside what can be seen", () => {
    for (const r of deepWeb()) expect(Math.max(len(r.a), len(r.b))).toBeLessThan(OBSERVABLE_LY);
  });
});
