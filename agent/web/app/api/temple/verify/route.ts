import { NextResponse } from "next/server";
import { stripeKey, verifyCheckout } from "../../../../lib/store/stripeTemple";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/temple/verify?id=cs_… — was this Stripe session paid? Says yes or no, nothing about the buyer. */
export async function GET(req: Request) {
  if (!stripeKey()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const ok = await verifyCheckout(new URL(req.url).searchParams.get("id") ?? "").catch(() => null);
  if (ok === null) return NextResponse.json({ error: "stripe" }, { status: 502 });
  return NextResponse.json({ ok }, { headers: { "Cache-Control": "no-store" } });
}
