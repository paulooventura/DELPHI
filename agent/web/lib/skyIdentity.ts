/**
 * What is that, and whose is it? (Paulo, Dec 24 2026: "my mom is coming to visit, I see the flight, but what is the
 * airline?") Plain names for aircraft and for objects in orbit, from public broadcasts and public catalogs only.
 * When the public data can't say, we say "unidentified"; nothing is guessed as fact.
 */
import type { AcRow } from "./aircraft";

/** ICAO three-letter airline codes, the start of a flight's callsign. */
const AIRLINES =
  "AAL American Airlines|DAL Delta Air Lines|UAL United Airlines|SWA Southwest Airlines|JBU JetBlue|ASA Alaska Airlines|NKS Spirit Airlines|FFT Frontier Airlines|AAY Allegiant Air|HAL Hawaiian Airlines|SCX Sun Country Airlines|MXY Breeze Airways|VXP Avelo Airlines|SKW SkyWest Airlines|RPA Republic Airways|ENY Envoy Air (American Eagle)|JIA PSA Airlines (American Eagle)|PDT Piedmont Airlines (American Eagle)|EDV Endeavor Air (Delta Connection)|GJS GoJet Airlines|ASH Mesa Airlines|CPZ Compass Airlines|QXE Horizon Air|AWI Air Wisconsin|UCA CommuteAir|JSX JSX|SIL Silver Airways|KAP Cape Air|EJA NetJets|LXJ Flexjet|XOJ XOJET|WUP Wheels Up|FDX FedEx|UPS UPS Airlines|GTI Atlas Air|ABX ABX Air|ATN Air Transport International|CKS Kalitta Air|NCR National Airlines|WGN Western Global|CLX Cargolux|DHK DHL Air UK|BCS DHL (European Air Transport)|DHL DHL|BOX AeroLogic|MPH Martinair|GEC Lufthansa Cargo|ACA Air Canada|JZA Jazz (Air Canada Express)|ROU Air Canada Rouge|WJA WestJet|WEN WestJet Encore|POE Porter Airlines|FLE Flair Airlines|TSC Air Transat|AMX Aeroméxico|SLI Aeroméxico Connect|VOI Volaris|VIV Viva Aerobus|CMP Copa Airlines|AVA Avianca|LAN LATAM|TAM LATAM Brasil|GLO GOL|AZU Azul|ARG Aerolíneas Argentinas|SKU Sky Airline|JAT JetSMART|ONE Avianca Brasil|PTB VoePass|BAW British Airways|SHT British Airways Shuttle|CFE BA CityFlyer|VIR Virgin Atlantic|EZY easyJet|EJU easyJet Europe|EZS easyJet Switzerland|RYR Ryanair|RUK Ryanair UK|EXS Jet2|TOM TUI Airways|TUI TUI fly|LOG Loganair|EIN Aer Lingus|DLH Lufthansa|CLH Lufthansa CityLine|EWG Eurowings|CFG Condor|AFR Air France|HOP Air France Hop|TVF Transavia France|TRA Transavia|KLM KLM|KLC KLM Cityhopper|BEL Brussels Airlines|SWR Swiss|EDW Edelweiss Air|AUA Austrian Airlines|SAS Scandinavian Airlines|NOZ Norwegian|NAX Norwegian|NSZ Norwegian|FIN Finnair|ICE Icelandair|FPY PLAY|IBE Iberia|IBS Iberia Express|ANE Iberia Regional (Air Nostrum)|VLG Vueling|AEA Air Europa|VOE Volotea|TAP TAP Air Portugal|RZO Azores Airlines|ITY ITA Airways|NOS Neos|AEE Aegean Airlines|OAL Olympic Air|THY Turkish Airlines|PGT Pegasus|LOT LOT Polish Airlines|WZZ Wizz Air|WUK Wizz Air UK|CSA Czech Airlines|ROT TAROM|BTI airBaltic|AFL Aeroflot|SBI S7 Airlines|UAE Emirates|ETD Etihad Airways|FDB flydubai|ABY Air Arabia|QTR Qatar Airways|SVA Saudia|FAD flyadeal|KNE flynas|KAC Kuwait Airways|GFA Gulf Air|OMA Oman Air|RJA Royal Jordanian|MEA Middle East Airlines|ELY El Al|MSR EgyptAir|RAM Royal Air Maroc|DAH Air Algérie|TAR Tunisair|ETH Ethiopian Airlines|KQA Kenya Airways|SAA South African Airways|SFR FlySafair|RWD RwandAir|AIC Air India|AXB Air India Express|IGO IndiGo|AKJ Akasa Air|SEJ SpiceJet|PIA Pakistan International|ALK SriLankan Airlines|RNA Nepal Airlines|BBC Biman Bangladesh|SIA Singapore Airlines|TGW Scoot|MAS Malaysia Airlines|AXM AirAsia|THA Thai Airways|AIQ Thai AirAsia|HVN Vietnam Airlines|VJC VietJet Air|GIA Garuda Indonesia|LNI Lion Air|PAL Philippine Airlines|CEB Cebu Pacific|CPA Cathay Pacific|HKE HK Express|EVA EVA Air|CAL China Airlines|SJX Starlux|CCA Air China|CES China Eastern|CSN China Southern|CHH Hainan Airlines|CSC Sichuan Airlines|CXA XiamenAir|CQH Spring Airlines|JAL Japan Airlines|ANA All Nippon Airways|APJ Peach|SKY Skymark|KAL Korean Air|AAR Asiana Airlines|JJA Jeju Air|TWB T'way Air|JNA Jin Air|QFA Qantas|JST Jetstar|VOZ Virgin Australia|ANZ Air New Zealand|FJI Fiji Airways|NWK Network Aviation";
