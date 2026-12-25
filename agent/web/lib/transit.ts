/**
 * Buses, trams, trains and ferries whose operators publish where they are (Paulo, Dec 24 2026). There is no public feed
 * of private cars, and there shouldn't be. Each source is open data; positions are read by our server and shared.
 */
export type Ride = [lon: number, lat: number, id: string, line: string, bearing: number | null, kmh: number | null, mode: "bus" | "tram" | "train" | "ferry" | "metro" | ""];
export type TransitSource = { id: string; name: string; /** west, south, east, north */ box: [number, number, number, number]; url: string; kind: "gtfs" | "entur" | "fintraffic" };

export const TRANSIT_SOURCES: TransitSource[] = [
  { id: "wego", name: "WeGo Public Transit, Nashville", box: [-87.6, 35.6, -86, 36.7], url: "http://transitdata.nashvillemta.org/TMGTFSRealTimeWebService/vehicle/vehiclepositions.pb", kind: "gtfs" },
  { id: "mbta", name: "MBTA, Boston", box: [-72.2, 41.2, -70, 43], url: "https://cdn.mbta.com/realtime/VehiclePositions.pb", kind: "gtfs" },
  { id: "rtd", name: "RTD, Denver", box: [-105.9, 39.2, -104.2, 40.5], url: "https://www.rtd-denver.com/files/gtfs-rt/VehiclePosition.pb", kind: "gtfs" },
  { id: "septa", name: "SEPTA, Philadelphia", box: [-76, 39.6, -74.6, 40.5], url: "https://www3.septa.org/gtfsrt/septa-pa-us/Vehicle/rtVehiclePosition.pb", kind: "gtfs" },
  { id: "msp", name: "Metro Transit, Minneapolis–St. Paul", box: [-94, 44.5, -92.6, 45.5], url: "https://svc.metrotransit.org/mtgtfs/vehiclepositions.pb", kind: "gtfs" },
  { id: "entur", name: "Entur, Norway (NLOD)", box: [4, 57.8, 31.5, 71.5], url: "https://api.entur.io/realtime/v2/vehicles/graphql", kind: "entur" },
  { id: "fi", name: "Fintraffic trains, Finland (CC BY 4.0)", box: [20, 59.6, 31.6, 68], url: "https://rata.digitraffic.fi/api/v1/train-locations/latest/", kind: "fintraffic" },
];

export type Box = [number, number, number, number];
export const sourcesIn = (b: Box): TransitSource[] => TRANSIT_SOURCES.filter(s => s.box[0] < b[2] && s.box[2] > b[0] && s.box[1] < b[3] && s.box[3] > b[1]);

