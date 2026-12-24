import { NextResponse } from "next/server";
import { createTtlCache } from "../../../../lib/aircraft";
import type { SatcatRow } from "../../../../lib/skyIdentity";

/**
 * What one tracked object is and who owns it, from CelesTrak's public satellite catalog (SATCAT).
 * Asked only when someone opens its card; kept a week here and on the CDN, so CelesTrak is asked once.
 */
const UA = "PneumaMundi-orrery/1.0 (+https://pauloventura.org)";
const WEEK = 7 * 86_400_000;
const cache = createTtlCache<SatcatRow | null>(WEEK, 4 * WEEK);

export async function GET(_req: Request, { params }: { params: Promise<{ norad: string }> }) {
  const id = (await params).norad;
  if (!/^\d{1,9}$/.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  try {
    const { value } = await cache.get(id, async () => {
      const res = await fetch(`https://celestrak.org/satcat/records.php?CATNR=${id}&FORMAT=JSON`, { headers: { "user-agent": UA }, cache: "no-store", signal: AbortSignal.timeout(8_000) });
      if (!res.ok) throw new Error(`celestrak ${res.status}`);
      const text = await res.text();
      if (!text.trim().startsWith("[")) return null;
      const r = (JSON.parse(text) as SatcatRow[])[0];
      return r ? { OBJECT_NAME: r.OBJECT_NAME, OBJECT_TYPE: r.OBJECT_TYPE, OPS_STATUS_CODE: r.OPS_STATUS_CODE, OWNER: r.OWNER, LAUNCH_DATE: r.LAUNCH_DATE, LAUNCH_SITE: r.LAUNCH_SITE } : null;
    });
    return NextResponse.json({ row: value, source: "CelesTrak SATCAT" }, { headers: { "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=2592000" } });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
