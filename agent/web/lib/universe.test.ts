import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GALAXY, sunGalacticPosition } from "./skyOrrery";
import { LANIAKEA, armGlow, discAxes, discStarAt, equatorialToGalactic, galaxyAt, galacticDir, insideGalaxy, orbitSweep, readGalaxies, spaceScale } from "./universe";

const far = readGalaxies(JSON.parse(readFileSync("public/orrery/galaxies.json", "utf8")));
const len = (v: { x: number; y: number; z: number }) => Math.hypot(v.x, v.y, v.z);

describe("from the Milky Way to Laniakea", () => {
  it("keeps the Sun and a star at the Sun's distance in step", () => {
    const y = 40e6;
    const sun = sunGalacticPosition(y);
    const s = discStarAt({ r: GALAXY.sunRadiusLy, th: Math.PI, z: 0, a: 1, bulge: false, warm: 0 }, y);
    expect(s.x).toBeCloseTo(sun.x, 0);
    expect(s.y).toBeCloseTo(sun.y, 0);
  });
  it("turns inner stars faster than outer ones, all the same way", () => {
    expect(orbitSweep(10_000, 1e6)).toBeLessThan(orbitSweep(40_000, 1e6));
    expect(orbitSweep(40_000, 1e6)).toBeLessThan(0);
  });
  it("keeps the spiral open however long time runs", () => {
    for (const y of [0, 1e9, 4.5e9]) {
      const g = Array.from({ length: 360 }, (_, i) => armGlow(25_000, (i * Math.PI) / 180, y));
      expect(Math.max(...g)).toBeGreaterThan(0.95);
      expect(Math.min(...g)).toBeLessThan(0.25);
    }
  });
  it("trails its spiral arms behind the turn", () => {
    const peak = (r: number, near: number) => {
      let best = near;
      for (let d = -0.7; d <= 0.7; d += 0.002) if (armGlow(r, near + d, 0) > armGlow(r, best, 0)) best = near + d;
      return best;
    };
    const inner = peak(25_000, 0);
    const outer = peak(26_000, inner);
    // the outer part of an arm sits back along the way the stars came from
    expect(Math.sign(outer - inner)).toBe(-Math.sign(orbitSweep(25_000, 1e6)));
  });
  it("puts the galactic centre and Andromeda where they are", () => {
    const c = equatorialToGalactic(17.761, -29.008);
    expect(c.x).toBeGreaterThan(0.9999);
    const m31 = equatorialToGalactic(0.712, 41.27);
    const want = galacticDir(121.17, -21.57);
    expect(m31.x * want.x + m31.y * want.y + m31.z * want.z).toBeGreaterThan(0.9999);
  });
  it("carries the Sun's neighbours along with it", () => {
    const d = galacticDir(100, 20);
    for (const y of [0, 5e7, 9e8]) {
      const p = insideGalaxy(d, 400, y);
      const s = sunGalacticPosition(y);
      expect(len({ x: p.x - s.x, y: p.y - s.y, z: p.z - s.z })).toBeCloseTo(400, 3);
    }
  });
  it("lets space grow by about 7% in a billion years, and holds the Local Group", () => {
    expect(spaceScale(0)).toBeCloseTo(1, 9);
    expect(spaceScale(1e9)).toBeGreaterThan(1.06);
    expect(spaceScale(1e9)).toBeLessThan(1.08);
    const m33 = far.list.find(g => g.cat === "LMC")!;
    expect(galaxyAt(m33, 1e9)).toEqual(galaxyAt(m33, 0));
  });
  it("has real galaxies at real distances", () => {
    expect(far.list.length).toBeGreaterThan(10_000);
    const at = (c: string) => far.list.find(g => g.cat === c)!;
    expect(at("M31").dist).toBe(2.54e6);
    expect(at("M87").dist / 54e6).toBeCloseTo(1, 0);
    expect(at("M31").home).toBe(1);
    expect(at("M87").home).toBe(2);
    expect(far.clusters.find(c => c.name === "Coma Cluster")!.dist).toBeGreaterThan(3e8);
    // we live inside Laniakea, near its edge; Coma does not
    expect(len(LANIAKEA.centre)).toBeLessThan(LANIAKEA.radius);
  });
  it("gives each disc two level axes at right angles", () => {
    const { e1, e2 } = discAxes(galacticDir(40, 30), 0.4, 35);
    expect(len(e1)).toBeCloseTo(1, 9);
    expect(len(e2)).toBeCloseTo(1, 9);
    expect(e1.x * e2.x + e1.y * e2.y + e1.z * e2.z).toBeCloseTo(0, 9);
  });
});
