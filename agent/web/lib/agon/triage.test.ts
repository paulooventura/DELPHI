import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PROOF_JOBS, triage, type TriageInput } from "./triage";

const ok = { clean: true, email_domain: "ok", phone: "ok", duplicate: "ok", link: "ok" };
const crew = (o: Partial<TriageInput> = {}): TriageInput => ({
  kind: "role", display_name: "Sam", contact_email: "sam@gmail.com", phone: "615-555-0100", city: "Nashville", link: "",
  about: "Ten years mixing bands.", data: { roles: ["FOH Engineer"], certs: [] }, checks: ok, ...o,
});
const why = (o: Partial<TriageInput>, others: TriageInput[] = []) => triage(crew(o), others).reasons.join("; ");

describe("semi-automatic approval", () => {
  it("lets a complete, ordinary profile through", () => {
    expect(triage(crew())).toEqual({ simple: true, reasons: [] });
    expect(triage(crew({ kind: "promoter", data: { org_type: "Promoter / event producer" } })).simple).toBe(true);
  });
  it("always holds venues, backers and clients", () => {
    for (const kind of ["venue", "investor", "client"]) expect(triage(crew({ kind, data: {} })).simple).toBe(false);
    expect(triage(crew({ kind: "promoter", data: { box: "client" } })).simple).toBe(false);
  });
  it("holds jobs and words that need proof", () => {
    expect(why({ data: { roles: ["DJ Tech", "Security"] } })).toContain("Needs proof: Security");
    expect(why({ data: { roles: ["Live Performer"] }, about: "Fire spinning and dance" })).toContain("fire");
    expect(why({ about: "Fully insured production lead" })).toContain("ask for proof");
    expect(why({ data: { roles: ["FOH Engineer"], certs: ["osha10"] } })).toContain("certificates");
  });
  it("holds signs of a fake", () => {
    expect(why({ contact_email: "x@mailinator.com" })).toContain("throwaway");
    expect(why({ about: " " })).toContain("empty profile");
    expect(why({ checks: { ...ok, phone: "fail" } })).toContain("phone");
    expect(why({}, [crew({ display_name: "Sammy", contact_email: "SAM@gmail.com" })])).toContain("more than once");
    expect(why({}, [crew({ kind: "venue", contact_email: "a@b.co" }), crew({ kind: "promoter", contact_email: "c@d.co" })])).toContain("same person");
  });
  it("does not trust an enrollment nobody checked", () => {
    expect(triage(crew({ checks: null })).simple).toBe(false);
  });
  it("covers every job the portal marks as needing a certificate", () => {
    const s = readFileSync(join(__dirname, "../../public/portal.html"), "utf8");
    const marked = [...s.matchAll(/\{n:"([^"]+)",t:\d,rate:"[^"]*",cert:"([^"]+)"/g)].map(m => m[1]!);
    expect(marked.length).toBeGreaterThan(8);
    expect([...PROOF_JOBS].sort()).toEqual([...new Set(marked)].sort());
  });
});
