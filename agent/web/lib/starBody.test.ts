import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { parseStars } from "./orreryCatalog";
import { starBody } from "./starBody";

const stars = parseStars(JSON.parse(readFileSync("public/orrery/stars.json", "utf8")));
const of = (name: string) => {
  const s = stars.find(x => x.name === name)!;
  return starBody(s.vmag, s.distLy, s.bv);
};

describe("stars up close", () => {
  it("lands near the measured sizes and temperatures", () => {
    // [radius in Suns low–high, kelvin low–high] around published values
    const known: Record<string, [number, number, number, number]> = {
      Sirius: [1.4, 2.2, 8800, 11000], Vega: [2, 3.4, 8800, 11000], Arcturus: [18, 33, 4000, 4700], Aldebaran: [32, 66, 3500, 4200], Betelgeuse: [350, 1300, 3000, 3900], Rigel: [45, 130, 9500, 14000], Procyon: [1.6, 2.5, 6100, 7000],
    };
    for (const [n, [r0, r1, t0, t1]] of Object.entries(known)) {
      const b = of(n);
      const line = `${n} R ${b.radius.toFixed(1)} T ${b.tempK.toFixed(0)} L ${b.lum.toFixed(0)}`;
      expect(b.radius, line).toBeGreaterThan(r0);
      expect(b.radius, line).toBeLessThan(r1);
      expect(b.tempK, line).toBeGreaterThan(t0);
      expect(b.tempK, line).toBeLessThan(t1);
    }
  });
  it("gives a Sun-like star the Sun's size", () => {
    const b = starBody(4.83, 32.6156, 0.65);
    expect(b.radius).toBeGreaterThan(0.9);
    expect(b.radius).toBeLessThan(1.1);
  });
});
