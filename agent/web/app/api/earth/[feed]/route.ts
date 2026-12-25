import { NextResponse } from "next/server";
import { compactCurrents, compactGauges, gaugeBox, type CurrentGrid, type Gauge } from "../../../../lib/earthLayers";
import { createTtlCache } from "../../../../lib/aircraft";
import { enturQuery, inBox, modeOf, readEntur, readFintraffic, readGtfsVehicles, sourcesIn, type Box, type Ride, type TransitSource } from "../../../../lib/transit";
import { compactAurora, compactQuakes, type EarthFeed } from "../../../../lib/earthFeeds";

/**
 * Public live layers for the world map (T473), cached here so phones only talk to Pneuma's server:
 *   quakes: USGS earthquakes, magnitude 2.5+ in the past day (public domain, earthquake.usgs.gov)
 *   aurora: NOAA SWPC OVATION aurora forecast, the next ~30-90 minutes (public domain, swpc.noaa.gov)
 *   currents: NOAA CoastWatch surface currents from satellite altimetry, about every 2 degrees, kept 12 hours
 *   transit: buses, trams and trains in view, `?box=`, from the operators in lib/transit.ts, kept 15 seconds
 *   water: USGS river and lake gauges in view, `?box=west,south,east,north` (public domain), kept 15 minutes
 */
const FEEDS: Record<string, { url: string; ttlMs: number; compact: (j: unknown) => EarthFeed }> = {
  quakes: {
    url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson",
    ttlMs: 5 * 60_000,
    compact: compactQuakes,
  },
  aurora: {
    url: "https://services.swpc.noaa.gov/json/ovation_aurora_latest.json",
    ttlMs: 10 * 60_000,
    compact: compactAurora,
  },
};

const UA = "PneumaMundi-map/1.0 (+https://pauloventura.org)";
const cache = new Map<string, { at: number; body: EarthFeed }>();

const currents = createTtlCache<CurrentGrid>(12 * 3_600_000, 30 * 86_400_000);
const gauges = createTtlCache<Gauge[]>(15 * 60_000, 6 * 3_600_000);
const rides = createTtlCache<Ride[]>(15_000, 120_000);

async function loadRides(s: TransitSource): Promise<Ride[]> {
  const res = await fetch(s.url, {
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
    ...(s.kind === "entur"
      ? { method: "POST", headers: { "user-agent": UA, "content-type": "application/json", "ET-Client-Name": "pneumamundi-map" }, body: enturQuery(s.box) }
      : { headers: { "user-agent": UA, ...(s.kind === "fintraffic" ? { "Digitraffic-User": "PneumaMundi" } : {}) } }),
  });
  if (!res.ok) throw new Error(`${s.id} ${res.status}`);
  if (s.kind === "gtfs") return readGtfsVehicles(new Uint8Array(await res.arrayBuffer())).map(r => [r[0], r[1], r[2], r[3], r[4], r[5], modeOf(s.id, r[3])]);
  return s.kind === "entur" ? readEntur(await res.json()) : readFintraffic(await res.json());
}
/** [time][latitude][longitude] by position, so it works whichever way the source orders latitude. */
const CURRENT_SOURCES = [
  { name: "NOAA CoastWatch / AOML", url: "https://coastwatch.pfeg.noaa.gov/erddap/griddap/miamicurrents.json", at: "[last][0:9:647][0:9:1799]" },
  { name: "NOAA CoastWatch", url: "https://coastwatch.noaa.gov/erddap/griddap/noaacwBLENDEDNRTcurrentsDaily.json", at: "[last][80:8:639][0:8:1439]" },
];

async function getJson(url: string, ms: number): Promise<unknown> {
  const res = await fetch(url, { headers: { "user-agent": UA }, cache: "no-store", signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

async function loadCurrents(): Promise<CurrentGrid> {
  let last: unknown;
  for (const s of CURRENT_SOURCES)
    try {
      return compactCurrents(await getJson(`${s.url}?${encodeURIComponent(`u_current${s.at},v_current${s.at}`)}`, 25_000), s.name);
    } catch (err) {
      last = err;
    }
  throw last instanceof Error ? last : new Error("currents unavailable");
}

export async function GET(req: Request, { params }: { params: Promise<{ feed: string }> }) {
  const { feed } = await params;
  if (feed === "transit") {
    const b = (new URL(req.url).searchParams.get("box") ?? "").split(",").map(Number) as Box;
    if (b.length !== 4 || b.some(v => !Number.isFinite(v)) || b[2] - b[0] > 4 || b[3] - b[1] > 4) return NextResponse.json({ error: "bad box" }, { status: 400 });
    const here = sourcesIn(b);
    const got = await Promise.allSettled(here.map(async s => (await rides.get(s.id, () => loadRides(s))).value.filter(r => inBox(r, b))));
    const names = here.filter((_, i) => got[i]!.status === "fulfilled").map(s => s.name);
    const points = got.flatMap(g => (g.status === "fulfilled" ? g.value : [])).slice(0, 2500);
    return NextResponse.json({ sources: names, covered: here.length, points }, { headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" } });
  }
  if (feed === "currents" || feed === "water") {
    try {
      if (feed === "currents") {
        const { value } = await currents.get("all", loadCurrents);
        return NextResponse.json(value, { headers: { "Cache-Control": "public, s-maxage=43200, stale-while-revalidate=604800" } });
      }
      const [w, s, e, n] = (new URL(req.url).searchParams.get("box") ?? "").split(",").map(Number);
      const box = gaugeBox(w ?? NaN, s ?? NaN, e ?? NaN, n ?? NaN);
      if (!box) return NextResponse.json({ error: "bad box" }, { status: 400 });
      const { value } = await gauges.get(box, async () =>
        compactGauges(await getJson(`https://waterservices.usgs.gov/nwis/iv/?format=json&bBox=${box}&parameterCd=00065&siteStatus=active&period=PT6H`, 12_000)),
      );
      return NextResponse.json({ source: "USGS", points: value }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } });
    } catch (err) {
      return NextResponse.json({ error: String(err) }, { status: 502, headers: { "Cache-Control": "no-store" } });
    }
  }
  const f = Object.prototype.hasOwnProperty.call(FEEDS, feed) ? FEEDS[feed]! : null;
  if (!f) return NextResponse.json({ error: "unknown feed" }, { status: 404 });
  const maxAge = Math.round(f.ttlMs / 1000);
  const hit = cache.get(feed);
  if (hit && Date.now() - hit.at < f.ttlMs) {
    return NextResponse.json(hit.body, { headers: { "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=3600` } });
  }
  try {
    const res = await fetch(f.url, { headers: { "user-agent": UA }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(String(res.status));
    const body = f.compact(await res.json());
    cache.set(feed, { at: Date.now(), body });
    return NextResponse.json(body, { headers: { "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=3600` } });
  } catch (err) {
    if (hit) return NextResponse.json(hit.body, { headers: { "Cache-Control": "public, s-maxage=120" } });
    return NextResponse.json({ error: String(err) }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
