import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { considered, MEDICINES, mix, tagsOf } from "./mix";
import { storyOf } from "./stories";

const html = readFileSync("public/portal.html", "utf8");
const line = html.slice(html.indexOf("const DB={")).split("\n")[0]!;
const DB = new Function(`${line}; return DB;`)() as { materia: { name: string }[]; medica: { name: string }[] };
const win: { PM_MORE_SUBSTANCES?: { name: string }[] } = {};
new Function("window", readFileSync("public/adyton-more.js", "utf8"))(win);
const NAMES = [...new Set([...DB.materia, ...DB.medica, ...win.PM_MORE_SUBSTANCES!].map(d => d.name))];

describe("the combination checker", () => {
  it("knows the pairs that kill", () => {
    for (const [a, b] of [["Heroin", "Benzodiazepines"], ["Oxycodone", "Alcohol"], ["GHB", "Alcohol"], ["Alcohol", "Benzodiazepines"], ["Cocaine", "Fentanyl"], ["Ayahuasca", "Amphetamine / MDMA (class)"], ["Ayahuasca", MEDICINES[0]], ["Amyl nitrite (poppers)", "Viagra, Cialis"], ["Foxglove", "Digoxin"], ["Iboga", "Methadone"], ["Kratom", "Fentanyl"], ["Datura", "Diphenhydramine (Benadryl)"], ["Syrian rue", "5-MeO-DMT (Sonoran Desert toad)"], ["Xylazine", "Fentanyl"], ["Z-drugs (sleeping pills)", "Alcohol"], ["Gabapentin and pregabalin", "Oxycodone"], ["7-OH (concentrated kratom)", "Alcohol"], ["Barbiturates", "Alcohol"], ["Tramadol", "Syrian rue"]] as const) {
      expect(mix(a, b).level, `${a} + ${b}`).toBe("deadly");
      expect(mix(b, a)).toEqual(mix(a, b));
    }
  });
  it("warns where it should and never calls anything safe", () => {
    expect(mix("Cocaine", "Alcohol").level).toBe("danger");
    expect(mix("St John's Wort", "Birth control pills").level).toBe("danger");
    expect(mix("Lithium", "Psilocybin mushrooms").level).toBe("danger");
    expect(mix("Poison hemlock", "Chamomile").title).toMatch(/poison/);
    expect(mix("Coffee", "Alcohol").level).toBe("care");
    expect(mix("Nutmeg", "Fly agaric").level).toBe("danger");
    expect(mix("Something new", "Tea").level).toBe("unknown");
    const quiet = mix("Peppermint", "Fennel");
    expect(quiet.level).toBe("quiet");
    expect(quiet.reasons[0]).toMatch(/not the same as safe/);
  });
  it("has considered every substance in the Adyton", () => {
    expect(NAMES.length).toBeGreaterThan(120);
    expect(NAMES.filter(n => !considered(n))).toEqual([]);
    expect(MEDICINES.filter(n => !tagsOf(n).size)).toEqual([]);
  });
  it("tells a story for every substance, with no amounts in it", () => {
    expect(NAMES.filter(n => !storyOf(n))).toEqual([]);
    for (const n of NAMES) expect(Object.values(storyOf(n)!).join(" "), n).not.toMatch(/\b\d+(\.\d+)?\s?(mg|milligrams?|µg|mcg|micrograms?|grams?|ml|drops)\b/i);
  });
});
