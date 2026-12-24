import { NextResponse } from "next/server";
import { ADSB_ODBL, createTtlCache, parseAircraft, type AcRow } from "../../../../lib/aircraft";
import { aircraftRowToTrack } from "../../../../lib/cosmic/aircraftTracking";

/**
 * Aircraft in the sky around one place, for the Aether: live public broadcasts from adsb.lol (ODbL 1.0), the same feed
 * as the world map. Nothing is ever invented: with no feed the list is empty and `source` says "none".
 */
const UA = "PneumaMundi-orrery/1.0 (+https://pauloventura.org)";
const RADIUS_NM = 120;
const cache = createTtlCache<AcRow[]>(15_000, 2 * 60_000);

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const lat = Number(q.get("lat"));
  const lon = Number(q.get("lon"));
  const altM = Number(q.get("alt")) || 0;
  if (!q.get("lat") || !q.get("lon") || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) return NextResponse.json({ error: "bad place" }, { status: 400 });
  // One shared question per ~10 km, so neighbours share an answer and your exact spot goes no further than here.
  const at = { lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10 };
  try {
    const { value } = await cache.get(`${at.lat}_${at.lon}`, async () => {
      const res = await fetch(`https://api.adsb.lol/v2/point/${at.lat}/${at.lon}/${RADIUS_NM}`, { headers: { "user-agent": UA }, cache: "no-store", signal: AbortSignal.timeout(8_000) });
      if (!res.ok) throw new Error(`adsb.lol ${res.status}`);
      return parseAircraft(await res.json(), { s: -90, n: 90.01, w: -180, e: 180.01, lat: at.lat, lon: at.lon });
    });
    const aircraft = value.filter(r => !(r[12] & 2)).map(r => aircraftRowToTrack(r, { latDeg: lat, lonDeg: lon, altM }));
    return NextResponse.json({ ...ADSB_ODBL, source: "live", count: aircraft.length, aircraft }, { headers: { "Cache-Control": "private, max-age=10" } });
  } catch {
    return NextResponse.json({ source: "none", count: 0, aircraft: [] }, { headers: { "Cache-Control": "no-store" } });
  }
}