const AIRLINE = new Map(AIRLINES.split("|").map(s => [s.slice(0, 3), s.slice(4)]));
const PUBLIC_CALLS: Array<[RegExp, string]> = [
  [/^RCH\d/, "US Air Force airlift (Reach)"],
  [/^(CNV)\d/, "US Navy"],
  [/^(PAT)\d/, "US Army"],
  [/^(NASA)\d/, "NASA"],
  [/^C\d{4}$/, "US Coast Guard"],
  [/^(LIFE|LN|MEDEVAC|MEDIC|REACH|AIRMED|CARE|MERCY|STAR)\d*/, "Medical flight"],
  [/^(CAP)\d/, "Civil Air Patrol"],
  [/^GOODYR|^WINGFT/, "Goodyear Blimp"],
];

export function airlineOf(callsign: string): string | null {
  const cs = callsign.trim().toUpperCase();
  if (/^[A-Z]{3}\d[A-Z0-9]*$/.test(cs)) {
    const a = AIRLINE.get(cs.slice(0, 3));
    if (a) return a;
  }
  for (const [re, who] of PUBLIC_CALLS) if (re.test(cs)) return who;
  return null;
}

const HELI = /^(A109|A119|A139|A149|A169|A189|ALO[23]|AS3[235]|AS50|AS55|AS65|B06|B06T|B105|B12[25]|B2[1-3]2|B214|B222|B230|B4[0-2][0279]|B429|B47G|B505|BK17|CH47|CH53|EC[1-7][0-9]|EC20|EC25|EC30|EC35|EC45|EC55|EC75|EH10|EN28|EN48|EXPL|G2CA|GAZL|H12[05]|H13[05]|H145|H160|H269|H47|H5\d|H6\d|H64|H72|HUCO|KA\d\d|KMAX|LAMA|LYNX|MD52|MD60|MI\d+|NH90|PUMA|R22|R44|R66|S6[14]|S65|S76|S92|TIGR|UH1|V22)$/;
const DRONE = /^(Q\d{1,2}|MQ\d|RQ\d|HRON|HERN|HRMS|ORBT|BYRK|DRON|SHAD|TB2|ZPHR)$/;

