import { beforeEach, describe, expect, it } from "vitest";
import { cameraAzimuthAltitude, heldCompassAzimuth } from "./deviceAttitude";
import {
  getCompassYawOffsetDeg,
  resetOrientationCalibration,
  resolveHeldCompassDeg,
  setMagneticDeclinationDeg,
  setUserAzimuthOffsetDeg,
} from "./orientationCalibration";

const off = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
type E = DeviceOrientationEvent & { webkitCompassHeading?: number };
const ev = (alpha: number, beta: number, gamma: number, webkitCompassHeading?: number) =>
  ({ alpha, beta, gamma, webkitCompassHeading, absolute: false }) as E;

describe("a compass held any way", () => {
  beforeEach(() => {
    resetOrientationCalibration();
    setMagneticDeclinationDeg(0);
    setUserAzimuthOffsetDeg(0);
  });

  it("lying flat, reads the top edge all the way round", () => {
    for (let h = 0; h < 360; h += 15) expect(off(heldCompassAzimuth(360 - h, 0, 0), h)).toBeLessThan(0.001);
  });

  it("does not move while the phone goes from flat to upright to overhead", () => {
    for (let h = 0; h < 360; h += 45) {
      for (let beta = 0; beta <= 175; beta += 5) expect(off(heldCompassAzimuth(360 - h, beta, 0), h)).toBeLessThan(0.001);
    }
  });

  it("agrees with the sky's look direction when upright, at any roll", () => {
    for (const gamma of [-60, -20, 0, 20, 60]) {
      expect(off(heldCompassAzimuth(70, 90, gamma), cameraAzimuthAltitude(70, 90, gamma).az)).toBeLessThan(0.001);
    }
  });

  it("stays steady with an unsteady hand: a few degrees of wobble near flat never swings the dial", () => {
    for (const beta of [-4, 0, 4]) for (const gamma of [-4, 0, 4]) expect(off(heldCompassAzimuth(270, beta, gamma), 90)).toBeLessThan(1);
  });

  it("follows the edge that is up when the screen is turned sideways", () => {
    expect(off(heldCompassAzimuth(0, 0, 0, 90), 90)).toBeLessThan(0.001);
  });

  it("learns true north lying flat, and keeps it when the phone is raised", () => {
    expect(off(resolveHeldCompassDeg(ev(200, 3, 1, 40))!, 40)).toBeLessThan(0.5);
    expect(getCompassYawOffsetDeg()).not.toBeNull();
    expect(off(resolveHeldCompassDeg(ev(200, 55, 1, 40))!, 40)).toBeLessThan(2);
    expect(off(resolveHeldCompassDeg(ev(200, 88, 0, 40))!, 40)).toBeLessThan(2);
  });
});
