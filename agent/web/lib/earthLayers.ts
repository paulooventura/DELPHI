/**
 * The deeper Earth map (Paulo, Dec 24 2026): colors for heights and depths, a sea you can drain, ocean currents traced
 * from NOAA's grid, and river levels from USGS gauges. Pure helpers, shared with the server route and tests.
 */
type Expr = unknown[];

/** Ocean floor from trench to shelf, then land from shore to summit (meters). */
const FLOOR: Array<[number, string]> = [
  [-11000, "#120a2e"], [-8000, "#1c1450"], [-6000, "#23307a"], [-4500, "#2a5296"], [-3000, "#3f7f9f"], [-1500, "#6fa79a"], [-400, "#b6b98a"], [-120, "#d9c896"], [-1, "#e6d9ae"],
];
const LAND: Array<[number, string]> = [
  [0, "#2f6f4c"], [150, "#4f8a55"], [500, "#8fa35e"], [1000, "#b99a5f"], [2000, "#9c7350"], [3000, "#8d6a5f"], [4500, "#b9b2b8"], [6000, "#f2f4fa"], [8900, "#ffffff"],
];

/** The deepest the drain goes: just past the Challenger Deep, about 10,900 m. */
export const DRAIN_MAX_M = 11_000;

/**
 * A MapLibre color-relief ramp. `sea` is the water surface in meters (0 today, negative as it drains). Below it is
 * water, darker with depth; between it and today's shore the bare sea floor shows; `land` paints heights as well.
 */
export function earthRamp(sea: number, land: boolean): Expr {
  const s = Math.max(-DRAIN_MAX_M, Math.min(300, Math.round(sea)));
  const stops: Array<[number, string]> = [];
  const push = (e: number, c: string) => {
    if (!stops.length || e > stops[stops.length - 1]![0]) stops.push([e, c]);
  };
  if (s > -DRAIN_MAX_M) {
    push(-12000, "rgba(4,16,52,0.94)");
    if (s - 1500 > -12000) push(s - 1500, "rgba(10,44,104,0.9)");
    push(s - 0.5, "rgba(38,116,178,0.8)");
  }
  if (s < -1) for (const [e, c] of FLOOR) if (e > s) push(e, c);
  if (s < 0 || land) for (const [e, c] of LAND) push(e, land ? c : e === 0 ? "rgba(0,0,0,0)" : "rgba(0,0,0,0)");
  else {
    push(Math.max(0, s) + 0.5, "rgba(0,0,0,0)");
    push(9000, "rgba(0,0,0,0)");
  }
  return ["interpolate", ["linear"], ["elevation"], ...stops.flat()];
}

/** How many times taller the ground is drawn: your setting, helped along from far away, where real mountains vanish. */
export function reliefHeight(stretch: number, zoom: number): number {
  return Math.round(stretch * Math.max(1, Math.min(28, Math.pow(1.55, 8.5 - zoom))) * 10) / 10;
}

export function drainLabel(sea: number): string {
  const m = Math.round(-sea);
  if (m <= 0) return "Sea level as today";
  const what = m >= 10_900 ? "every ocean is dry; the last to empty is the Mariana Trench" : m >= 6000 ? "only the deep trenches still hold water" : m >= 3500 ? "the great ocean plains are drying" : m >= 2000 ? "the mid-ocean ridges stand as mountains" : m >= 130 ? "the continental shelves are land" : "near the last ice age's shoreline";
  return `Water down ${m.toLocaleString("en-US")} m (${Math.round(m * 3.28084).toLocaleString("en-US")} ft) · ${what}`;
}

/* ── ocean currents ── */

/** `v` holds [u, v] pairs in cm/s, row by row from the south-west; 9999 is land or no reading. */
export type CurrentGrid = { source: string; at: string; lat0: number; lon0: number; step: number; rows: number; cols: number; v: number[] };
const NONE = 9999;

/** ERDDAP JSON (time, latitude, longitude, u, v) → a regular grid, whichever way the source orders latitude. */
export function compactCurrents(j: unknown, source: string): CurrentGrid {
  const t = (j as { table?: { columnNames?: string[]; rows?: unknown[][] } })?.table;
  const names = t?.columnNames ?? [];
  const [ti, la, lo, ui, vi] = ["time", "latitude", "longitude", "u_current", "v_current"].map(n => names.indexOf(n)) as [number, number, number, number, number];
  if (!t?.rows?.length || Math.min(ti, la, lo, ui, vi) < 0) throw new Error("currents: unexpected shape");
  const lats = [...new Set(t.rows.map(r => Number(r[la])))].sort((a, b) => a - b);
  const lons = [...new Set(t.rows.map(r => Number(r[lo])))].sort((a, b) => a - b);
  if (lats.length < 3 || lons.length < 3) throw new Error("currents: too small");
  const step = (lons[lons.length - 1]! - lons[0]!) / (lons.length - 1);
  const v = new Array<number>(lats.length * lons.length * 2).fill(NONE);
  const row = new Map(lats.map((x, i) => [x, i]));
  const col = new Map(lons.map((x, i) => [x, i]));
  for (const r of t.rows) {
    const u = r[ui];
    const w = r[vi];
    if (typeof u !== "number" || typeof w !== "number" || Math.abs(u) > 5 || Math.abs(w) > 5) continue;
    const k = (row.get(Number(r[la]))! * lons.length + col.get(Number(r[lo]))!) * 2;
    v[k] = Math.round(u * 100);
    v[k + 1] = Math.round(w * 100);
  }
  return { source, at: String(t.rows[0]![ti]), lat0: lats[0]!, lon0: lons[0]!, step, rows: lats.length, cols: lons.length, v };
}