export type SkyThing = "plane" | "helicopter" | "drone" | "balloon" | "glider" | "ground" | "unknown";
export type AircraftIdentity = {
  thing: SkyThing;
  /** "Helicopter", "Passenger or cargo jet", "Drone". */
  what: string;
  /** Airline, service or operator; null when the public data has none. */
  who: string | null;
  /** True when it broadcasts a position but nothing that says what it is. */
  unidentified: boolean;
  note?: string;
};

/** From one public ADS-B row. `flags`: 1 military, 2 on the ground, 4 asked not to be tracked by name. */
export function identifyAircraft(r: AcRow): AircraftIdentity {
  const [, callsign, reg, type, , , alt, gs, , , cat, , flags, desc, op] = r;
  const t = type.toUpperCase();
  let thing: SkyThing = "plane";
  let what = "Airplane";
  if (cat === "B6" || DRONE.test(t)) [thing, what] = ["drone", "Drone"];
  else if (cat === "A7" || HELI.test(t) || /helicopter/i.test(desc)) [thing, what] = ["helicopter", "Helicopter"];
  else if (cat === "B2" || t === "BALL" || t === "SHIP") [thing, what] = ["balloon", t === "SHIP" ? "Airship" : "Balloon or airship"];
  else if (cat === "B1" || t === "GLID") [thing, what] = ["glider", "Glider"];
  else if (cat === "B4" || t === "ULAC") what = "Ultralight";
  else if (cat[0] === "C" || t === "GND" || t === "TWR") [thing, what] = ["ground", "Airport vehicle or beacon"];
  else if (cat === "A5") what = "Wide-body jet";
  else if (cat === "A3" || cat === "A4") what = "Airliner-size jet";
  else if (cat === "A2") what = "Small jet or turboprop";
  else if (cat === "A1") what = "Light airplane";
  const known = !!(t || desc || reg || (cat && cat !== "A0" && cat !== "B0"));
  if (!known && !airlineOf(callsign)) {
    return { thing: "unknown", what: "Unidentified", who: null, unidentified: true, note: `It broadcasts a position${callsign ? ` and the name ${callsign}` : ""}, but no type or registration in the public data${alt > 60_000 ? ", and it is very high" : gs > 750 ? ", and it is very fast" : ""}.` };
  }
  if (flags & 4) return { thing, what, who: "Private", unidentified: false, note: "The owner asked not to be tracked by name, so the name isn't shown." };
  const who = airlineOf(callsign) ?? (op || null);
  return { thing, what: flags & 1 ? `${what} · military` : what, who, unidentified: false };
}

/* ── orbit ── */

/** CelesTrak SATCAT source codes (celestrak.org/satcat/sources.php). */
const OWNERS =
  "AB Arabsat|ABS Asia Broadcast Satellite|AC AsiaSat|ALG Algeria|ANG Angola|ARGN Argentina|ASRA Austria|AUS Australia|AZER Azerbaijan|BEL Belgium|BELA Belarus|BERM Bermuda|BGD Bangladesh|BHUT Bhutan|BOL Bolivia|BRAZ Brazil|BUL Bulgaria|CA Canada|CHBZ China and Brazil|CHLE Chile|CIS Russia (or the former Soviet Union)|COL Colombia|CZCH Czechia|DEN Denmark|ECU Ecuador|EGYP Egypt|ESA European Space Agency|EST Estonia|ETH Ethiopia|EUME EUMETSAT, Europe's weather satellites|EUTE Eutelsat|FGER France and Germany|FIN Finland|FR France|FRIT France and Italy|GER Germany|GLOB Globalstar|GREC Greece|HUN Hungary|IM Inmarsat|IND India|INDO Indonesia|IRAN Iran|IRAQ Iraq|IRID Iridium|ISRA Israel|ISS International Space Station partners|IT Italy|ITSO Intelsat|JPN Japan|KAZ Kazakhstan|KEN Kenya|LAOS Laos|LTU Lithuania|LUXE Luxembourg|MA Morocco|MALA Malaysia|MEX Mexico|MNG Mongolia|NATO NATO|NETH Netherlands|NICO New ICO|NIG Nigeria|NKOR North Korea|NOR Norway|NZ New Zealand|O3B O3b Networks (SES)|ORB Orbcomm|PAKI Pakistan|PERU Peru|POL Poland|POR Portugal|PRC China|PRES China and ESA|QAT Qatar|RASC RascomStar|ROC Taiwan|ROM Romania|RP Philippines|RWA Rwanda|SAFR South Africa|SAUD Saudi Arabia|SEAL Sea Launch|SES SES|SGJP Singapore and Japan|SING Singapore|SKOR South Korea|SPN Spain|STCT Singapore and Taiwan|SVN Slovenia|SWED Sweden|SWTZ Switzerland|TBD not yet determined|THAI Thailand|TMMC Turkmenistan and Monaco|TUN Tunisia|TURK Türkiye|UAE United Arab Emirates|UK United Kingdom|UKR Ukraine|UNK unknown|URY Uruguay|US United States|USBZ United States and Brazil|VAT Vatican City|VENZ Venezuela|VTNM Vietnam";
