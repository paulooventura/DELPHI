import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SUBSTANCE_THEMES, SUBSTANCE_WORDS, editDistance, fold, portalSearch, readWordMap, type Findable } from "./portalSearch";

const html = readFileSync("public/portal.html", "utf8");
const from = html.indexOf('const DB={"materia"') + 9;
const db = JSON.parse(html.slice(from, html.indexOf("const {materia", from)).trim().replace(/;$/, ""));
const more = JSON.parse(readFileSync("public/adyton-more.js", "utf8").replace(/^[\s\S]*?= /, "").replace(/;\s*$/, ""));
type Row = { name: string; latin?: string; lineage?: string; measured?: string };
const pages: Findable[] = [...new Map([...db.medica, ...db.materia, ...more].map((d: Row) => [d.name, { key: d.name, name: d.name, latin: d.latin, group: d.lineage, more: d.measured }])).values()] as Findable[];
const scales: Findable[] = db.polarity.map((s: { n: number; levels: string[]; domain: string }) => ({ key: String(s.n), name: s.levels.join(" "), more: s.domain }));
const first = (q: string) => portalSearch("substances", q, pages)[0]?.name;

describe("search by what people mean", () => {
  it("finds scales for everyday words that no scale contains", () => {
    readWordMap(JSON.parse(readFileSync("public/mouseion-words.json", "utf8")));
    const top = (q: string) => portalSearch("scales", q, scales).slice(0, 4).map(s => s.name).join(" | ");
    expect(top("sleepy")).toMatch(/Sleep/);
    expect(top("tired")).toMatch(/Fatigue/);
    expect(top("headache")).toMatch(/Pain/);
    expect(top("jealous")).toMatch(/Love/);
    expect(top("sleepi")).toMatch(/Sleep/);
    for (const q of ["bored", "guitar", "mother", "football", "god", "teacher", "wedding", "breakup", "party", "ocean", "dog", "car"]) expect([q, portalSearch("scales", q, scales).length > 0]).toEqual([q, true]);
    expect(portalSearch("substances", "sleepy", pages).map(p => p.name)).toContain("Valerian");
  });
  it("finds the page behind street names, brands and other languages", () => {
    for (const [q, name] of [
      ["weed", "Cannabis"], ["maconha", "Cannabis"], ["420", "Cannabis"], ["shrooms", "Psilocybin mushrooms"], ["acid", "LSD"], ["molly", "Amphetamine / MDMA (class)"], ["xanax", "Benzodiazepines"], ["percs", "Oxycodone"],
      ["whippets", "Nitrous oxide"], ["bufotamine", "Bufotenin"], ["toad", "5-MeO-DMT (Sonoran Desert toad)"], ["pink cocaine", "Tusi (pink cocaine)"], ["tranq", "Xylazine"], ["cachaça", "Alcohol"], ["tylenol", "Acetaminophen"], ["vape", "Tobacco"], ["ibogaine", "Iboga"], ["zaza", "Tianeptine"],
    ] as const) expect([q, first(q)]).toEqual([q, name]);
  });
  it("forgives a slip of the finger", () => {
    expect(first("canabis")).toBe("Cannabis");
    expect(first("ketamin")).toBe("Ketamine");
    expect(first("fentynal")).toBe("Fentanyl");
  });
  it("stays precise: ice is not rice, and a named page keeps strangers out", () => {
    expect(first("ice")).toBe("Methamphetamine");
    expect(portalSearch("substances", "weed", pages).length).toBeLessThan(5);
    expect(portalSearch("substances", "zzzzqq", pages)).toEqual([]);
  });
  it("answers needs as well as names", () => {
    expect(portalSearch("substances", "sleep", pages).map(p => p.name)).toContain("Valerian");
    expect(portalSearch("substances", "overdose", pages).map(p => p.name)).toContain("Fentanyl");
  });
  it("reaches scales by neighbouring words", () => {
    for (const q of ["money", "anger", "temperature", "loneliness", "gravity"]) expect([q, portalSearch("scales", q, scales).length > 0]).toEqual([q, true]);
  });
  it("points every nickname and theme at a page that exists", () => {
    const names = new Set(pages.map(p => fold(p.name)));
    const lost = [...Object.keys(SUBSTANCE_WORDS), ...SUBSTANCE_THEMES.flatMap(t => t[1])].filter(n => !names.has(fold(n)));
    expect(lost).toEqual([]);
  });
  it("counts swapped letters once", () => expect(editDistance("weed", "wede")).toBe(1));
});

describe("the added Adyton pages", () => {
  it("are complete and carry no doses", () => {
    expect(more.length).toBe(30);
    for (const m of more) {
      for (const k of ["name", "latin", "lineage", "band", "axis", "mechanism", "overshoot", "why_not", "interactions", "recognize", "respond", "test", "legal", "arc", "snapshot"]) expect([m.name, k, !!m[k]]).toEqual([m.name, k, true]);
      expect(m.axis).toMatch(/ ← → /);
      const text = JSON.stringify({ ...m, legal: "" });
      expect([m.name, /\d\s?(mg|mcg|µg|ug|ml|grams?|g)\b/i.test(text)]).toEqual([m.name, false]);
      expect([m.name, /911|Poison Control/.test(m.respond)]).toEqual([m.name, true]);
    }
  });
});
