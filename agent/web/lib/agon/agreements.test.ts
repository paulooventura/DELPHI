import { describe, expect, it } from "vitest";
import { AGREEMENTS, AGREEMENTS_VERSION, bySlug, fingerprint, toPlainText } from "./agreements";
import { RULES, TERMS_VERSION } from "./rules";

describe("agreement templates", () => {
  it("has unique, url-safe slugs and a complete card for each", () => {
    const slugs = AGREEMENTS.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const a of AGREEMENTS) {
      expect(a.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      for (const f of [a.title, a.line, a.who, a.use]) expect(f.trim().length).toBeGreaterThan(8);
      expect(a.short.length).toBeGreaterThanOrEqual(2);
      expect(a.fill.length).toBeGreaterThanOrEqual(1);
      expect(a.clauses.length).toBeGreaterThanOrEqual(3);
      expect(a.sign.length).toBeGreaterThanOrEqual(1);
      expect(bySlug(a.slug)).toBe(a);
    }
    expect(bySlug("nope")).toBeUndefined();
  });

  it("keeps clause headings unique inside a template and square-bracket blanks balanced", () => {
    for (const a of AGREEMENTS) {
      const heads = a.clauses.map((c) => c.h);
      expect(new Set(heads).size, `${a.slug}: repeated clause heading`).toBe(heads.length);
      for (const c of a.clauses) {
        const open = (c.p.match(/\[/g) ?? []).length;
        const close = (c.p.match(/\]/g) ?? []).length;
        expect(open, `${a.slug} / ${c.h}: unbalanced [ ]`).toBe(close);
        expect(c.p, `${a.slug} / ${c.h}: empty blank`).not.toMatch(/\[\s*\]/);
        expect(c.p, `${a.slug} / ${c.h}: nested blank`).not.toMatch(/\[[^\]]*\[/);
      }
    }
  });

  it("says in every agreement between parties that Agon is not a party", () => {
    for (const slug of ["event-owner", "event-services", "crew-call", "venue-use", "backer-introduction", "mutual-nda", "endeavor-charter"]) {
      const text = toPlainText(bySlug(slug)!);
      expect(text, slug).toMatch(/Agon is not/);
    }
  });

  it("carries Paulo's approved money rules where money is handled", () => {
    const owner = toPlainText(bySlug("event-owner")!);
    expect(owner).toContain("I am responsible for this event. The crew get paid whatever happens, and any loss is mine.");
    expect(owner).toContain("72 hours");
    expect(owner).toMatch(/crew; venue/);
    const crew = toPlainText(bySlug("crew-call")!);
    expect(crew).toContain("72 hours");
    expect(crew).toMatch(/no-show/i);
    const backer = toPlainText(bySlug("backer-introduction")!);
    expect(backer).toMatch(/No share of any profit is promised/);
    expect(backer).toMatch(/not a promise of any return/);
    expect(backer).toContain("$1,000");
    expect(toPlainText(bySlug("endeavor-charter")!)).toMatch(/No return is promised to any funder/);
    // The same payout order is stated on the rules page.
    expect(RULES.pay.rules.join(" ")).toMatch(/crew first, then venue and fixed costs, then fees, then the backers' money back/);
  });

  it("never promises upside, a return or a guarantee of payment by Agon", () => {
    const all = AGREEMENTS.map(toPlainText).join("\n").toLowerCase();
    expect(all).not.toMatch(/guaranteed return|guarantees a return|will receive a share|agon guarantees|agon will pay/);
  });

  it("fills the table in a call sheet and the scale in the charter", () => {
    const sheet = bySlug("call-sheet")!;
    expect(sheet.table?.columns.length).toBeGreaterThanOrEqual(6);
    expect(sheet.table?.rows).toBeGreaterThanOrEqual(10);
    expect(bySlug("endeavor-charter")!.scale).toBe(true);
    expect(RULES.scale.length).toBeGreaterThanOrEqual(5);
  });

  it("makes a stable fingerprint that changes when the text changes", () => {
    const a = bySlug("crew-call")!;
    expect(fingerprint(a)).toMatch(/^[0-9a-f]{12}$/);
    expect(fingerprint(a)).toBe(fingerprint(a));
    const edited = { ...a, clauses: [...a.clauses.slice(0, -1), { ...a.clauses[a.clauses.length - 1], p: a.clauses[a.clauses.length - 1].p + " (edited)" }] };
    expect(fingerprint(edited)).not.toBe(fingerprint(a));
    expect(new Set(AGREEMENTS.map(fingerprint)).size).toBe(AGREEMENTS.length);
  });

  it("keeps one version, and every copied template says to have a lawyer read it", () => {
    expect(AGREEMENTS_VERSION).toBe(RULES.version);
    expect(TERMS_VERSION).toBe(RULES.version);
    expect(RULES.status).toMatch(/Draft/);
    expect(RULES.status).toMatch(/lawyer/i);
    for (const a of AGREEMENTS) expect(toPlainText(a)).toMatch(/have a lawyer read it before you sign/);
  });
});

describe("agon rules", () => {
  it("asks for pay to be set aside first, and never promises that anyone will be paid", () => {
    const today = RULES.today.rules.join(" ");
    expect(today).toMatch(/pay is set aside/);
    expect(today).toMatch(/does not promise/);
    for (const id of ["client", "promoter"] as const) expect(RULES.boxes[id].agree.join(" ")).toMatch(/pay is set aside/);
    expect(toPlainText(bySlug("event-owner")!)).toMatch(/money is set aside/);
  });

  it("gives a default for each kind of crew, and never offers a guard as a contractor", () => {
    const h = RULES.hiring;
    expect(new Set(h.presets.map((p) => p.id)).size).toBe(h.presets.length);
    for (const p of h.presets) for (const f of [p.roles, p.start, p.pay, p.check]) expect(f.length).toBeGreaterThan(3);
    expect(h.presets.find((p) => p.id === "security")!.start).not.toMatch(/contractor/i);
    expect(h.note).toMatch(/not a legal answer/);
  });

  it("covers every box and every involvement level with something to read", () => {
    for (const id of ["client", "venue", "promoter", "investor", "role"] as const) {
      const b = RULES.boxes[id];
      expect(b.label.length).toBeGreaterThan(2);
      expect(b.benefits.length).toBeGreaterThanOrEqual(2);
      expect(b.agree.length).toBeGreaterThanOrEqual(2);
    }
    expect(RULES.levels.length).toBeGreaterThanOrEqual(4);
    for (const l of RULES.levels) for (const f of [l.name, l.status, l.what, l.you, l.agon]) expect(f.length).toBeGreaterThan(3);
    expect(RULES.role.is.length).toBeGreaterThan(2);
    expect(RULES.role.isNot.join(" ")).toMatch(/employer/i);
    expect(RULES.pay.status).toMatch(/Planned, not active/);
    expect(RULES.disputes.length).toBeGreaterThanOrEqual(4);
  });
});
