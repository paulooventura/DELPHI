import { NextResponse } from "next/server";
import { createCheckout, stripeKey } from "../../../../lib/store/stripeTemple";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 8;
const hits = new Map<string, number[]>();

function limited(ip: string, now: number): boolean {
  const recent = (hits.get(ip) || []).filter(t => now - t < WINDOW_MS);
  recent.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(ip, recent);
  return recent.length > MAX_PER_WINDOW;
}

/** POST /api/temple/checkout — opens a Stripe payment page for the US$2.29 unlock. */
export async function POST(req: Request) {
  if (!stripeKey()) return NextResponse.json({ error: "not-configured" }, { status: 503 });
  const here = new URL(req.url).origin;
  if (req.headers.get("origin") !== here) return NextResponse.json({ error: "origin" }, { status: 403 });
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (limited(ip, Date.now())) return NextResponse.json({ error: "slow-down" }, { status: 429 });
  const url = await createCheckout(here).catch(() => null);
  return url ? NextResponse.json({ url }) : NextResponse.json({ error: "stripe" }, { status: 502 });
}