const OWNER = new Map(OWNERS.split("|").map(s => [s.slice(0, s.indexOf(" ")), s.slice(s.indexOf(" ") + 1)]));

const OPERATORS: Array<[RegExp, string, string]> = [
  [/^STARLINK/, "SpaceX", "Internet"], [/^STARSHIELD|^USA \d/, "US government", "Not public"], [/^ONEWEB/, "Eutelsat OneWeb", "Internet"], [/^KUIPER|^AMAZON LEO|^LEO-/, "Amazon", "Internet"],
  [/^QIANFAN/, "Shanghai Spacecom (Qianfan)", "Internet"], [/^HULIANWANG/, "China SatNet (Guowang)", "Internet"], [/^IRIDIUM/, "Iridium", "Satellite phones"], [/^GLOBALSTAR/, "Globalstar", "Satellite phones"], [/^ORBCOMM/, "Orbcomm", "Tracking and messages"],
  [/^ISS|^ZARYA|^NAUKA/, "NASA, Roscosmos, ESA, JAXA and CSA", "People live and work here"], [/^CSS|^TIANHE|^WENTIAN|^MENGTIAN|^SHENZHOU|^TIANZHOU/, "China Manned Space Agency", "Space station"], [/^CREW DRAGON|^DRAGON/, "SpaceX", "Carries people or cargo"], [/^SOYUZ|^PROGRESS/, "Roscosmos", "Carries people or cargo"], [/^CYGNUS/, "Northrop Grumman", "Cargo"],
  [/^HST/, "NASA and ESA", "Hubble Space Telescope"], [/^NAVSTAR|^GPS/, "US Space Force", "GPS navigation"], [/GLONASS/, "Russia", "Navigation"], [/^GSAT\d{4}|GALILEO/, "European Union", "Galileo navigation"], [/^BEIDOU/, "China", "BeiDou navigation"],
  [/^GOES|^NOAA|^JPSS|^SUOMI/, "NOAA and NASA", "Weather"], [/^METEOSAT|^METOP|^MSG/, "EUMETSAT", "Weather"], [/^HIMAWARI/, "Japan Meteorological Agency", "Weather"], [/^LANDSAT/, "NASA and USGS", "Pictures of Earth"], [/^SENTINEL/, "ESA (Copernicus)", "Pictures of Earth"],
  [/^FLOCK|^DOVE|^SKYSAT|^PELICAN/, "Planet Labs", "Pictures of Earth"], [/^LEMUR/, "Spire Global", "Weather and ship tracking"], [/^ICEYE/, "ICEYE", "Radar pictures"], [/^CAPELLA/, "Capella Space", "Radar pictures"], [/^UMBRA/, "Umbra", "Radar pictures"], [/^WORLDVIEW|^GEOEYE|^LEGION/, "Vantor (formerly Maxar)", "Pictures of Earth"], [/^BLUEBIRD|^BLUEWALKER/, "AST SpaceMobile", "Phone service from space"],
  [/^INTELSAT|^GALAXY \d/, "Intelsat (SES)", "TV and data"], [/^SES|^ASTRA|^AMC|^O3B/, "SES", "TV and data"], [/^EUTELSAT|^HOTBIRD/, "Eutelsat", "TV and data"], [/^DIRECTV/, "DirecTV", "TV"], [/^ECHOSTAR/, "EchoStar", "TV and data"], [/^SXM|^SIRIUS|^XM-/, "SiriusXM", "Radio"], [/^VIASAT/, "Viasat", "Internet"], [/^TDRS/, "NASA", "Links other spacecraft to Earth"],
];

