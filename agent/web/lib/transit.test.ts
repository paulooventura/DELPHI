import { describe, expect, it } from "vitest";
import { modeOf, readGtfsVehicles, sourcesIn } from "./transit";

const str = (f: number, b: Uint8Array | string) => {
  const d = typeof b === "string" ? new TextEncoder().encode(b) : b;
  return Uint8Array.from([(f << 3) | 2, d.length, ...d]);
};
const flt = (f: number, v: number) => Uint8Array.from([(f << 3) | 5, ...new Uint8Array(new Float32Array([v]).buffer)]);
const cat = (...p: Uint8Array[]) => Uint8Array.from(p.flatMap(x => [...x]));

describe("public transport positions", () => {
  it("reads a GTFS-realtime vehicle and skips what it doesn't know", () => {
    const pos = cat(flt(1, 36.1627), flt(2, -86.7816), flt(3, 90), flt(5, 10));
    const vehicle = cat(str(1, cat(str(1, "trip"), str(5, "55"))), str(2, pos), Uint8Array.from([5 << 3, 200, 1]));
    const feed = cat(str(1, str(1, "2.0")), str(2, cat(str(1, "bus-7"), str(4, vehicle))));
    expect(readGtfsVehicles(feed)).toEqual([[-86.7816, 36.1627, "bus-7", "55", 90, 36, ""]]);
    expect(() => readGtfsVehicles(feed.slice(0, 30))).toThrow();
  });
  it("tells a bus from a train by its line", () => {
    expect([modeOf("wego", "52"), modeOf("wego", "90"), modeOf("mbta", "Orange"), modeOf("mbta", "Green-B"), modeOf("rtd", "A"), modeOf("msp", "901")]).toEqual(["bus", "train", "metro", "tram", "train", "tram"]);
  });
  it("asks only the operators in view", () => {
    expect(sourcesIn([-87, 36, -86.5, 36.3]).map(s => s.id)).toEqual(["wego"]);
    expect(sourcesIn([0, 0, 1, 1])).toEqual([]);
  });
});
