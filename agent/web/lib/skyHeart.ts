/**
 * What waits at the middle of everything in the far sky, so any of it can be flown into: a black hole where one is
 * known or all but certain, the real star that lights a nebula, or an imagined star typical of the place (the cards say
 * which). Masses: published values. Nebula and cluster sizes: their usual catalogued widths.
 */
import type { Galaxy, GalaxyKind } from "./universe";
import { SUN_RADIUS_LY, heatColor, starBody, starDepth, type StarBody } from "./starBody";

export type Heart =
  | { kind: "star"; body: StarBody; name: string; imagined: boolean; pulsar?: boolean }
  | { kind: "hole"; suns: number; measured: boolean; name: string; radiusLy: number };

/** Schwarzschild radius: 2.953 km for every Sun of mass. */
export const holeRadiusLy = (suns: number) => (suns * 2.953) / 9.4607e12;

const HOLES: Record<string, number> = {
  M31: 1.4e8, M32: 2.5e6, M81: 7e7, M87: 6.5e9, M104: 1e9, M82: 3e7, M51: 1e6, M106: 3.9e7, M77: 1.5e7, M84: 8.5e8, M60: 4.5e9, "NGC 253": 5e6, "NGC 5128": 5.5e7, "NGC 1275": 8e8, "NGC 4889": 2.1e10, "NGC 3115": 9e8, "NGC 1316": 1.5e8,
};
/** Its black hole has been measured. */
export const weighed = (cat: string) => cat in HOLES;
/** Surveys found none in these. */
const NO_HOLE = new Set(["M33", "LMC", "NGC 292", "SMC"]);

/** A star of a given heat and size, for the ones whose light we don't measure ourselves. */
export function madeStar(tempK: number, radius: number, kind: string): StarBody {
  const lum = radius * radius * (tempK / 5772) ** 4;
  const like = starBody(4.74 - 2.5 * Math.log10(lum), 32.6156, 0.6);
  const grain = tempK < 5500 && radius > 8 ? Math.max(8, 700 * (1.3 / radius) * (5772 / tempK)) : tempK > 8000 ? 600 : like.grain;
  return { tempK, radius, lum, radiusLy: radius * SUN_RADIUS_LY, color: heatColor(tempK), kind, grain, boil: Math.max(0.12, Math.min(1, (8200 - tempK) / 1500)) * (grain < 100 ? 0.75 : 1) };
}

const TYPICAL: Record<GalaxyKind, StarBody[]> = {
  e: [madeStar(4300, 26, "Orange giant"), madeStar(3700, 70, "Red giant")],
  l: [madeStar(4500, 21, "Orange giant"), madeStar(5000, 0.8, "Orange star")],
  s: [madeStar(5900, 1.1, "Yellow star"), madeStar(9200, 1.9, "White star")],
  b: [madeStar(5600, 1, "Yellow star"), madeStar(4700, 14, "Orange giant")],
  i: [madeStar(19_000, 6, "Blue giant"), madeStar(12_000, 3, "Blue-white star")],
};
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

export function galaxyHeart(g: Pick<Galaxy, "cat" | "common" | "kind" | "size">): Heart {
  const known = HOLES[g.cat];
  if (known || (!NO_HOLE.has(g.cat) && (g.size > 60_000 || (g.kind === "e" && g.size > 40_000)))) {
    const suns = known ?? 1e7 * (g.size / 1e5) ** 2;
    return { kind: "hole", suns, measured: !!known, name: "black hole", radiusLy: holeRadiusLy(suns) };
  }
  const pick = TYPICAL[g.kind];
  return { kind: "star", body: pick[hash(g.cat) % pick.length]!, name: `a star in ${g.common || g.cat}`, imagined: true };
}

export const SGR_A: Heart = { kind: "hole", suns: 4.3e6, measured: true, name: "Sagittarius A*", radiusLy: holeRadiusLy(4.3e6) };

export type Place = {
  /** Half its width, light-years. */
  r: number;
  look: "gas" | "ring" | "crab" | "open" | "globe";
  /** Glow at the inside, the middle and the edge, 0 to 1. */
  tint?: [[number, number, number], [number, number, number], [number, number, number]];
  heart: Heart;
};
const star = (tempK: number, radius: number, kind: string, name: string): Heart => ({ kind: "star", body: madeStar(tempK, radius, kind), name, imagined: false });
const guess = (tempK: number, radius: number, kind: string): Heart => ({ kind: "star", body: madeStar(tempK, radius, kind), name: "a star in this cluster", imagined: true });
const ROSE: Place["tint"] = [[0.5, 0.8, 0.82], [0.98, 0.42, 0.5], [0.62, 0.14, 0.2]];
const PLANETARY: Place["tint"] = [[0.25, 0.72, 0.86], [0.55, 0.95, 0.72], [0.98, 0.36, 0.24]];
const RED = guess(4200, 30, "Orange giant");
const BLUE = guess(11_500, 3.2, "Blue-white star");

