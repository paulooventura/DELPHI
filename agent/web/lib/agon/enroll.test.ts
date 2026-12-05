import { describe, expect, it } from "vitest";
import {
  MIN_FILL_MS,
  normalizeLink,
  sheetSafe,
  toPublicEntry,
  toSheetRow,
  validateEnrollment,
  hoursLine,
  venueHours,
} from "./enroll";

const NOW = 1_800_000_000_000;
const base = {
  started_at: NOW - 60_000,
  display_name: "The Annex",
  contact_email: "Hello@Annex.example",
  city: "Nashville, TN",
  phone: "(615) 555-0142",
  consent: true,
};

describe("validateEnrollment", () => {
  it("accepts a venue and builds a headline", () => {
    const r = validateEnrollment({ ...base, kind: "venue", venue_type: "Club", capacity: "300" }, NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.row.headline).toBe("Club · cap 300");
    expect(r.row.contact_email).toBe("hello@annex.example");
    expect(r.row.details).toContain("Capacity: 300");
  });

  it("requires capacity for venues", () => {
    const v = validateEnrollment({ ...base, kind: "venue" }, NOW);
    expect(v).toEqual({ ok: false, error: "invalid", fields: ["capacity"] });
  });

  it("backers never need a money answer", () => {
    const r = validateEnrollment({ ...base, kind: "investor", display_name: "Ana Reyes", sponsor: "Warehouse nights" }, NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.row.headline).toBe("Backer · Warehouse nights");
    expect(r.row.details).toContain("Appears as: person");
    expect(r.row.details).not.toMatch(/check|\$/i);
  });

  it("anonymous backers stay anonymous in every public field", () => {
    const r = validateEnrollment(
      {
        ...base, kind: "investor", presence: "anonymous", display_name: "Real Name", city: "",
        link: "realname.example", private_name: "Real Name", sponsor: "Youth music programs",
      },
      NOW,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.row.display_name).toBe("Anonymous backer");
    expect(r.row.link).toBe("");
    expect(r.row.headline).toBe("Anonymous backer · Youth music programs");
    expect(r.row.details).toContain("Private name: Real Name");
    const pub = toPublicEntry({ id: "b1", ...r.row });
    expect(JSON.stringify(pub)).not.toContain("Real Name");
  });

  it("aliases and philanthropists appear under the name they choose", () => {
    const a = validateEnrollment({ ...base, kind: "investor", presence: "alias", display_name: "Night Owl", private_name: "Sam Lee" }, NOW);
    expect(a.ok && a.row.display_name).toBe("Night Owl");
    expect(a.ok && a.row.headline).toBe("Backer");
    const p = validateEnrollment({ ...base, kind: "investor", presence: "philanthropist", display_name: "Reyes Foundation" }, NOW);
    expect(p.ok && p.row.headline).toBe("Philanthropist");
  });

  it("flags volunteer roles and keeps certs (legacy single role still works)", () => {
    const r = validateEnrollment(
      { ...base, kind: "role", role: "FOH Engineer", dept: "Audio", volunteer: true, certs: ["rf", "electrician", "bogus"] },
      NOW,
    );
    expect(r.ok && r.row.headline).toBe("Volunteer · FOH Engineer");
    expect(r.ok && r.row.details).toContain("Certifications: RF / frequency coordination, Licensed electrician");
    expect(r.ok && r.certs).toEqual(["rf", "electrician"]);
  });

  it("crew pick many departments and roles, with an availability grid", () => {
    const r = validateEnrollment(
      {
        ...base, kind: "role", depts: ["Front of House", "Talent"], roles: ["Security", "Headline DJ", "Bartender", "Barback"],
        slots: ["fri-late", "sat-eve", "sat-late", "xyz-late"], notice: "2-days", radius: "1h", blackout: "Dec 24",
        about: "Ten years of doors", experience: "Ran security at The Annex",
      },
      NOW,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.row.headline).toBe("Security, Headline DJ, Bartender +1");
    expect(r.row.details).toContain("Available: Fri: late · Sat: evening, late");
    expect(r.row.details).toContain("Notice needed: 1 to 2 days");
    expect(r.row.about).toBe("Ten years of doors\n\nRan security at The Annex");
    expect(r.data.slots).toEqual(["fri-late", "sat-eve", "sat-late"]);
  });

  it("an 'other' certification needs its name", () => {
    const r = validateEnrollment({ ...base, kind: "role", roles: ["Medic"], certs: ["other"] }, NOW);
    expect(r).toEqual({ ok: false, error: "invalid", fields: ["cert_other"] });
  });

  it("everyone gives a phone number", () => {
    const r = validateEnrollment({ ...base, kind: "promoter", phone: "12" }, NOW);
    expect(r).toEqual({ ok: false, error: "invalid", fields: ["phone"] });
  });

  it("venues tick gear from the catalog; promoters give only the company", () => {
    const v = validateEnrollment({ ...base, kind: "venue", capacity: "300", gear: ["pa", "bar", "rocket"] }, NOW);
    expect(v.ok && v.row.details).toContain("Has: PA system, Bar");
    const p = validateEnrollment({ ...base, kind: "promoter", display_name: "Coupled Events LLC" }, NOW);
    expect(p.ok && p.row.headline).toBe("Promoter");
  });

  it("backers pick a vision", () => {
    const r = validateEnrollment({ ...base, kind: "investor", vision: ["festival", "retreat"], vision_text: "By the river" }, NOW);
    expect(r.ok && r.row.headline).toBe("Backer · Festival, Retreat");
    expect(r.ok && r.row.details).toContain("In their words: By the river");
  });

  it("anonymous backers must still give a name and a way to reach them", () => {
    const r = validateEnrollment({ ...base, kind: "investor", presence: "anonymous", display_name: "", city: "" }, NOW);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.fields).toEqual(["display_name"]);
  });

  it("rejects missing consent, bad email, and bad kind", () => {
    const r = validateEnrollment({ ...base, kind: "dj", consent: false, contact_email: "nope" }, NOW);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.fields).toEqual(expect.arrayContaining(["kind", "consent", "contact_email"]));
  });

  it("treats honeypot and too-fast fills as bots", () => {
    expect(validateEnrollment({ ...base, kind: "investor", website: "x" }, NOW))
      .toEqual({ ok: false, error: "bot" });
    expect(validateEnrollment({ ...base, kind: "investor", started_at: NOW - MIN_FILL_MS + 1 }, NOW))
      .toEqual({ ok: false, error: "bot" });
  });

  it("promoter box takes staffing companies and clients, with the events they serve", () => {
    const r = validateEnrollment(
      { ...base, kind: "promoter", org_type: "Production or staffing company", serves: ["Corporate & conferences", "Festivals", "bogus"] },
      NOW,
    );
    expect(r.ok && r.row.headline).toBe("Production or staffing company");
    expect(r.ok && r.row.details).toContain("Works with: Corporate & conferences, Festivals");
    const v = validateEnrollment({ ...base, kind: "venue", venue_type: "Convention center", capacity: "5000" }, NOW);
    expect(v.ok && v.row.headline).toBe("Convention center · cap 5000");
  });

  it("clients say what event they have and what they need; the event type is required", () => {
    const r = validateEnrollment(
      {
        ...base, kind: "client", event_type: "Conference / convention", attendance: "500 to 2,000", event_when: "March 2027",
        event_venue: "Hotel ballroom", depts: ["audio", "video"], staffing: "Both", labor: "Union labor required",
        budget: "$25,000 to $100,000", terms_version: "0.1",
      },
      NOW,
    );
    expect(r.ok && r.row.kind).toBe("client");
    expect(r.ok && r.row.headline).toBe("Conference / convention · 500 to 2,000");
    expect(r.ok && r.row.details).toContain("Needs: audio, video");
    expect(r.ok && r.row.details).toContain("Labor: Union labor required");
    expect(r.ok && r.data).toMatchObject({ event_type: "Conference / convention", terms_version: "0.1", terms_seen: "0.1" });
    const missing = validateEnrollment({ ...base, kind: "client" }, NOW);
    expect(missing).toEqual({ ok: false, error: "invalid", fields: ["event_type"] });
    const odd = validateEnrollment({ ...base, kind: "client", event_type: "Conference / convention", budget: "a billion" }, NOW);
    expect(odd.ok && (odd.data as { budget: string }).budget).toBe("");
  });

  it("carries promoter wizard fields into details", () => {
    const r = validateEnrollment(
      { ...base, kind: "promoter", event_name: "Coupled", tier: "Club night", price: "$20", crew: "Audio, Lighting & Electrical" },
      NOW,
    );
    expect(r.ok && r.row.headline).toBe("Promoter · Coupled");
    expect(r.ok && r.row.details).toContain("Scale: Club night");
    expect(r.ok && r.row.details).toContain("Crew: Audio, Lighting & Electrical");
  });
});

