import { NextResponse } from "next/server";
import { readResonance } from "../../../../lib/adyton/resonance";
import { db, dbConfigured } from "../../../../lib/db/server";

export const runtime = "nodejs";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;
// The address is held in memory for ten minutes to slow floods; it is never stored with an answer.
const hits = new Map<string, number[]>();

function limited(ip: string, now: number): boolean {
  const recent = (hits.get(ip) || []).filter(t => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

/** POST /api/adyton/resonance — one anonymous answer: does this page match your experience? Off by default. */
export async function POST(req: Request) {
  if (process.env.ADYTON_RESONANCE !== "1" || !dbConfigured()) return NextResponse.json({ error: "off" }, { status: 404 });
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0]!.trim() || "unknown";
  if (limited(ip, Date.now())) return NextResponse.json({ error: "slow-down" }, { status: 429 });
  const answer = readResonance(await req.json().catch(() => null));
  if (!answer) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { error } = await db().from("adyton_resonance").insert(answer);
  if (error) return NextResponse.json({ error: "not-saved" }, { status: 502 });
  return NextResponse.json({ ok: true });
}