/* ── GTFS-realtime, read by hand: only the few fields we draw ── */
class Reader {
  at = 0;
  constructor(private b: Uint8Array, private end = b.length) {}
  get more() {
    return this.at < this.end;
  }
  varint(): number {
    let x = 0;
    let mul = 1;
    for (let i = 0; i < 10; i++) {
      const c = this.b[this.at++];
      if (c === undefined) throw new Error("cut short");
      x += (c & 127) * mul;
      if (c < 128) return x;
      mul *= 128;
    }
    throw new Error("bad number");
  }
  bytes(): Uint8Array {
    const n = this.varint();
    if (this.at + n > this.end) throw new Error("cut short");
    const out = this.b.subarray(this.at, this.at + n);
    this.at += n;
    return out;
  }
  float(): number {
    const v = new DataView(this.b.buffer, this.b.byteOffset + this.at, 4).getFloat32(0, true);
    this.at += 4;
    return v;
  }
  skip(wire: number) {
    if (wire === 0) this.varint();
    else if (wire === 1) this.at += 8;
    else if (wire === 2) this.bytes();
    else if (wire === 5) this.at += 4;
    else throw new Error("bad field");
  }
}
function fields(b: Uint8Array, on: (field: number, wire: number, r: Reader) => boolean) {
  const r = new Reader(b);
  while (r.more) {
    const key = r.varint();
    const wire = key % 8;
    if (!on(Math.floor(key / 8), wire, r)) r.skip(wire);
  }
}
const text = new TextDecoder();
export function readGtfsVehicles(buf: Uint8Array): Ride[] {
  const out: Ride[] = [];
  fields(buf, (f, w, r) => {
    if (f !== 2 || w !== 2) return false;
    let id = "";
    let line = "";
    let lat = NaN;
    let lon = NaN;
    let bearing: number | null = null;
    let speed: number | null = null;
    fields(r.bytes(), (f2, w2, r2) => {
      if (f2 === 1 && w2 === 2) id = text.decode(r2.bytes());
      else if (f2 === 4 && w2 === 2)
        fields(r2.bytes(), (f3, w3, r3) => {
          if (w3 !== 2) return false;
          if (f3 === 1)
            fields(r3.bytes(), (f4, w4, r4) => {
              if (f4 !== 5 || w4 !== 2) return false;
              line = text.decode(r4.bytes());
              return true;
            });
          else if (f3 === 2)
            fields(r3.bytes(), (f4, w4, r4) => {
              if (w4 !== 5 || ![1, 2, 3, 5].includes(f4)) return false;
              const v = r4.float();
              if (f4 === 1) lat = v;
              else if (f4 === 2) lon = v;
              else if (f4 === 3) bearing = v;
              else speed = v;
              return true;
            });
          else return false;
          return true;
        });
      else return false;
      return true;
    });
    if (Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon)) out.push([round(lon), round(lat), id, line, bearing === null ? null : Math.round(bearing), speed ? Math.round(speed * 3.6) : null, ""]);
    return true;
  });
  return out;
}
/** The feeds rarely say what kind of vehicle it is; each operator's own line names do. */
export function modeOf(source: string, line: string): Ride[6] {
  const l = line.toUpperCase();
  if (source === "wego") return l === "90" || /STAR/.test(l) ? "train" : "bus"; // 90 is the WeGo Star commuter train
  if (source === "mbta") return /^(RED|ORANGE|BLUE)$/.test(l) ? "metro" : /^(GREEN|MATTAPAN)/.test(l) ? "tram" : /^CR-/.test(l) ? "train" : /^BOAT/.test(l) ? "ferry" : "bus";
  if (source === "rtd") return /^(A|B|G|N|113[BG]|117N)$/.test(l) ? "train" : /^(101[A-Z]?|103W|107R|[CDEFHLRW])$/.test(l) ? "tram" : "bus";
  if (source === "msp") return /^(901|902|991|992)$/.test(l) ? "tram" : l === "888" ? "train" : "bus";
  if (source === "septa") return /^(T[1-5]|D[12]|G1|10|11|13|15|34|36|101|102)$/.test(l) ? "tram" : /^(L1|B[123]|MFL|BSL|M1|NHSL)$/.test(l) ? "metro" : "bus";
  return "bus";
}
const round = (v: number) => Math.round(v * 1e5) / 1e5;

type Entur = { data?: { vehicles?: Array<{ vehicleId?: string; mode?: string; bearing?: number | null; speed?: number | null; line?: { publicCode?: string; lineName?: string }; location?: { latitude: number; longitude: number } }> } };
export function readEntur(j: Entur): Ride[] {
  const MODE: Record<string, Ride[6]> = { BUS: "bus", TRAM: "tram", RAIL: "train", METRO: "metro", FERRY: "ferry", COACH: "bus" };
  return (j.data?.vehicles ?? []).flatMap(v => (v.location ? [[round(v.location.longitude), round(v.location.latitude), v.vehicleId ?? "", v.line?.publicCode || v.line?.lineName || "", v.bearing ?? null, v.speed ? Math.round(v.speed * 3.6) : null, MODE[v.mode ?? ""] ?? ""] as Ride] : []));
}
export function readFintraffic(j: Array<{ trainNumber: number; speed?: number; location?: { coordinates?: [number, number] } }>): Ride[] {
  return j.flatMap(t => (t.location?.coordinates ? [[round(t.location.coordinates[0]), round(t.location.coordinates[1]), String(t.trainNumber), `Train ${t.trainNumber}`, null, t.speed ?? null, "train"] as Ride] : []));
}
export function enturQuery([w, s, e, n]: Box): string {
  return JSON.stringify({ query: `{vehicles(boundingBox:{minLat:${s},minLon:${w},maxLat:${n},maxLon:${e}}){vehicleId mode bearing speed line{publicCode lineName} location{latitude longitude}}}` });
}
export const inBox = (r: Ride, b: Box) => r[0] >= b[0] && r[0] <= b[2] && r[1] >= b[1] && r[1] <= b[3];
