/**
 * From the Milky Way out to Laniakea (Paulo, Dec 24 2026: "go as far as we can… as much as we can do with science and
 * math"). One scene in light-years, centred on the Milky Way's black hole, axes along the galactic plane (+x runs from
 * the Sun toward the centre). Real galaxies come from public/orrery/galaxies.json (OpenNGC; see its "source").
 */
import type { Vec3 } from "./skyOrrery";
import { GALAXY, andromedaDistanceLy, sunGalacticAngle, sunGalacticPosition } from "./skyOrrery";

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;

/* ── the Milky Way: every star on its own orbit ── */

/** Inside this radius the bulge turns nearly as one; outside, stars all move at about the same speed. */
const TURN_LY = 6_000;
/** Angle (radians) an orbit at `r` light-years has swept after `years`, clockwise like the Sun's. */
export function orbitSweep(r: number, years: number): number {
  return ((-TAU * years) / GALAXY.galacticYearYears) * (GALAXY.sunRadiusLy / Math.max(TURN_LY, r));
}
/** The spiral arms are a slower wave the stars pass through, so they never wind up tight. About 80% of the Sun's pace. */
const ARM_PACE = 0.8;
const ARM_PITCH = Math.tan(12 * D2R);

export type DiscStar = { r: number; th: number; z: number; a: number; bulge: boolean; warm: number };

export function discStars(count: number, seed = 7, radius: number = GALAXY.discRadiusLy): DiscStar[] {
  let s = seed >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
  const out: DiscStar[] = [];
  for (let i = 0; i < count; i++) {
    const bulge = i % 6 === 0;
    const r = bulge ? Math.abs(gauss()) * radius * 0.13 : radius * (0.06 + 0.94 * Math.pow(rand(), 0.72));
    out.push({ r, th: rand() * TAU, z: gauss() * radius * (bulge ? 0.03 : 0.007 * (1.2 - r / radius)), a: 0.35 + rand() * 0.65, bulge, warm: rand() });
  }
  return out;
}

/** How bright a disc star is where the arms are now: 1 on an arm, faint between them. The arms trail: the disc turns clockwise, so their outer ends lag counter-clockwise. */
export function armGlow(r: number, th: number, years: number, radius: number = GALAXY.discRadiusLy, arms = 4): number {
  const turn = (-TAU * years * ARM_PACE) / GALAXY.galacticYearYears;
  const phase = arms * (th - turn - Math.log(r / (radius * 0.06)) / ARM_PITCH);
  const off = Math.abs(((((phase + Math.PI) % TAU) + TAU) % TAU) - Math.PI) / Math.PI;
  return 0.16 + 0.84 * Math.exp(-(off * off) / 0.09);
}

export function discStarAt(s: DiscStar, years: number): Vec3 {
  const t = s.th + orbitSweep(s.r, years);
  return { x: s.r * Math.cos(t), y: s.r * Math.sin(t), z: s.z };
}

/* ── directions ── */

/** Unit vector for galactic longitude and latitude (degrees). */
export function galacticDir(l: number, b: number): Vec3 {
  return { x: Math.cos(b * D2R) * Math.cos(l * D2R), y: Math.cos(b * D2R) * Math.sin(l * D2R), z: Math.sin(b * D2R) };
}
/** Unit vector for right ascension (hours) and declination (degrees), J2000, in the galactic frame. */
export function equatorialToGalactic(raH: number, dec: number): Vec3 {
  const a = raH * 15 * D2R;
  const d = dec * D2R;
  const x = Math.cos(d) * Math.cos(a);
  const y = Math.cos(d) * Math.sin(a);
  const z = Math.sin(d);
  return {
    x: -0.0548755604 * x - 0.8734370902 * y - 0.4838350155 * z,
    y: 0.4941094279 * x - 0.44482963 * y + 0.7469822445 * z,
    z: -0.867666149 * x - 0.1980763734 * y + 0.4559837762 * z,
  };
}
/** Something inside the Milky Way, `ly` from the Sun today, carried round the galaxy with everything near it. */
export function insideGalaxy(dir: Vec3, ly: number, years: number): Vec3 {
  const p = { x: -GALAXY.sunRadiusLy + dir.x * ly, y: dir.y * ly, z: dir.z * ly };
  const r = Math.hypot(p.x, p.y);
  // Near the Sun, move with the Sun, so its neighbours stay its neighbours.
  const turn = ly < 3000 ? sunGalacticAngle(years) - Math.PI : orbitSweep(r, years);
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z };
}

/* ── the expanding universe ── */

const OM = 0.3;
const OL = 0.7;
/** H0 = 70 km/s/Mpc as a rate per year. */
const H0_PER_YEAR = 70 / 3.0857e19 * 3.15576e7;
const AGE = (2 / (3 * H0_PER_YEAR * Math.sqrt(OL))) * Math.asinh(Math.sqrt(OL / OM));
/** How much larger the space between unbound galaxies is after `years` (1 today; flat ΛCDM, 30% matter). */
export function spaceScale(years: number): number {
  const s = (t: number) => Math.pow(Math.sinh(1.5 * Math.sqrt(OL) * H0_PER_YEAR * t), 2 / 3);
  return s(AGE + years) / s(AGE);
}

/* ── the catalog ── */

