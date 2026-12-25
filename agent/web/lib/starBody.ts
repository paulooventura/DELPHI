/**
 * What a star is like up close, from what we measure from here: its brightness, distance and colour.
 * Temperature from colour (Ballesteros 2012), total light with the bolometric correction (Reed 1998),
 * size from both (Stefan–Boltzmann). Good to a few tenths for ordinary stars; giants are rougher.
 */
export type StarBody = {
  tempK: number;
  /** Suns. */
  lum: number;
  radius: number;
  /** Radius in light-years. */
  radiusLy: number;
  color: [number, number, number];
  kind: string;
  /** Boiling cells (granules) that fit in its radius; the Sun has about 700, a red supergiant a few dozen. */
  grain: number;
  /** How strongly its surface boils: 1 for the Sun and cooler, fading out for hot stars. */
  boil: number;
};

/** How far in you can go: the view ends about three boiling cells across. */
export const starDepth = (b: { grain: number }) => Math.max(24, Math.min(580, b.grain * 0.66));

export const SUN_RADIUS_LY = 7.3536e-8;

/** sRGB 0–255 of a glowing body at this temperature (Tanner Helland's fit). */
export function heatColor(t: number): [number, number, number] {
  const k = Math.max(1500, Math.min(40000, t)) / 100;
  const c = (v: number) => Math.round(Math.max(0, Math.min(255, v)));
  const r = k <= 66 ? 255 : 329.7 * Math.pow(k - 60, -0.1332);
  const g = k <= 66 ? 99.47 * Math.log(k) - 161.12 : 288.12 * Math.pow(k - 60, -0.0755);
  const b = k >= 66 ? 255 : k <= 19 ? 0 : 138.52 * Math.log(k - 10) - 305.04;
  return [c(r), c(g), c(b)];
}

export function starBody(vmag: number, distLy: number, bv: number | null): StarBody {
  const color = bv ?? 0.6;
  const b = Math.max(-0.4, Math.min(2, color));
  let tempK = 4600 * (1 / (0.92 * b + 1.7) + 1 / (0.92 * b + 0.62));
  if (b < -0.05) tempK = Math.min(32000, tempK * (1 + (-0.05 - b) * 5)); // the fit runs cool for the hottest stars
  const x = Math.log10(tempK) - 4;
  const bc = Math.max(-4, Math.min(0, -8.499 * x ** 4 + 13.421 * x ** 3 - 8.131 * x ** 2 - 3.901 * x - 0.438));
  const abs = vmag - 5 * Math.log10(Math.max(0.1, distLy) / 32.6156);
  const lum = Math.pow(10, -0.4 * (abs + bc - 4.74));
  const radius = Math.max(0.008, Math.min(1500, Math.sqrt(lum) * (5772 / tempK) ** 2));
  const heat = tempK > 28000 ? "Blue" : tempK > 9500 ? "Blue-white" : tempK > 7300 ? "White" : tempK > 6000 ? "Yellow-white" : tempK > 5200 ? "Yellow" : tempK > 3800 ? "Orange" : "Red";
  const size = radius > 120 ? "supergiant" : radius > 8 ? "giant" : radius < 0.05 ? "white dwarf" : "star";
  // Cells grow with heat and shrink with gravity; the mass is a rough guess from its light.
  const mass = radius > 8 && tempK < 5500 ? (lum < 1500 ? 1.3 : lum ** 0.25) : lum ** (1 / 3.5);
  const grain = Math.max(8, Math.min(1000, 700 * (mass / radius) * (5772 / tempK)));
  const boil = Math.max(0.12, Math.min(1, (8200 - tempK) / 1500)) * (grain < 100 ? 0.75 : 1);
  return { grain, boil, tempK, lum, radius, radiusLy: radius * SUN_RADIUS_LY, color: heatColor(tempK), kind: `${heat} ${size}` };
}
