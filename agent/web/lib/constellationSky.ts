/**
 * All 88 constellations for the Aether and the Orrery: lines, names and figures (Paulo, Dec 24 2026).
 * Lines and drawings come from Stellarium's western sky culture (art by Johan Meuris, Free Art License 1.3),
 * recolored as crystal; built into public/sky/. See /credits.
 */
export type SkyFigure = {
  id: string;
  name: string;
  en: string;
  /** Runs of [RA hours, Dec degrees]. */
  lines: Array<Array<[number, number]>>;
  at: [number, number];
  /** Drawing: file, its size, and three points of it pinned to three stars [px, py, RA h, Dec °]. */
  art?: { f: string; s: [number, number]; a: Array<[number, number, number, number]> };
};

let pending: Promise<SkyFigure[]> | null = null;
export function loadSkyFigures(): Promise<SkyFigure[]> {
  pending ??= fetch("/sky/constellations.json")
    .then(r => (r.ok ? (r.json() as Promise<{ figures: SkyFigure[] }>) : Promise.reject(new Error(String(r.status)))))
    .then(j => j.figures);
  pending.catch(() => (pending = null));
  return pending;
}

const images = new Map<string, HTMLImageElement>();
/** The drawing, once it has loaded (asked for only when its part of the sky is in view). */
export function figureArt(file: string): HTMLImageElement | null {
  let img = images.get(file);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.src = `/sky/figures/${file}`;
    images.set(file, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export type Pt = { x: number; y: number };
/** The canvas transform that puts three points of a picture onto three points of the screen; null if they line up. */
export function pinTransform(src: [Pt, Pt, Pt], dst: [Pt, Pt, Pt]): [number, number, number, number, number, number] | null {
  const [p, q, r] = src;
  const det = (q.x - p.x) * (r.y - p.y) - (r.x - p.x) * (q.y - p.y);
  if (Math.abs(det) < 1e-6) return null;
  const solve = (u0: number, u1: number, u2: number) => {
    const a = ((u1 - u0) * (r.y - p.y) - (u2 - u0) * (q.y - p.y)) / det;
    const c = ((u2 - u0) * (q.x - p.x) - (u1 - u0) * (r.x - p.x)) / det;
    return [a, c, u0 - a * p.x - c * p.y] as const;
  };
  const [a, c, e] = solve(dst[0].x, dst[1].x, dst[2].x);
  const [b, d, f] = solve(dst[0].y, dst[1].y, dst[2].y);
  return [a, b, c, d, e, f];
}