export const PLACES: Record<string, Place> = {
  m42: { r: 12, look: "gas", tint: ROSE, heart: star(39_000, 10.6, "Blue giant", "Theta-1 Orionis C") },
  m8: { r: 55, look: "gas", tint: ROSE, heart: star(39_000, 11, "Blue star", "9 Sagittarii") },
  m20: { r: 21, look: "gas", tint: [[0.5, 0.68, 1], [0.98, 0.42, 0.55], [0.5, 0.16, 0.3]], heart: star(37_000, 8, "Blue star", "HD 164492A") },
  m17: { r: 11, look: "gas", tint: ROSE, heart: star(44_000, 11, "Blue star", "the star that lights the Swan") },
  m16: { r: 35, look: "gas", tint: [[0.36, 0.78, 0.74], [0.9, 0.62, 0.36], [0.6, 0.2, 0.16]], heart: star(43_000, 12, "Blue star", "HD 168076") },
  ngc7000: { r: 50, look: "gas", tint: ROSE, heart: star(40_000, 12, "Blue star, behind the dust", "the Bajamar Star") },
  m57: { r: 0.65, look: "ring", tint: PLANETARY, heart: star(125_000, 0.04, "White dwarf", "the Ring's dying star") },
  m27: { r: 1.2, look: "ring", tint: PLANETARY, heart: star(108_000, 0.055, "White dwarf", "the Dumbbell's dying star") },
  m97: { r: 0.9, look: "ring", tint: [[0.3, 0.72, 0.82], [0.42, 0.82, 0.78], [0.8, 0.42, 0.4]], heart: star(123_000, 0.04, "White dwarf", "the Owl's dying star") },
  ngc7293: { r: 1.4, look: "ring", tint: PLANETARY, heart: star(120_000, 0.025, "White dwarf", "the Helix's dying star") },
  m1: { r: 5.5, look: "crab", tint: [[0.5, 0.66, 1], [0.98, 0.68, 0.36], [0.9, 0.3, 0.22]], heart: { kind: "star", body: madeStar(1_600_000, 1.44e-5, "Neutron star, spinning 30 times a second"), name: "the Crab Pulsar", imagined: false, pulsar: true } },
  m45: { r: 8, look: "open", heart: star(12_300, 9.3, "Blue-white giant", "Alcyone") },
  m7: { r: 12, look: "open", heart: BLUE }, m44: { r: 8, look: "open", heart: guess(7900, 1.8, "White star") }, m6: { r: 6, look: "open", heart: BLUE },
  m11: { r: 10, look: "open", heart: BLUE }, m35: { r: 11, look: "open", heart: BLUE }, m41: { r: 12, look: "open", heart: BLUE },
  m46: { r: 15, look: "open", heart: BLUE }, m47: { r: 7, look: "open", heart: BLUE }, "double-cluster": { r: 30, look: "open", heart: guess(3600, 480, "Red supergiant") },
  m13: { r: 75, look: "globe", heart: RED }, m22: { r: 50, look: "globe", heart: RED }, "omega-cen": { r: 86, look: "globe", heart: RED }, m4: { r: 35, look: "globe", heart: RED },
  m5: { r: 80, look: "globe", heart: RED }, m15: { r: 88, look: "globe", heart: RED }, m92: { r: 55, look: "globe", heart: RED },
};

/** The view that shows a heart well, how far past that you can go, and where the empty stretch above it begins. */
export function heartView(h: Heart): { close: number; deep: number } {
  return h.kind === "hole" ? { close: h.radiusLy * 15, deep: 1.25 } : { close: h.body.radiusLy * 2.4, deep: starDepth(h.body) };
}

export const sunsLabel = (n: number) => (n >= 1e9 ? `${(n / 1e9).toLocaleString("en-US", { maximumFractionDigits: 1 })} billion Suns` : `${(n / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })} million Suns`);

/**
 * Stars around a middle, spread so that every closer look finds as many again, down to about how far apart stars
 * really are. x, y, z in light-years, then size (0 to 1) and warmth (0 to 1).
 */
export function starSwarm(count: number, reach: number, seed: number, o: { flat?: number; core?: number; floor?: number } = {}): Float32Array {
  let s = seed >>> 0 || 1;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = new Float32Array(count * 5);
  const floor = o.floor ?? 9;
  const lo = Math.log(Math.min(1.5, reach / 50));
  const hi = Math.log(reach);
  let n = 0;
  for (let tries = 0; n < count && tries < count * 6; tries++) {
    // clusters: a round crowd of a set size; galaxies: the same richness at every depth
    const r = o.core ? o.core / Math.sqrt(Math.max(1e-6, rand() ** (-2 / 3) - 1)) : Math.exp(lo + (hi - lo) * rand());
    if (r > reach || (!o.core && r < floor && rand() > (r / floor) ** 3)) continue;
    const z = rand() * 2 - 1;
    const t = rand() * Math.PI * 2;
    const q = Math.sqrt(1 - z * z);
    const squash = o.flat ? Math.max(0.05, 1 / (1 + (r / o.flat) ** 1.2)) : 1;
    out.set([r * q * Math.cos(t), r * q * Math.sin(t), r * z * squash, rand() ** 5, rand()], n * 5);
    n++;
  }
  return out.subarray(0, n * 5);
}
