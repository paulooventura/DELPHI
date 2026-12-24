import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cellBounds, parseAircraft, type AcRow } from "./aircraft";
import { airlineOf, identifyAircraft, identifyOrbit, orbitRows } from "./skyIdentity";
import { compactCurrents, compactGauges, currentAt, drainLabel, earthRamp, gaugeBox, reliefHeight, traceCurrents } from "./earthLayers";
import { pinTransform, type SkyFigure } from "./constellationSky";
import { daysInMonth, momentLabel, momentToMs, msToMoment } from "../components/onyx/GemDate";

const row = (p: Partial<Record<"cs" | "reg" | "type" | "cat" | "desc" | "op", string>> & { flags?: number }): AcRow => ["a1b2c3", p.cs ?? "", p.reg ?? "", p.type ?? "", 36, -86, 30000, 400, 90, 0, p.cat ?? "", "", p.flags ?? 0, p.desc ?? "", p.op ?? ""];

describe("whose plane is that", () => {
  it("names the airline from the flight", () => {
    expect(airlineOf("DAL412")).toBe("Delta Air Lines");
    expect(airlineOf("TAM8086 ")).toBe("LATAM Brasil");
    expect(airlineOf("N172SP")).toBeNull();
    expect(identifyAircraft(row({ cs: "AZU8704", type: "A339", cat: "A5" }))).toMatchObject({ who: "Azul", what: "Wide-body jet", unidentified: false });
  });
  it("tells helicopters, drones and balloons apart", () => {
    expect(identifyAircraft(row({ type: "EC35", reg: "N911VU" })).thing).toBe("helicopter");
    expect(identifyAircraft(row({ cat: "B6" })).thing).toBe("drone");
    expect(identifyAircraft(row({ cat: "B2" })).thing).toBe("balloon");
  });
  it("says unidentified only when the broadcast says nothing", () => {
    expect(identifyAircraft(row({})).unidentified).toBe(true);
    expect(identifyAircraft(row({ reg: "N1" })).unidentified).toBe(false);
  });
  it("keeps the name out when the owner asked the FAA for privacy", () => {
    const b = cellBounds({ row: 25, col: 0 });
    const [r] = parseAircraft({ ac: [{ hex: "abc", lat: b.lat, lon: b.lon, alt_baro: 9000, r: "N1XX", ownOp: "Somebody", t: "GLF6", dbFlags: 8 }] }, b);
    expect(r![2]).toBe("");
    expect(r![14]).toBe("");
    expect(identifyAircraft(r!).who).toBe("Private");
  });
});

describe("whose satellite is that", () => {
  it("reads the public catalog", () => {
    expect(identifyOrbit("STARLINK-1007", { OBJECT_TYPE: "PAY", OWNER: "US", OPS_STATUS_CODE: "+" })).toMatchObject({ what: "Satellite · working", who: "SpaceX · United States" });
    expect(identifyOrbit("CZ-4B DEB", { OBJECT_TYPE: "DEB", OWNER: "PRC" })).toMatchObject({ who: "China" });
    expect(identifyOrbit("CZ-4B R/B", { OBJECT_TYPE: "R/B", OWNER: "PRC" }).what).toMatch(/^Rocket body/);
    expect(identifyOrbit("OBJECT A", { OBJECT_TYPE: "UNK", OWNER: "TBD" }).unidentified).toBe(true);
  });
  it("falls back to the name, and never invents an owner", () => {
    expect(identifyOrbit("COSMOS 2251 DEB", null).what).toMatch(/^Debris/);
    expect(orbitRows(identifyOrbit("SOMETHING 9", null))[1]).toEqual(["Whose", "not in the public catalog"]);
  });
});

