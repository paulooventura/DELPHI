/**
 * The Agon digest (Paulo, Dec 23 2026: "a system that digests the information and processes the information").
 * Reads every enrollment and says what came in, what to do next, and who fits each client's event.
 *
 * Plain rules, no outside service: nobody's details leave the admin page, and every match says why.
 * It suggests; Paulo approves and introduces. Pure: no network, no React.
 */
import { triage } from "./triage";

export type DigestRow = {
  id: string;
  created_at: string;
  status: "pending" | "approved" | "rejected";
  kind: string;
  display_name: string;
  contact_email: string;
  city: string;
  headline: string;
  phone?: string;
  link?: string;
  about?: string;
  data?: Record<string, unknown> | null;
  checks?: ({ clean?: boolean } & Record<string, unknown>) | null;
};

export type Match = { id: string; name: string; what: string; city: string; approved: boolean; score: number; why: string[] };
export type ClientMatches = {
  id: string;
  name: string;
  headline: string;
  city: string;
  needs: string[];
  missing: string[];
  crew: Match[];
  companies: Match[];
  venues: Match[];
};
export type NextStep = { id: string; text: string; urgent: boolean };
export type Digest = {
  counts: { kind: string; label: string; total: number; pending: number }[];
  total: number;
  pending: number;
  today: number;
  /** Complete, ordinary profiles with nothing to prove: one tap approves them all. */
  simple: { id: string; name: string; what: string; city: string }[];
  next: NextStep[];
  clients: ClientMatches[];
  /** Departments clients asked for that nobody on the list covers. */
  gaps: string[];
};

const LABEL: Record<string, string> = { client: "Clients", venue: "Venues", promoter: "Promoters", investor: "Backers", role: "Crew" };
const ONE: Record<string, string> = { client: "client", venue: "venue", promoter: "promoter", investor: "backer", role: "crew member" };

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim() !== "") : []);

/** A client saved before the database knew the word is a promoter row marked as a client's. */
export const kindOf = (r: DigestRow) => (r.kind === "client" || text(r.data?.box) === "client" ? "client" : r.kind);

/** "Nashville, TN" and "nashville" are the same place. */
export const cityKey = (c: string) => c.toLowerCase().split(",")[0]!.replace(/[^a-z0-9\u00c0-\u024f]+/g, " ").trim();
const sameCity = (a: string, b: string) => cityKey(a) !== "" && cityKey(a) === cityKey(b);

/** "about 300", "1,200" and "250-400" read as the largest number given. */
export function capacityOf(v: unknown): number | null {
  const all = String(v ?? "").replace(/(\d),(?=\d{3})/g, "$1").match(/\d+/g);
  return all ? Math.max(...all.map(Number)) : null;
}
const LEAST: Record<string, number> = { "Under 150": 1, "150 to 500": 150, "500 to 2,000": 500, "2,000 to 10,000": 2000, "10,000 or more": 10000 };

const SERVES_FOR: Record<string, string[]> = {
  "Conference / convention": ["Corporate & conferences"],
  "Corporate event": ["Corporate & conferences"],
  "Concert / show": ["Clubs & concerts"],
  Festival: ["Festivals"],
  "Club or bar night": ["Bars & small rooms", "Clubs & concerts"],
  "Private party / wedding": ["Bars & small rooms", "Community & cultural"],
  "Sports event": ["Sports & large-scale events"],
  "Community / cultural event": ["Community & cultural"],
  "Broadcast / production": ["Corporate & conferences", "Sports & large-scale events"],
};
const ROOMS_FOR: Record<string, string[]> = {
  "Conference / convention": ["Hotel / ballroom", "Convention center", "Conference / meeting room", "Theater / auditorium"],
  "Corporate event": ["Hotel / ballroom", "Convention center", "Conference / meeting room", "Gallery / studio"],
  "Concert / show": ["Club", "Concert hall", "Theater / auditorium", "Outdoor site", "Arena / stadium", "Warehouse / loft"],
  Festival: ["Outdoor site", "Festival grounds", "Arena / stadium"],
  "Club or bar night": ["Bar / lounge", "Club", "Warehouse / loft"],
  "Private party / wedding": ["Bar / lounge", "Gallery / studio", "Hotel / ballroom", "Outdoor site", "Warehouse / loft"],
  "Sports event": ["Arena / stadium", "Outdoor site", "Convention center"],
  "Community / cultural event": ["Outdoor site", "Gallery / studio", "Theater / auditorium", "Bar / lounge", "Concert hall"],
  "Broadcast / production": ["Studio / broadcast", "Theater / auditorium", "Warehouse / loft"],
};

const best = (m: (Match | null)[]) =>
  m.filter((x): x is Match => x !== null).sort((a, b) => b.score - a.score || Number(b.approved) - Number(a.approved) || a.name.localeCompare(b.name)).slice(0, 5);
const match = (r: DigestRow, score: number, why: string[]): Match => ({
  id: r.id, name: r.display_name, what: r.headline, city: r.city, approved: r.status === "approved", score, why,
});

