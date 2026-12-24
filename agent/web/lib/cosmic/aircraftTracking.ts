/** Live public aircraft as seen from where you stand. Nothing here is made up: no feed, no planes. */

import { geoToAltAz, type GeoPosition } from "./geoHorizon";
import type { AcRow } from "../aircraft";
import { identifyAircraft } from "../skyIdentity";
import { inferAircraftIconKind, type AircraftIconKind } from "./skyIcons";

export type AircraftReport = {
  icao24: string;
  callsign: string;
  latDeg: number;
  lonDeg: number;
  baroAltFt: number;
  headingDeg: number;
  gsKnots: number;
  verticalRateMps?: number;
  trail?: Array<{ latDeg: number; lonDeg: number; baroAltFt: number }>;
  depIata?: string;
  arrIata?: string;
  airlineIata?: string;
  aircraftIcao?: string;
  regNumber?: string;
  status?: string;
  updatedAt?: number;
};

export type AircraftTrack = {
  id: string;
  callsign: string;
  az: number;
  alt: number;
  rangeM: number;
  baroAltFt: number;
  headingDeg: number;
  gsKnots: number;
  iconKind: AircraftIconKind;
  trail: Array<{ az: number; alt: number }>;
  depIata?: string;
  arrIata?: string;
  airlineIata?: string;
  aircraftIcao?: string;
  regNumber?: string;
  status?: string;
  verticalRateMps?: number;
  updatedAt?: number;
  /** What it is and whose, from lib/skyIdentity. */
  what?: string;
  who?: string;
  model?: string;
  unidentified?: boolean;
  note?: string;
  flight?: string;
  latDeg?: number;
  lonDeg?: number;
};

function ftToM(ft: number): number {
  return ft * 0.3048;
}

export function aircraftReportToTrack(
  report: AircraftReport,
  observer: GeoPosition,
): AircraftTrack {
  const horizon = geoToAltAz(observer, {
    latDeg: report.latDeg,
    lonDeg: report.lonDeg,
    altM: ftToM(report.baroAltFt),
  });
  const trail = (report.trail ?? []).map(p =>
    geoToAltAz(observer, {
      latDeg: p.latDeg,
      lonDeg: p.lonDeg,
      altM: ftToM(p.baroAltFt),
    }),
  );
  return {
    id: `ac-${report.icao24}`,
    callsign: report.callsign.trim() || report.icao24.toUpperCase(),
    az: horizon.az,
    alt: horizon.alt,
    rangeM: horizon.rangeM,
    baroAltFt: report.baroAltFt,
    headingDeg: report.headingDeg,
    gsKnots: report.gsKnots,
    iconKind: inferAircraftIconKind(report.callsign, report.gsKnots, report.baroAltFt),
    trail: trail.map(t => ({ az: t.az, alt: t.alt })),
    depIata: report.depIata,
    arrIata: report.arrIata,
    airlineIata: report.airlineIata,
    aircraftIcao: report.aircraftIcao,
    regNumber: report.regNumber,
    status: report.status,
    verticalRateMps: report.verticalRateMps,
    updatedAt: report.updatedAt,
  };
}

export function computeAircraftTracks(
  reports: AircraftReport[],
  observer: GeoPosition,
): AircraftTrack[] {
  return reports.map(r => aircraftReportToTrack(r, observer));
}

/** One public ADS-B row (lib/aircraft) as seen from where you stand. */
export function aircraftRowToTrack(r: AcRow, observer: GeoPosition): AircraftTrack {
  const id = identifyAircraft(r);
  const track = aircraftReportToTrack(
    { icao24: r[0], callsign: r[1] || r[2] || r[0], latDeg: r[4], lonDeg: r[5], baroAltFt: r[6], headingDeg: Math.max(0, r[8]), gsKnots: r[7], verticalRateMps: r[9] * 0.00508, regNumber: r[2] || undefined, aircraftIcao: r[3] || undefined },
    observer,
  );
  return {
    ...track,
    iconKind: id.thing === "helicopter" || id.thing === "drone" ? "helicopter" : id.what.startsWith("Light") || id.thing === "glider" ? "prop" : track.iconKind === "helicopter" ? "prop" : track.iconKind,
    what: id.what,
    who: id.who ?? undefined,
    model: r[13] || undefined,
    unidentified: id.unidentified || undefined,
    note: id.note,
    flight: r[1] || undefined,
    latDeg: r[4],
    lonDeg: r[5],
  };
}