describe("sheet + public shaping", () => {
  it("neutralizes formula injection", () => {
    expect(sheetSafe("=HYPERLINK(\"x\")")).toBe("'=HYPERLINK(\"x\")");
    expect(sheetSafe("+1 615")).toBe("'+1 615");
    expect(sheetSafe("plain")).toBe("plain");
    const r = validateEnrollment({ ...base, kind: "venue", capacity: "300", display_name: "=cmd()" }, NOW);
    expect(r.ok && toSheetRow(r.row).display_name).toBe("'=cmd()");
  });

  it("normalizes links and refuses non-http schemes", () => {
    expect(normalizeLink("@annex.nash")).toBe("https://instagram.com/annex.nash");
    expect(normalizeLink("annex.example")).toBe("https://annex.example/");
    expect(normalizeLink("javascript:alert(1)")).toBe("");
    expect(normalizeLink("localhost")).toBe("");
  });

  it("public entries never carry private fields", () => {
    const e = toPublicEntry({
      id: "a1", kind: "venue", display_name: "'=The Annex", city: "Nashville", headline: "Club",
      about: "hi", link: "annex.example", contact_email: "x@y.z", phone: "555", details: "secret", notes: "n",
    });
    expect(e).toEqual({
      id: "a1", kind: "venue", display_name: "=The Annex", city: "Nashville", headline: "Club",
      about: "hi", link: "https://annex.example/",
    });
    expect(toPublicEntry({ kind: "bogus", display_name: "x" })).toBeNull();
  });

  it("client requests are private: never a public card, and the sheet copy is marked", () => {
    expect(toPublicEntry({ id: "c1", kind: "client", display_name: "Acme Medical Society", city: "Nashville" })).toBeNull();
    const r = validateEnrollment({ ...base, kind: "client", event_type: "Conference / convention" }, NOW);
    expect(r.ok && toSheetRow(r.row).kind).toBe("promoter");
    expect(r.ok && toSheetRow(r.row).details).toContain("Box: Client / Host");
  });
});

describe("venue hours (Paulo 2026-11-19)", () => {
  it("24/7 wins over any day rows", () => {
    const h = venueHours({ open_247: true, h_mon_on: true, h_mon_from: "18:00", h_mon_to: "02:00" });
    expect(h).toEqual({ open247: true, byAppointment: false, days: {} });
    expect(hoursLine(h)).toBe("Open 24/7");
  });

  it("keeps ticked days with valid times; a close before the open runs past midnight", () => {
    const h = venueHours({
      h_fri_on: true, h_fri_from: "20:00", h_fri_to: "03:00",
      h_sat_on: true, h_sat_from: "12:00", h_sat_to: "23:30",
      h_sun_on: false, h_sun_from: "10:00", h_sun_to: "14:00",
      h_mon_on: true, h_mon_from: "9am", h_mon_to: "17:00",
      by_appt: true,
    });
    expect(Object.keys(h.days)).toEqual(["fri", "sat"]);
    expect(hoursLine(h)).toBe("Fri 20:00–03:00 (+1), Sat 12:00–23:30; also by appointment");
  });
});
