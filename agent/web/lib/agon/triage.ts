/**
 * Semi-automatic approval (Paulo, Dec 23 2026). Sorts an enrollment into "simple" (a complete, ordinary profile
 * with nothing to prove) or "hold", with the reasons in plain words. Held on purpose: anything that needs a
 * licence, permit or insurance, fire of any kind, venues, backers, client requests, and signs of a fake.
 * Pure: no network. It never decides that a certificate is real; only a person can.
 */
export type TriageInput = {
  kind: string;
  display_name: string;
  contact_email: string;
  phone?: string | null;
  city?: string | null;
  link?: string | null;
  about?: string | null;
  data?: Record<string, unknown> | null;
  checks?: Record<string, unknown> | null;
};
export type Triage = { simple: boolean; reasons: string[] };

/** The jobs that carry a certificate tag in the portal's role list (triage.test.ts keeps the two in step). */
export const PROOF_JOBS = [
  "RF / Comms Coordinator", "Master Electrician", "Power / Generator Tech", "Laser / SFX Operator", "Drone Operator",
  "Rigger (Up/Ground)", "Scaffold / Structure Crew", "Security", "Bartender", "Care / Harm-Reduction Lead",
  "Medic / First Aid", "Vendor / Catering",
];
const FIRE = /\b(fire|flames?|pyro\w*|fireworks?|torch(es)?)\b/i;
const CLAIM = /\b(licen[cs]ed?|insured|insurance|bonded|certified|permit(ted)?|armed|bouncer|security guard|nurse|paramedic|emt)\b/i;
const THROWAWAY = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.info", "sharklasers.com", "10minutemail.com", "10minutemail.net", "temp-mail.org",
  "tempmail.com", "tempmail.dev", "yopmail.com", "trashmail.com", "getnada.com", "nada.email", "dispostable.com", "maildrop.cc",
  "throwawaymail.com", "fakeinbox.com", "mintemail.com", "mohmal.com", "emailondeck.com", "moakt.com", "mailnesia.com", "tempr.email", "discard.email",
]);

const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const digits = (v?: string | null) => String(v ?? "").replace(/\D/g, "").slice(-10);

/** `others`: every other enrollment that is not rejected, to spot one person behind several names. */
export function triage(r: TriageInput, others: TriageInput[] = []): Triage {
  const reasons: string[] = [];
  const data = r.data ?? {};
  const kind = data.box === "client" ? "client" : r.kind;
  if (kind === "client") reasons.push("A client: write to them yourself");
  if (kind === "venue") reasons.push("A venue: check it is really theirs");
  if (kind === "investor") reasons.push("A backer: talk to them first");

  const roles = list(data.roles);
  const jobs = roles.filter(x => PROOF_JOBS.includes(x));
  if (jobs.length) reasons.push(`Needs proof: ${jobs.join(", ")}`);
  if (list(data.certs).length) reasons.push("Look at the certificates they sent");
  const words = [r.display_name, r.about ?? "", ...roles, String(data.cert_other ?? "")].join(" ");
  if (FIRE.test(words)) reasons.push("Mentions fire: permit and insurance");
  if (!jobs.length && CLAIM.test(words)) reasons.push("Says licensed, insured or certified: ask for proof");

  const c = r.checks ?? {};
  if (c.email_domain !== "ok") reasons.push("The email address may not work");
  if (c.phone !== "ok") reasons.push("The phone number looks wrong");
  if (c.link === "fail" || c.link === "warn") reasons.push("Their link doesn't open");
  if (THROWAWAY.has(r.contact_email.toLowerCase().split("@")[1] ?? "")) reasons.push("A throwaway email");

  const mail = r.contact_email.toLowerCase();
  const same = others.filter(o => o.contact_email.toLowerCase() === mail || (digits(r.phone).length === 10 && digits(o.phone) === digits(r.phone)));
  if (same.some(o => o.kind === r.kind)) reasons.push("Enrolled more than once");
  else if (same.length >= 2) reasons.push("Several sign-ups from the same person");
  if (!(r.about ?? "").trim() && !(r.link ?? "").trim()) reasons.push("An empty profile: no link and nothing about them");
  return { simple: reasons.length === 0, reasons };
}
