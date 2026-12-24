import { describe, expect, it } from "vitest";
import { METEOR_SHOWERS, activeShowers, showerNights, showerNote, showerPeak } from "./meteorShowers";
import { METEOR_ID_BASE, planMeteorAlerts } from "./native/skyAlerts";

/** Peak nights the International Meteor Organization gives (first evening, UTC day, ±1). */
const IMO: Record<string, string> = {
  qua: "2027-01-03", lyr: "2027-04-23", eta: "2027-05-06", sda: "2027-07-31", cap: "2027-07-31", per: "2027-08-12",
  ori: "2026-10-21", sta: "2026-11-05", nta: "2026-11-12", leo: "2026-11-17", gem: "2026-12-14", urs: "2026-12-22",
};

describe("meteor showers", () => {
  it("peaks fall on the published nights", () => {
    for (const s of METEOR_SHOWERS) {
      const want = Date.parse(IMO[s.id]!);
      const got = showerPeak(s, Number(IMO[s.id]!.slice(0, 4))).getTime();
      expect(Math.abs(got - want) / 86400_000, `${s.id} ${new Date(got).toISOString()}`).toBeLessThan(1.6);
    }
  });
  it("knows what is active, across New Year too", () => {
    expect(activeShowers(new Date("2026-12-24T12:00Z")).map(a => a.shower.id)).toEqual(["urs"]);
    const ny = activeShowers(new Date("2026-12-30T12:00Z"));
    expect(ny[0]!.shower.id).toBe("qua");
    expect(showerNote(ny[0]!)).toMatch(/peak in [45] days/);
    expect(activeShowers(new Date("2027-01-05T12:00Z"))[0]!.days).toBeLessThan(0);
    expect(activeShowers(new Date("2027-03-01T12:00Z"))).toEqual([]);
  });
  it("plans an evening alert with the best hour, and skips what never rises", () => {
    const from = new Date("2026-12-24T12:00Z");
    const plan = planMeteorAlerts(from, 120, { lat: 36.16, lon: -86.78, label: "" });
    expect(plan[0]!.title).toMatch(/Quadrantids/);
    expect(plan[0]!.body).toMatch(/Best around/);
    expect(plan[0]!.id).toBe(METEOR_ID_BASE);
    expect(showerNights(from, 20, { lat: -60, lon: 0 })[0]!.best).toBeNull();
  });
});
