import { describe, expect, it } from "vitest";
import {
  altAzToEnu,
  buildStableViewBasis,
  createSphericalSkyProjector,
  dot,
} from "./sphericalView";
import {
  SKY_RIBBON_DIRS,
  SKY_RIBBON_LEAD,
  SKY_RIBBON_TICK_PX,
  skyRibbonElementTranslateX,
} from "./skyRibbon";

const EAST = [1, 0, 0] as const;
const UP = [0, 0, 1] as const;
const WIDTH = 390;
const HEIGHT = 844;

/** Center of the visible ribbon tick for an azimuth, in the heading strip. */
function ribbonTickX(az: number, heading: number): number {
  const translate = skyRibbonElementTranslateX(heading, WIDTH);
  const tickAz = ((az % 360) + 360) % 360;
  const centers = SKY_RIBBON_DIRS.map((_, i) => ({
    az: ((((i - SKY_RIBBON_LEAD.length) * 22.5) % 360) + 360) % 360,
    x: translate + i * SKY_RIBBON_TICK_PX + SKY_RIBBON_TICK_PX / 2,
  })).filter(t => Math.abs(t.az - tickAz) < 0.01 || Math.abs(t.az - tickAz - 360) < 0.01);
  return centers.reduce((best, t) =>
    Math.abs(t.x - WIDTH / 2) < Math.abs(best.x - WIDTH / 2) ? t : best,
  ).x;
}

describe("sky screen-right follows compass east", () => {
  it("facing north, screen-right is east and screen-up is zenith", () => {
    const basis = buildStableViewBasis(altAzToEnu(0, 0), null);
    expect(dot(basis.right, EAST)).toBeCloseTo(1, 5);
    expect(dot(basis.up, UP)).toBeCloseTo(1, 5);
  });

  it("facing east, screen-right is south (north stays on the left)", () => {
    const basis = buildStableViewBasis(altAzToEnu(90, 0), null);
    expect(basis.right[1]).toBeCloseTo(-1, 5);
    expect(dot(basis.up, UP)).toBeCloseTo(1, 5);
  });

  it("a star east of the look ray projects right of center; west projects left", () => {
    const basis = buildStableViewBasis(altAzToEnu(0, 20), null);
    const project = createSphericalSkyProjector(WIDTH, HEIGHT, basis, 90, 42);
    expect(project.toXY(30, 20)[0]).toBeGreaterThan(WIDTH / 2);
    expect(project.toXY(330, 20)[0]).toBeLessThan(WIDTH / 2);
  });

  it("canvas projections and the heading ribbon put the same direction on the same side", () => {
    for (const heading of [0, 90, 180, 270]) {
      const basis = buildStableViewBasis(altAzToEnu(heading, 20), null);
      const project = createSphericalSkyProjector(WIDTH, HEIGHT, basis, 90, 42);
      for (const delta of [45, -45]) {
        const az = ((heading + delta) % 360 + 360) % 360;
        const starX = project.toXY(az, 20)[0];
        const ribbonX = ribbonTickX(az, heading);
        expect(Math.sign(starX - WIDTH / 2)).toBe(Math.sign(delta));
        expect(Math.sign(ribbonX - WIDTH / 2)).toBe(Math.sign(delta));
      }
    }
  });

  it("keeps the right-handed basis through the horizon and near the pole", () => {
    let prev = buildStableViewBasis(altAzToEnu(30, 30), null);
    for (const alt of [10, 2, 0, -3, 10, 60, 88, 89.5]) {
      const basis = buildStableViewBasis(altAzToEnu(30, alt), prev);
      const view = altAzToEnu(30, alt);
      // right × view = up: the mirror-free, roll-free invariant.
      expect(dot(basis.right, view)).toBeCloseTo(0, 4);
      expect(dot(basis.up, UP)).toBeGreaterThan(-0.01);
      prev = basis;
    }
  });
});