export type GalaxyKind = "s" | "b" | "l" | "e" | "i";
export type Galaxy = {
  /** "M31", "NGC 5128". */
  cat: string;
  common: string;
  /** From the Sun today, light-years. */
  p: Vec3;
  /** Diameter, light-years. */
  size: number;
  kind: GalaxyKind;
  dist: number;
  /** Unit vectors along the disc: its long axis, and the axis across it. */
  e1: Vec3;
  e2: Vec3;
  /** 1 Local Group, 2 inside Laniakea, 0 beyond. */
  home: 0 | 1 | 2;
  withAndromeda: boolean;
};
export type ClusterMark = { name: string; p: Vec3; dist: number };
type Row = [string, string, number, number, number, number, GalaxyKind, number, number, number];
export type GalaxiesJson = { rows: Row[]; clusters: Array<[string, number, number, number, number]> };

/**
 * Laniakea after Tully et al. 2014: about 160 megaparsecs (520 million light-years) across if taken as round, its flows
 * meeting near the Norma and Centaurus clusters. Drawn as that sphere; the true edge is uneven.
 */
export const LANIAKEA = { radius: 260e6, centre: scale(galacticDir(311, 9), 205e6), attractor: scale(galacticDir(322, -2), 215e6) };

function scale(v: Vec3, k: number): Vec3 {
  return { x: v.x * k, y: v.y * k, z: v.z * k };
}
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const unit = (v: Vec3) => scale(v, 1 / (Math.hypot(v.x, v.y, v.z) || 1));
const NORTH = galacticDir(122.932, 27.128);

/** The disc's own axes, from how flat it looks and which way it leans on our sky. */
export function discAxes(u: Vec3, flat: number, paDeg: number): { e1: Vec3; e2: Vec3 } {
  const east = unit(cross(NORTH, u));
  const north = cross(u, east);
  const c = Math.cos(paDeg * D2R);
  const s = Math.sin(paDeg * D2R);
  const e1 = unit({ x: north.x * c + east.x * s, y: north.y * c + east.y * s, z: north.z * c + east.z * s });
  const across = cross(u, e1);
  const ci = Math.max(0.06, Math.min(1, flat));
  const si = Math.sqrt(1 - ci * ci);
  // the short side leans away along the line of sight
  return { e1, e2: unit({ x: across.x * ci + u.x * si, y: across.y * ci + u.y * si, z: across.z * ci + u.z * si }) };
}

const M31_KIN = /^(M31|M32|M110|M33|NGC 147|NGC 185|NGC 205|NGC 221|NGC 224|NGC 598|IC 10|Andromeda .*)$/;

export function readGalaxies(j: GalaxiesJson): { list: Galaxy[]; clusters: ClusterMark[] } {
  const list = j.rows.map(([cat, common, x, y, z, kly, kind, flat, pa, mly]) => {
    const p = { x: x * 1e6, y: y * 1e6, z: z * 1e6 };
    const { e1, e2 } = discAxes(unit(p), flat, pa);
    const c = LANIAKEA.centre;
    const inside = Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) < LANIAKEA.radius;
    return { cat, common, p, size: kly * 1000, kind, dist: mly * 1e6, e1, e2, home: mly < 4.6 ? 1 : inside ? 2 : 0, withAndromeda: M31_KIN.test(cat) } as Galaxy;
  });
  return { list, clusters: j.clusters.map(([name, x, y, z, d]) => ({ name, p: { x: x * 1e6, y: y * 1e6, z: z * 1e6 }, dist: d * 1e6 })) };
}

/** From the Milky Way's centre, `years` from now: the Local Group is held by gravity, everything farther drifts apart. */
export function galaxyAt(g: Galaxy, years: number, k = spaceScale(years)): Vec3 {
  if (g.withAndromeda && years) {
    const shift = andromedaDistanceLy(years) / GALAXY.andromedaLy;
    return fromSunToday(scale(g.p, Math.max(0.03, shift)));
  }
  return fromSunToday(g.home === 1 ? g.p : scale(g.p, k));
}
export function fromSunToday(p: Vec3): Vec3 {
  const s = sunGalacticPosition(0);
  return { x: s.x + p.x, y: s.y + p.y, z: s.z + p.z };
}

/** Years for a galaxy of this size to turn once halfway out, at a typical 220 km/s. */
export const turnYears = (size: number) => (TAU * size * 0.25) / (220 / 299_792.458);

export const GALAXY_KIND: Record<GalaxyKind, string> = { s: "Spiral galaxy", b: "Barred spiral galaxy", l: "Lenticular galaxy", e: "Elliptical galaxy", i: "Irregular galaxy" };

/** Distances (light-years) for the nebulae and clusters of lib/deepSkyCatalog that lie inside the Milky Way. */
export const INNER_SKY_LY: Record<string, number> = {
  m42: 1344, m45: 444, m7: 980, m44: 610, m13: 22_200, m57: 2570, m8: 4100, m20: 4100, m17: 5500, m16: 5700, m27: 1360, m22: 10_600,
  "omega-cen": 17_000, m1: 6500, m4: 6000, m5: 24_500, m6: 1600, m11: 6100, m15: 33_600, m35: 2800, m41: 2300, m46: 5000, m47: 1600,
  m92: 26_700, ngc7000: 2600, "double-cluster": 7500, m97: 2000, ngc7293: 650,
};

export const lyLabel = (ly: number): string =>
  ly >= 1e9 ? `${(ly / 1e9).toFixed(2)} billion ly` : ly >= 1e6 ? `${(ly / 1e6).toLocaleString("en-US", { maximumFractionDigits: ly < 1e7 ? 2 : 0 })} million ly` : `${Math.round(ly).toLocaleString("en-US")} ly`;
