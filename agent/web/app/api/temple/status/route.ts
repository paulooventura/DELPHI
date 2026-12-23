import { NextResponse } from "next/server";
import { webGateEnabled } from "../../../../lib/store/stripeTemple";

export const dynamic = "force-dynamic";

/** GET /api/temple/status — whether the website's temple lock is on. */
export function GET() {
  return NextResponse.json({ enabled: webGateEnabled() }, { headers: { "Cache-Control": "no-store" } });
}
