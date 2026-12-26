/**
 * Past Laniakea: the cosmic web, whose threads galaxies travel along ("the galaxy highways"), and the edge of what
 * can be seen. The superclusters are measured. The threads between them join nearest neighbours and are drawn for the
 * eye: real ones are mapped only in part. Past about a billion light-years the web is a likeness, not a map.
 *
 * Superclusters: Atlas of the Universe table (R. Powell), Abell cluster groups, epoch 2000, distances with H0 = 70.
 */
import type { Vec3 } from "./skyOrrery";
import { LANIAKEA, equatorialToGalactic } from "./universe";

/** Name (empty if it has none), constellation, right ascension (hours), declination, distance (million light-years). */
const ROWS: Array<[string, string, number, number, number]> = [
  ["Centaurus", "Centaurus", 13.0, -32, 194],
  ["Perseus-Pisces", "Andromeda", 2.5, 40, 222],
  ["Pavo-Indus", "Microscopium", 20.6, -37, 235],
  ["Coma", "Coma Berenices", 12.4, 24, 290],
  ["", "Phoenix", 0.9, -48, 372],
  ["Hercules", "Corona Borealis", 16.4, 37, 413],
  ["Leo", "Leo", 11.1, 23, 440],
  ["Shapley", "Centaurus", 13.9, -32, 507],
  ["Hercules", "Serpens", 15.8, 16, 507],
  ["", "Lepus", 6.0, -27, 521],
  ["", "Pegasus", 23.5, 15, 548],
  ["", "Cetus", 1.1, 0, 588],
  ["", "Pisces", 1.4, 15, 601],
  ["Shapley", "Hydra", 13.4, -30, 654],
  ["", "Sculptor", 23.7, -36, 668],
  ["", "Sextans", 10.3, -5, 681],
  ["", "Carina", 6.3, -53, 694],
  ["", "Leo", 11.5, -4, 708],
  ["", "Serpens", 15.2, 6, 708],
  ["", "Aquarius", 21.9, -7, 747],
  ["", "Cetus", 2.3, -8, 774],
  ["Ursa Major", "Ursa Major", 11.8, 56, 787],
  ["", "Draco", 17.6, 78, 787],
  ["", "Telescopium", 20.2, -56, 787],
  ["", "Capricornus", 21.8, -18, 787],
  ["Pisces-Cetus", "Cetus", 0.6, -21, 813],
  ["", "Draco", 16.2, 52, 813],
  ["Bootes", "Bootes", 13.9, 24, 826],
  ["", "Phoenix", 1.1, -49, 852],
  ["Pisces-Cetus", "Pisces", 1.5, 17, 852],
  ["", "Fornax", 3.2, -24, 879],
  ["", "Cetus", 0.9, 0, 892],
  ["Horologium", "Horologium", 3.5, -48, 905],
  ["", "Eridanus", 4.7, -21, 905],
  ["", "Pegasus", 23.6, 20, 918],
  ["", "Tucana", 1.0, -66, 931],
  ["", "Leo", 11.2, 4, 970],
  ["Corona Borealis", "Corona Borealis", 15.4, 30, 970],
  ["", "Aquarius", 22.7, -17, 970],
  ["", "Sextans", 10.6, 4, 983],
  ["", "Ursa Major", 11.2, 41, 996],
  ["", "Ursa Major", 12.0, 32, 996],
  ["", "Bootes", 14.0, 27, 996],
  ["", "Indus", 21.9, -55, 1008],
];

export type WebNode = { name: string; named: boolean; within: string; p: Vec3; dist: number };

export const SUPERCLUSTERS: WebNode[] = ROWS.map(([name, within, ra, dec, mly]) => {
  const u = equatorialToGalactic(ra, dec);
  const d = mly * 1e6;
  return { name: name ? `${name} Supercluster` : `Supercluster in ${within}`, named: !!name, within, p: { x: u.x * d, y: u.y * d, z: u.z * d }, dist: d };
});

const gap = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export type Highway = { a: Vec3; b: Vec3; bend: Vec3; length: number };

/** Every point reachable from every other by the shortest total road, plus each point's own nearest few within `reach`. */
export function highways(points: Vec3[], reach: number, near = 2): Highway[] {
  const seen = new Set<number>();
  const n = points.length;
  const add = (i: number, j: number) => seen.add(Math.min(i, j) * n + Math.max(i, j));
  const from = new Array<number>(n).fill(0);
  const best = points.map(p => gap(p, points[0]!));
  const joined = new Array<boolean>(n).fill(false);
  joined[0] = true;
  for (let step = 1; step < n; step++) {
    let next = -1;
    for (let i = 0; i < n; i++) if (!joined[i] && (next < 0 || best[i]! < best[next]!)) next = i;
    joined[next] = true;
    add(next, from[next]!);
    for (let i = 0; i < n; i++) {
      const d = gap(points[i]!, points[next]!);
      if (!joined[i] && d < best[i]!) {
        best[i] = d;
        from[i] = next;
      }
    }
  }
  points.forEach((p, i) => {
    points
      .map((q, j) => ({ j, d: gap(p, q) }))
      .filter(e => e.j !== i && e.d < reach)
      .sort((x, y) => x.d - y.d)
      .slice(0, near)
      .forEach(e => add(i, e.j));
  });
  return [...seen].map(key => {
    const a = points[Math.floor(key / n)]!;
    const b = points[key % n]!;
    const length = gap(a, b);
    // a slight curve, always the same for the same road
    const s = Math.sin(key * 12.9898) * length * 0.12;
    const c = Math.cos(key * 78.233) * length * 0.12;
    return { a, b, length, bend: { x: (a.x + b.x) / 2 + s, y: (a.y + b.y) / 2 + c, z: (a.z + b.z) / 2 + (s - c) / 2 } };
  });
}

/** `t` from 0 to 1 along a road. */
export function along(h: Highway, t: number): Vec3 {
  const u = 1 - t;
  const f = (k: "x" | "y" | "z") => u * u * h.a[k] + 2 * u * t * h.bend[k] + t * t * h.b[k];
  return { x: f("x"), y: f("y"), z: f("z") };
}

/** Laniakea takes its place in the web beside the others. */
let near: Highway[] | null = null;
export const nearWeb = () => (near ??= highways([LANIAKEA.centre, ...SUPERCLUSTERS.map(s => s.p)], 320e6));

/** How far away the farthest matter we can see is now, in light-years (Planck 2018 cosmology), and when its light left. */
export const OBSERVABLE_LY = 46.5e9;
export const UNIVERSE_AGE_YEARS = 13.8e9;

/** A likeness of the web out to the edge, for beyond where the map ends. */
let deep: Highway[] | null = null;
export function deepWeb(): Highway[] {
  if (deep) return deep;
  let s = 11;
  const rand = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const pts: Vec3[] = [];
  while (pts.length < 520) {
    const p = { x: rand() * 2 - 1, y: rand() * 2 - 1, z: rand() * 2 - 1 };
    const r = Math.hypot(p.x, p.y, p.z);
    if (r < 0.98 && r > 0.03) pts.push({ x: p.x * OBSERVABLE_LY, y: p.y * OBSERVABLE_LY, z: p.z * OBSERVABLE_LY });
  }
  return (deep = highways(pts, 9e9));
}