export function currentAt(g: CurrentGrid, lat: number, lon: number): [number, number] | null {
  const r = Math.round((lat - g.lat0) / g.step);
  const c = (((Math.round((lon - g.lon0) / g.step) % g.cols) + g.cols) % g.cols) | 0;
  if (r < 0 || r >= g.rows) return null;
  const k = (r * g.cols + c) * 2;
  return g.v[k] === NONE ? null : [g.v[k]!, g.v[k + 1]!];
}

/** Lines that follow the water: start on a loose grid, step along the current, stop at land or where it is still. */
export function traceCurrents(g: CurrentGrid, every = 5, steps = 14): GeoJSON.Feature[] {
  const out: GeoJSON.Feature[] = [];
  let n = 0;
  for (let lat = -62; lat <= 62; lat += every)
    for (let lon = -180; lon < 180; lon += every) {
      n++;
      let y = lat + (((n * 37) % 10) / 10 - 0.5) * every;
      let x = lon + (((n * 53) % 10) / 10 - 0.5) * every;
      const pts: Array<[number, number]> = [[x, y]];
      let fast = 0;
      for (let i = 0; i < steps; i++) {
        const c = currentAt(g, y, x);
        if (!c) break;
        const s = Math.hypot(c[0], c[1]);
        if (s < 5) break;
        fast = Math.max(fast, s);
        const d = 0.55 + Math.min(1, s / 70) * 0.55;
        y += (c[1] / s) * d;
        x += ((c[0] / s) * d) / Math.max(0.25, Math.cos((y * Math.PI) / 180));
        if (Math.abs(y) > 66) break;
        pts.push([x, y]);
      }
      if (pts.length > 3) out.push({ type: "Feature", geometry: { type: "LineString", coordinates: pts }, properties: { s: Math.round(fast) } });
    }
  return out;
}

/* ── river and lake gauges ── */

/** [lon, lat, name, feet, time ISO, site number, change over the last hours in feet] */
export type Gauge = [number, number, string, number, string, string, number | null];

export function compactGauges(j: unknown): Gauge[] {
  const list = (j as { value?: { timeSeries?: Array<Record<string, unknown>> } })?.value?.timeSeries;
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: Gauge[] = [];
  for (const s of list) {
    const info = s.sourceInfo as { siteName?: string; siteCode?: Array<{ value?: string }>; geoLocation?: { geogLocation?: { latitude?: number; longitude?: number } } } | undefined;
    const vals = (s.values as Array<{ value?: Array<{ value?: string; dateTime?: string }> }> | undefined)?.[0]?.value ?? [];
    const last = vals[vals.length - 1];
    const ft = Number(last?.value);
    const id = info?.siteCode?.[0]?.value ?? "";
    const g = info?.geoLocation?.geogLocation;
    if (!id || seen.has(id) || !last?.value || !Number.isFinite(ft) || ft < -1000 || g?.latitude == null || g.longitude == null) continue;
    seen.add(id);
    const first = Number(vals[0]?.value);
    out.push([g.longitude, g.latitude, titleCase(info?.siteName ?? id), ft, last.dateTime ?? "", id, vals.length > 1 && first > -1000 ? Math.round((ft - first) * 100) / 100 : null]);
  }
  return out;
}
const titleCase = (s: string) =>
  s.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/\b(Nr|Ab|Bl|At|Near|Above|Below|Of|The)\b/g, w => ({ Nr: "near", Ab: "above", Bl: "below" })[w] ?? w.toLowerCase()).replace(/, ([A-Z][a-z])$/, (_, st: string) => `, ${st.toUpperCase()}`);

/** Views share questions: the box is widened to half-degree edges. Null when it is too wide to ask politely. */
export function gaugeBox(w: number, s: number, e: number, n: number): string | null {
  const f = (v: number, up: boolean) => (up ? Math.ceil(v * 2) : Math.floor(v * 2)) / 2;
  const b = [f(w, false), f(s, false), f(e, true), f(n, true)] as const;
  const area = (b[2] - b[0]) * (b[3] - b[1]);
  return b.every(Number.isFinite) && b[2] > b[0] && b[3] > b[1] && area <= 12 ? b.join(",") : null;
}