describe("the deeper Earth map", () => {
  it("keeps its color ramps in strict order at every water level", () => {
    for (const land of [true, false])
      for (const sea of [0, -5, -130, -1500, -4000, -10_900, -11_000]) {
        const stops = earthRamp(sea, land).slice(3).filter((_, i) => i % 2 === 0) as number[];
        expect(stops.length).toBeGreaterThan(1);
        for (let i = 1; i < stops.length; i++) expect(stops[i]!).toBeGreaterThan(stops[i - 1]!);
      }
  });
  it("stretches mountains more from far away, and flattens at zero", () => {
    expect(reliefHeight(0, 3)).toBe(0);
    expect(reliefHeight(1, 12)).toBe(1);
    expect(reliefHeight(1, 3)).toBeGreaterThan(5);
    expect(drainLabel(-11_000)).toContain("Mariana");
  });
  it("traces water along the current and stops at land", () => {
    const rows: unknown[][] = [];
    for (let la = 60; la >= -60; la -= 2) for (let lo = -180; lo < 180; lo += 2) rows.push(["2026-12-20T00:00:00Z", la, lo, Math.abs(lo) < 10 ? null : 0.5, 0]);
    const g = compactCurrents({ table: { columnNames: ["time", "latitude", "longitude", "u_current", "v_current"], rows } }, "x");
    expect(currentAt(g, 0, 50)).toEqual([50, 0]);
    expect(currentAt(g, 0, 0)).toBeNull();
    const lines = traceCurrents(g);
    expect(lines.length).toBeGreaterThan(300);
    const c = (lines[0]!.geometry as GeoJSON.LineString).coordinates;
    expect(c[c.length - 1]![0]!).toBeGreaterThan(c[0]![0]!);
  });
  it("reads river gauges and asks politely", () => {
    const j = { value: { timeSeries: [{ sourceInfo: { siteName: "CUMBERLAND RIVER AT NASHVILLE, TN", siteCode: [{ value: "03431500" }], geoLocation: { geogLocation: { latitude: 36.16, longitude: -86.77 } } }, values: [{ value: [{ value: "18.0", dateTime: "a" }, { value: "18.4", dateTime: "b" }] }] }, { sourceInfo: { siteCode: [{ value: "2" }] }, values: [{ value: [{ value: "-999999" }] }] }] } };
    expect(compactGauges(j)).toEqual([[-86.77, 36.16, "Cumberland River at Nashville, TN", 18.4, "b", "03431500", 0.4]]);
    expect(gaugeBox(-87, 35.9, -86.4, 36.3)).toBe("-87,35.5,-86,36.5");
    expect(gaugeBox(-120, 20, -70, 50)).toBeNull();
  });
});

describe("constellations", () => {
  const figs = (JSON.parse(readFileSync("public/sky/constellations.json", "utf8")) as { figures: SkyFigure[] }).figures;
  it("has all 88, with every drawing on disk", () => {
    expect(figs.length).toBe(88);
    expect(new Set(figs.map(f => f.id)).size).toBe(88);
    for (const f of figs) if (f.art) expect(readFileSync(`public/sky/figures/${f.art.f}`).length).toBeGreaterThan(500);
  });
  it("pins a drawing exactly onto its three stars", () => {
    const src = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 10 }] as const;
    const dst = [{ x: 5, y: 5 }, { x: 5, y: 25 }, { x: -15, y: 5 }] as const;
    const [a, b, c, d, e, f] = pinTransform([...src], [...dst])!;
    src.forEach((p, i) => {
      expect(a * p.x + c * p.y + e).toBeCloseTo(dst[i]!.x, 9);
      expect(b * p.x + d * p.y + f).toBeCloseTo(dst[i]!.y, 9);
    });
  });
});

describe("the gem date picker", () => {
  it("knows its months, leap years and years before the common era", () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(1900, 2)).toBe(28);
    const m = { year: -11_999, month: 6, day: 21, hour: 5, minute: 30 };
    expect(msToMoment(momentToMs(m))).toEqual(m);
    expect(momentLabel(m)).toBe("21 June 12000 BCE · 05:30");
    expect(msToMoment(momentToMs({ year: 50, month: 2, day: 31, hour: 0, minute: 0 }))).toMatchObject({ year: 50, month: 2, day: 28 });
  });
});
