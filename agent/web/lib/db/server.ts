import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { EnrollRow } from "../agon/enroll";
import { SCREEN_COLUMNS, type TrackRows } from "../telemetry/track";
import { supabaseUrl } from "../supabaseUrl";

/** The _B key is the good one (Nov 2026: Vercel won't let Paulo edit the old one without its authenticator). */
const serviceKey = () => (process.env.SUPABASE_SERVICE_ROLE_KEY_B || process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim() || undefined;

/**
 * Service-role Supabase access. Server only — the service key bypasses
 * row-level security, so it must never reach the browser. Vaults are not
 * touched here: they hold ciphertext the owner reads/writes directly.
 *
 * Env (Vercel, server): SUPABASE_SERVICE_ROLE_KEY_B (Production). The address is in lib/supabaseUrl.ts.
 */

let admin: SupabaseClient | null = null;

export function dbConfigured(): boolean {
  return Boolean(serviceKey());
}

export function db(): SupabaseClient {
  if (!dbConfigured()) throw new Error("db-not-configured");
  admin ??= createClient(supabaseUrl(), serviceKey()!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}

export type EnrollExtras = {
  id?: string;
  status?: "pending" | "approved";
  reviewed_at?: string | null;
  notes?: string;
  data?: Record<string, unknown>;
  checks?: Record<string, unknown>;
  files?: { cert: string; path: string; type: string; size: number }[];
};

/** False when this exact enrollment is already there (see lib/agon/submission.ts). */
export async function insertEnrollment(row: EnrollRow, source: string, extras: EnrollExtras = {}): Promise<boolean> {
  let { error } = await db().from("agon_enrollments").insert({ ...row, source, ...extras });
  if (error && row.kind === "client" && error.code === "23514") {
    // The table's kind check does not list `client` until supabase/migrations/20261204000000_agon_client_kind.sql is run.
    // Keep the request as a promoter-box row marked as a client's, so nothing is lost in the meantime.
    ({ error } = await db()
      .from("agon_enrollments")
      .insert({ ...row, kind: "promoter", source, ...extras, data: { ...(extras.data ?? {}), box: "client" } }));
  }
  if (error?.code === "23505") return false;
  if (error) throw new Error(`db-enroll: ${error.code || error.message}`);
  return true;
}

/** Status of an enrollment that already arrived, or null. */
export async function enrollmentStatus(id: string): Promise<string | null> {
  const { data } = await db().from("agon_enrollments").select("status").eq("id", id).maybeSingle();
  return (data as { status?: string } | null)?.status ?? null;
}

/** Earlier enrollments with the same email and kind (null if the lookup failed). */
export async function countEnrollments(email: string, kind: string): Promise<number | null> {
  const { count, error } = await db()
    .from("agon_enrollments")
    .select("id", { count: "exact", head: true })
    .eq("contact_email", email)
    .eq("kind", kind);
  return error ? null : count ?? 0;
}

export async function fetchApprovedFromDb(): Promise<Record<string, unknown>[]> {
  const { data, error } = await db()
    .from("agon_enrollments")
    .select("id, kind, display_name, city, headline, about, link, data")
    .eq("status", "approved")
    .order("reviewed_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`db-directory: ${error.code || error.message}`);
  // Client requests are private: never listed, whether stored as `client` or (before the migration) as a marked promoter row.
  return ((data ?? []) as Record<string, unknown>[])
    .filter((r) => r.kind !== "client" && (r.data as { box?: string } | null)?.box !== "client")
    .map((r) => {
      const rest = { ...r };
      delete rest.data;
      return rest;
    });
}

const iso = (ms: unknown) => (typeof ms === "number" && ms > 0 ? new Date(ms).toISOString() : null);

export function toUsageRows(rows: TrackRows) {
  const s = rows.session;
  const screens: Record<string, number> = {};
  for (const col of SCREEN_COLUMNS) {
    const v = Number(s[`${col}_s`]) || 0;
    if (v) screens[col] = v;
  }
  const session = {
    session_id: String(s.session_id),
    visitor_id: String(s.visitor_id),
    segment: Number(s.segment) || 1,
    from_tag: String(s.from || ""),
    visit_number: Number(s.visit_number) || 1,
    session_started_at: iso(s.session_started_at),
    segment_started_at: iso(s.segment_started_at),
    segment_ended_at: iso(s.segment_ended_at),
    active_s: Number(s.active_s) || 0,
    taps: Number(s.taps) || 0,
    screens,
    other_s: Number(s.other_s) || 0,
    entry_path: String(s.entry_path || ""),
    exit_path: String(s.exit_path || ""),
    referrer: String(s.referrer || ""),
    device: String(s.device || ""),
    os: String(s.os || ""),
    browser: String(s.browser || ""),
    viewport: String(s.viewport || ""),
    city: String(s.city || ""),
    region: String(s.region || ""),
    country: String(s.country || ""),
    build: String(s.build || ""),
  };
  const events = rows.events.map((e) => ({
    at: iso(e.at),
    session_id: session.session_id,
    visitor_id: session.visitor_id,
    event: e.event,
    screen: e.screen,
    detail: e.detail.replace(/^'/, ""),
  }));
  return { session, events };
}

export async function insertUsage(rows: TrackRows) {
  const { session, events } = toUsageRows(rows);
  const client = db();
  const [a, b] = await Promise.all([
    client.from("usage_sessions").insert(session),
    events.length ? client.from("usage_events").insert(events) : Promise.resolve({ error: null }),
  ]);
  if (a.error || b.error) throw new Error("db-usage");
}
