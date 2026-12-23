import { describe, expect, it } from "vitest";
import { buildDigest, capacityOf, cityKey, introDraft, type DigestRow } from "./digest";

const NOW = Date.parse("2026-12-24T12:00:00Z");
let n = 0;
const row = (o: Partial<DigestRow>): DigestRow => ({
  id: `id${++n}`, created_at: "2026-12-24T10:00:00Z", status: "pending", kind: "role", display_name: "Someone",
  contact_email: `p${n}@x.com`, city: "Nashville, TN", headline: "", about: "Works hard.", data: {}, checks: { clean: true, email_domain: "ok", phone: "ok" }, ...o,
});
const client = row({ kind: "client", display_name: "Ana", headline: "Concert / show", data: { event_type: "Concert / show", attendance: "150 to 500", staffing: "Both", depts: ["Audio", "Lighting & Electrical"], event_venue: "" } });

describe("Agon digest", () => {
  it("reads places and sizes the way people write them", () => {
    expect(cityKey("Nashville, TN")).toBe(cityKey(" nashville "));
    expect(capacityOf("1,200")).toBe(1200);
    expect(capacityOf("250-400 standing")).toBe(400);
    expect(capacityOf("big")).toBeNull();
  });

  it("pairs a client with crew, companies and rooms that fit, and says why", () => {
    const d = buildDigest([
      client,
      row({ display_name: "Audio local", status: "approved", data: { depts: ["Audio"] } }),
      row({ display_name: "Both, away", city: "Memphis", data: { depts: ["Audio", "Lighting & Electrical"] } }),
      row({ display_name: "Only video", data: { depts: ["Video & Broadcast"] } }),
      row({ kind: "promoter", display_name: "StageCo", data: { org_type: "Production or staffing company", serves: ["Clubs & concerts"] } }),
      row({ kind: "venue", display_name: "Tiny bar", data: { venue_type: "Bar / lounge", capacity: "60" } }),
      row({ kind: "venue", display_name: "The Hall", data: { venue_type: "Concert hall", capacity: "400" } }),
    ], NOW);
    const c = d.clients[0]!;
    expect(c.crew.map(m => m.name)).toEqual(["Audio local", "Both, away"]);
    expect(c.crew[0]!.why).toEqual(["Covers Audio", "Same city"]);
    expect(c.companies[0]!.name).toBe("StageCo");
    expect(c.venues.map(m => m.name)).toEqual(["The Hall"]);
    expect(d.gaps).toEqual([]);
    expect(c.missing).toEqual(["when it is", "a budget range"]);
  });

  it("puts clients first, flags repeats and failed checks, and ignores the rejected", () => {
    const d = buildDigest([
      row({ display_name: "Kay", contact_email: "k@x.com", created_at: "2026-12-20T10:00:00Z" }),
      row({ display_name: "Kay", contact_email: "K@x.com", created_at: "2026-12-20T10:01:00Z" }),
      row({ display_name: "Odd", checks: { clean: false, email_domain: "ok", phone: "fail" } }),
      row({ display_name: "Easy" }),
      row({ display_name: "Gone", status: "rejected" }),
      client,
    ], NOW);
    expect(d.next.map(s => s.text)).toEqual([
      "Write to Ana: Concert / show in Nashville, TN.",
      "Look at Kay, crew member. Enrolled more than once. Waiting 4 days.",
      "Kay enrolled twice as a crew member. Keep one, reject the other.",
      "Look at Odd, crew member. The phone number looks wrong.",
    ]);
    expect(d.simple.map(s => s.name)).toEqual(["Easy"]);
    expect(d.total).toBe(5);
    expect(d.gaps).toEqual(["Audio", "Lighting & Electrical"]);
  });

  it("drafts a reply that names only approved people and shares no contact details", () => {
    const d = buildDigest([client, row({ display_name: "Yes", status: "approved", contact_email: "yes@x.com", data: { depts: ["Audio"] } }), row({ display_name: "Notyet", data: { depts: ["Audio"] } })], NOW);
    const t = introDraft(d.clients[0]!);
    expect(t).toContain("Yes");
    expect(t).not.toContain("Notyet");
    expect(t).not.toContain("@");
  });
});
