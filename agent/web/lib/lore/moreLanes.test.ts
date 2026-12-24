import { describe, expect, it } from "vitest";
import { ALL_ORRERY_LANE_IDS, computeOrreryState } from "./orreryLanes";
import { MORE_LANE_IDS, computeMoreLanes } from "./moreLanes";

const at = (iso: string, y: number, m: number, d: number, frac = 0.5) => computeMoreLanes({ date: new Date(iso), lat: 36.16, lon: -86.78, zone: "UTC", y, m, d, dayFrac: frac });
const label = (iso: string, y: number, m: number, d: number, id: Parameters<ReturnType<typeof at>["get"]>[0]) => at(iso, y, m, d).get(id)!.activeLabel;

describe("the added cycles", () => {
  it("agree with known dates", () => {
    // Long Count 13.0.0.0.0 fell on 4 Ajaw 3 K'ank'in, lord G9
    expect(label("2012-12-21T12:00Z", 2012, 12, 21, "haab")).toBe("3 K'ank'in");
    expect(label("2012-12-21T12:00Z", 2012, 12, 21, "night-lord")).toBe("G9");
    expect(label("2012-12-21T12:00Z", 2012, 12, 21, "katun")).toBe("K'atun 0");
    // January 7 2000 was a jiǎzǐ day; 2026 is the Fire Horse, from early February
    expect(label("2000-01-07T12:00Z", 2000, 1, 7, "stem-day")).toBe("Jiǎzǐ");
    expect(label("2026-06-01T12:00Z", 2026, 6, 1, "stem-year")).toBe("Fire Horse");
    expect(label("2026-01-20T12:00Z", 2026, 1, 20, "stem-year")).toBe("Wood Snake");
    expect(label("2026-12-24T12:00Z", 2026, 12, 24, "solar-term")).toBe("Winter solstice");
    expect(label("2026-12-24T12:00Z", 2026, 12, 24, "sabbat")).toBe("Winter solstice");
    expect(label("2026-12-24T04:00Z", 2026, 12, 24, "tithi")).toMatch(/Full Moon|Pratipadā/);
    expect(label("2020-12-21T12:00Z", 2020, 12, 21, "jupiter")).toBe("Aquarius");
    expect(label("2020-12-21T12:00Z", 2020, 12, 21, "saturn")).toBe("Aquarius");
    // the total eclipse of August 12 2026
    expect(label("2026-08-12T17:00Z", 2026, 8, 12, "eclipse")).toBe("Eclipse season");
    // the third year of an Olympiad is Delphi's
    expect(label("2027-08-20T12:00Z", 2027, 8, 20, "olympiad")).toMatch(/^Pythia · Delphi/);
    expect(label("2026-12-24T12:00Z", 2026, 12, 24, "metonic")).toBe("Year 13");
  });
  it("read the living calendars", () => {
    expect(label("2026-03-21T12:00Z", 2026, 3, 21, "persian")).toMatch(/^1 Farvardin/);
    expect(label("2026-02-17T12:00Z", 2026, 2, 17, "chinese-month")).toMatch(/^1 First month/);
    expect(label("2026-09-12T12:00Z", 2026, 9, 12, "hebrew")).toMatch(/^1 Tishri/);
    expect(label("2026-02-18T12:00Z", 2026, 2, 18, "hijri")).toMatch(/^1 Ramadan/);
  });
  it("run smoothly and are all in the picker", () => {
    const { lanes } = computeOrreryState(new Date("2026-12-24T18:00Z"), 36.16, -86.78);
    const ids = lanes.map(l => l.id);
    for (const id of MORE_LANE_IDS) {
      expect(ids).toContain(id);
      expect(ALL_ORRERY_LANE_IDS).toContain(id);
      const l = lanes.find(x => x.id === id)!;
      expect(l.progress).toBeGreaterThanOrEqual(0);
      expect(l.progress).toBeLessThan(1);
      expect(l.origin && l.usedSince && l.curious && l.lore).toBeTruthy();
    }
  });
});