function matchClient(c: DigestRow, live: DigestRow[]): ClientMatches {
  const d = c.data ?? {};
  const needs = list(d.depts);
  const staffing = text(d.staffing);
  const event = text(d.event_type);
  const least = LEAST[text(d.attendance)] ?? null;

  const crew = best(live.filter(r => kindOf(r) === "role").map(r => {
    const shared = list(r.data?.depts).filter(x => needs.includes(x));
    if (needs.length && !shared.length) return null;
    const near = sameCity(r.city, c.city);
    const why = shared.length ? [`Covers ${shared.join(", ")}`] : [];
    if (near) why.push("Same city");
    if (r.data?.volunteer === true) why.push("Volunteer");
    return why.length && (shared.length || near) ? match(r, shared.length * 3 + (near ? 3 : 0), why) : null;
  }));

  const companies = best(live.filter(r => kindOf(r) === "promoter").map(r => {
    const works = list(r.data?.serves).filter(x => (SERVES_FOR[event] ?? []).includes(x));
    const runs = /staffing company|AV company/i.test(text(r.data?.org_type)) && /company|Both/i.test(staffing);
    const near = sameCity(r.city, c.city);
    if (!works.length && !runs) return null;
    const why = [works.length ? `Works with ${works.join(", ").toLowerCase()}` : "", runs ? "A company that can run it" : "", near ? "Same city" : ""].filter(Boolean);
    return match(r, works.length * 3 + (runs ? 3 : 0) + (near ? 3 : 0), why);
  }));

  const venues = text(d.event_venue) ? [] : best(live.filter(r => kindOf(r) === "venue").map(r => {
    if (!sameCity(r.city, c.city)) return null;
    const cap = capacityOf(r.data?.capacity);
    if (least && cap !== null && cap < least) return null;
    const fits = (ROOMS_FOR[event] ?? []).includes(text(r.data?.venue_type));
    const why = ["Same city", ...(cap ? [`Holds ${cap.toLocaleString("en-US")}`] : ["Capacity unclear"]), ...(fits ? ["Right kind of room"] : [])];
    return match(r, 3 + (fits ? 3 : 0) + (least && cap ? 2 : 0), why);
  }));

  const missing = [
    text(d.event_when) ? "" : "when it is",
    text(d.attendance) && text(d.attendance) !== "Not sure yet" ? "" : "how many people",
    needs.length ? "" : "which departments they need",
    text(d.budget) ? "" : "a budget range",
  ].filter(Boolean);
  return { id: c.id, name: c.display_name, headline: c.headline, city: c.city, needs, missing, crew, companies, venues };
}

export function buildDigest(rows: DigestRow[], now = Date.now()): Digest {
  const live = rows.filter(r => r.status !== "rejected").sort((a, b) => b.created_at.localeCompare(a.created_at));
  const pending = live.filter(r => r.status === "pending");
  const clients = live.filter(r => kindOf(r) === "client").map(c => matchClient(c, live));

  const simple: Digest["simple"] = [];
  const next: NextStep[] = [];
  const seen = new Set<string>();
  // Oldest first, so nobody waits because someone newer arrived. Clients lead: they bring the work.
  const queue = [...pending].reverse().sort((a, b) => Number(kindOf(b) === "client") - Number(kindOf(a) === "client"));
  for (const r of queue) {
    const kind = kindOf(r);
    const who = `${r.contact_email.toLowerCase()}|${kind}`;
    const days = Math.floor((now - Date.parse(r.created_at)) / 86_400_000);
    const wait = days >= 2 ? ` Waiting ${days} days.` : "";
    const t = triage(r, live.filter(o => o !== r));
    if (seen.has(who)) next.push({ id: r.id, urgent: false, text: `${r.display_name} enrolled twice as a ${ONE[kind] ?? kind}. Keep one, reject the other.` });
    else if (kind === "client") next.push({ id: r.id, urgent: true, text: `Write to ${r.display_name}: ${r.headline || "an event"} in ${r.city}.${wait}` });
    else if (t.simple) simple.push({ id: r.id, name: r.display_name, what: r.headline, city: r.city });
    else next.push({ id: r.id, urgent: days >= 2, text: `Look at ${r.display_name}, ${ONE[kind] ?? kind}. ${t.reasons.join(". ")}.${wait}` });
    seen.add(who);
  }

  const covered = new Set(live.filter(r => kindOf(r) === "role").flatMap(r => list(r.data?.depts)));
  return {
    counts: ["client", "venue", "promoter", "investor", "role"].map(kind => ({
      kind, label: LABEL[kind]!,
      total: live.filter(r => kindOf(r) === kind).length,
      pending: pending.filter(r => kindOf(r) === kind).length,
    })),
    total: live.length,
    pending: pending.length,
    today: live.filter(r => now - Date.parse(r.created_at) < 86_400_000).length,
    simple,
    next,
    clients,
    gaps: [...new Set(clients.flatMap(c => c.needs))].filter(x => !covered.has(x)),
  };
}

/** A reply to the client, for Paulo to read and send himself. Names only people already approved for the public directory. */
export function introDraft(c: ClientMatches): string {
  const people = [...c.companies, ...c.crew, ...c.venues].filter(m => m.approved);
  const lines = people.map(m => `- ${m.name}${m.what ? `, ${m.what}` : ""} (${m.city})`);
  const ask = c.missing.length ? `\n\nTo find the right fit, could you tell me ${c.missing.join(", ").replace(/, ([^,]*)$/, " and $1")}?` : "";
  return (
    `Hi ${c.name},\n\nThank you for bringing your event to Agon${c.headline ? ` (${c.headline})` : ""}. ` +
    (lines.length
      ? `These people may be a good fit:\n\n${lines.join("\n")}\n\nTell me who you'd like to meet and I'll ask them and introduce you. You agree the work and the pay with them directly.`
      : "I'm looking for the right people and will write again soon.") +
    `${ask}\n\nPaulo\nAgon`
  );
}