export type OrbitIdentity = { what: string; who: string | null; job: string | null; unidentified: boolean; launched?: string; from: "catalog" | "name" };

export type SatcatRow = { OBJECT_NAME?: string; OBJECT_TYPE?: string; OPS_STATUS_CODE?: string | null; OWNER?: string; LAUNCH_DATE?: string; LAUNCH_SITE?: string };

const STATUS: Record<string, string> = { "+": "working", P: "partly working", B: "on standby", S: "spare", X: "extended mission", "-": "no longer working", D: "came down" };

export function identifyOrbit(name: string, row?: SatcatRow | null, debrisGroup = false): OrbitIdentity {
  const n = name.toUpperCase().trim();
  const op = OPERATORS.find(([re]) => re.test(n));
  const type = row?.OBJECT_TYPE?.toUpperCase();
  const piece = debrisGroup || /\bDEB\b/.test(n);
  const rocket = /\bR\/B\b/.test(n);
  const lost = type === "UNK" || /^(UNKNOWN|OBJECT [A-Z]+$|TBA)/.test(n);
  const status = row?.OPS_STATUS_CODE ? STATUS[row.OPS_STATUS_CODE] : undefined;
  let what = "Satellite";
  if (type === "DEB" || (!type && piece)) what = "Debris · a broken piece";
  else if (type === "R/B" || (!type && rocket)) what = "Rocket body · a used-up stage";
  else if (lost) what = "Unidentified object";
  else if (status) what = `Satellite · ${status}`;
  const country = row?.OWNER ? (OWNER.get(row.OWNER) ?? row.OWNER) : null;
  const dead = what[0] === "D" || what[0] === "R";
  const who = op && !dead ? (country && !op[1].includes(country) && country.length < 30 && row?.OWNER !== "ISS" ? `${op[1]} · ${country}` : op[1]) : country;
  return { what, who, job: op && !dead ? op[2] : null, unidentified: lost, launched: row?.LAUNCH_DATE, from: row ? "catalog" : "name" };
}

const satcat = new Map<number, SatcatRow | null | "loading">();
/** The public catalog's entry for one object: asked once, when its card opens. Undefined while it loads. */
export function satcatFor(norad: number, base: string, then: () => void): SatcatRow | null | undefined {
  const hit = satcat.get(norad);
  if (hit === "loading") return undefined;
  if (hit !== undefined) return hit;
  satcat.set(norad, "loading");
  fetch(`${base}/api/satcat/${norad}`)
    .then(r => (r.ok ? (r.json() as Promise<{ row: SatcatRow | null }>) : { row: null }))
    .then(j => satcat.set(norad, j.row))
    .catch(() => satcat.set(norad, null))
    .finally(then);
  return undefined;
}

export function orbitRows(id: OrbitIdentity, loading = false): Array<[string, string]> {
  const rows: Array<[string, string]> = [["What it is", id.what], ["Whose", loading && !id.who ? "looking it up…" : (id.who ?? "not in the public catalog")]];
  if (id.job) rows.push(["What it does", id.job]);
  if (id.unidentified) rows.push(["Unidentified", "tracked in orbit, but the public catalog doesn't say what it is"]);
  return rows;
}
