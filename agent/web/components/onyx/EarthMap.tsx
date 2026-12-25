"use client";

/**
 * The orrery's deepest Earth level: a MapLibre world map (globe projection, OpenFreeMap tiles)
 * with live aircraft (adsb.lol via our own cached route), the named satellites' ground tracks
 * and footprints, GEBCO seafloor relief and NOAA charted wrecks. Loaded only when opened.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import maplibregl, { type GeoJSONSource, type Map as MlMap, type MapGeoJSONFeature } from "maplibre-gl";
import { API_BASE, apiUrl } from "../../lib/apiBase";
import { loadOfflineMapStyle } from "../../lib/offlineMapStyle";
import { TILE_CACHE_PROTOCOL, cacheableUrl, cachedTileLoad } from "../../lib/tileCache";

let tileProtocolAdded = false;
import "maplibre-gl/dist/maplibre-gl.css";
import {
  cellKey,
  cellsForView,
  deadReckon,
  altitudeLabel,
  haversineKm,
  routeCheck,
  type AcRow,
  type AircraftCell,
  type FlightRoute,
} from "../../lib/aircraft";
import { NIGHT_STEPS, fmtSolarTime, lightAt, nightBands, solarTimeHours, sublunarPoint, sunElevation } from "../../lib/daynight";
import { PHOTO_SOURCES, loadPhoto, photoAt } from "../../lib/earthPhotos";
import { TRANSIT_SOURCES, modeOf, type Ride } from "../../lib/transit";
import { DRAIN_MAX_M, drainLabel, earthRamp, gaugeBox, reliefHeight, traceCurrents, type CurrentGrid, type Gauge } from "../../lib/earthLayers";
import { identifyAircraft, identifyOrbit, orbitRows, satcatFor } from "../../lib/skyIdentity";
import type { EarthFeed } from "../../lib/earthFeeds";
import { ORBIT_CLASS_LABEL, RE_KM, measureSat, rowToOmm, temeToGeodetic, type GpRow } from "../../lib/orbits";
import { json2satrec, propagate, type SatRec } from "../../lib/sgp4";
import { watchUser } from "../../lib/userWatch";
import { AGES_MAX_MA, ICE_MAX_KA, clockDate, clockLabel, clockMs, clockState, isClockLive, setAges, setIce, subscribeClock } from "../../lib/cosmic/pneumaClock";
import { iceAgeLabel, seaLevelAt, seaLevelRamp } from "../../lib/cosmic/seaLevel";

/** Heights above and below the sea (Terrain Tiles on AWS, open data; seafloor from GEBCO and others). */
const TERRAIN_URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
/** Where the Ice ages slider opens: the Last Glacial Maximum. */
const ICE_START_KA = 21;
import { usePneumaClock } from "../../hooks/usePneumaClock";
import { PneumaWhen } from "./PneumaWhen";

/** Satellite orbit elements are good for a few days around today only. */
const SATS_KNOWN_MS = 72 * 3_600_000;

/** Ancient coastlines (Müller et al. 2019, baked by scripts/build-paleo-coastlines.mjs) every 10 Myr. */
const PALEO_STEP_MA = 10;
const PALEO_URL = (ma: number) => `/earth/paleo/muller2019/${ma}.json`;
const PALEO_LAYERS = ["paleo-ocean", "paleo-land-a", "paleo-edge-a", "paleo-land-b", "paleo-edge-b"];
/** The open ocean of deep time: drawn over today's map, under the old continents. */
const PALEO_OCEAN: GeoJSON.Feature[] = [-180, 0].map(x0 => ({
  type: "Feature",
  properties: {},
  geometry: { type: "Polygon", coordinates: [[[x0, -85], [x0 + 180, -85], [x0 + 180, 85], [x0, 85], [x0, -85]]] },
}));

/** "200 million years ago · Jurassic · Pangea breaking apart" */
function ageLabel(ma: number): string {
  const m = Math.round(ma);
  if (m === 0) return "Today's coastlines, as the model draws them";
  const period = m <= 2.6 ? "Quaternary" : m <= 23 ? "Neogene" : m <= 66 ? "Paleogene" : m <= 145 ? "Cretaceous" : m <= 201 ? "Jurassic" : "Triassic";
  const note =
    m >= 200
      ? "Pangea, one supercontinent"
      : m >= 160
        ? "Pangea breaking apart"
        : m >= 100
          ? "Laurasia and Gondwana drift apart"
          : m >= 64 && m <= 68
            ? "the asteroid ends the dinosaurs"
            : m >= 40 && m <= 50
              ? "India meets Asia"
              : "";
  return `${m} million years ago · ${period}${note ? ` · ${note}` : ""}`;
}

export type MapSat = { name: string; row: GpRow };

type LayerId =
  | "photos"
  | "roads"
  | "buildings"
  | "transit"
  | "relief"
  | "heights"
  | "currents"
  | "water"
  | "daynight"
  | "aircraft"
  | "satellites"
  | "seafloor"
  | "wrecks"
  | "quakes"
  | "aurora"
  | "clouds"
  | "rain"
  | "snow"
  | "lights";
const LAYERS: Array<{ id: LayerId; label: string }> = [
  { id: "photos", label: "Real photos" },
  { id: "roads", label: "Roads" },
  { id: "buildings", label: "Buildings" },
  { id: "transit", label: "Buses & trains" },
  { id: "relief", label: "3D ground" },
  { id: "heights", label: "Topography" },
  { id: "currents", label: "Ocean currents" },
  { id: "water", label: "River levels" },
  { id: "daynight", label: "Day & night" },
  { id: "aircraft", label: "Aircraft" },
  { id: "satellites", label: "Satellites" },
  { id: "quakes", label: "Earthquakes" },
  { id: "aurora", label: "Aurora" },
  { id: "clouds", label: "Clouds" },
  { id: "rain", label: "Rain" },
  { id: "snow", label: "Snow" },
  { id: "lights", label: "Night lights" },
  { id: "seafloor", label: "Seafloor" },
  { id: "wrecks", label: "Wrecks" },
];
/**
 * NASA GIBS imagery (NASA open data, free for any use with credit; tiles come straight from NASA).
 * Daily layers use yesterday (UTC): today's swaths are still filling in.
 */
const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
const gibsDay = () => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
const GIBS_LAYERS: Array<{ id: "clouds" | "rain" | "snow" | "lights"; tiles: () => string; maxzoom: number; opacity: number; tileSize?: number }> = [
  { id: "clouds", tiles: () => `${GIBS}/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${gibsDay()}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`, maxzoom: 9, opacity: 0.85 },
  { id: "snow", tiles: () => `${GIBS}/MODIS_Terra_NDSI_Snow_Cover/default/${gibsDay()}/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png`, maxzoom: 8, opacity: 0.8 },
  { id: "rain", tiles: () => `${GIBS}/IMERG_Precipitation_Rate/default/${gibsDay()}/GoogleMapsCompatible_Level6/{z}/{y}/{x}.png`, maxzoom: 6, opacity: 0.75 },
  { id: "lights", tiles: () => `${GIBS}/VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/{z}/{y}/{x}.png`, maxzoom: 8, opacity: 0.9, tileSize: 128 },
];

/** Public live layers (app/api/earth/[feed]): refreshed while the map is open. */
const FEED_EVERY_MS = 5 * 60_000;

type Plane = { row: AcRow; at: number; seen: number; trail: Array<[number, number, number]> };
type Sel =
  | { kind: "plane"; hex: string }
  | { kind: "sat"; norad: number }
  | { kind: "wreck"; i: number }
  | { kind: "sun" }
  | { kind: "moon" }
  | { kind: "quake"; i: number }
  | { kind: "gauge"; id: string }
  | { kind: "ride"; id: string };
/** Each night step's fill; stacked over every step, deep night ≈ 0.62. */
const NIGHT_STEP_OPACITY = 1 - Math.pow(0.58, 1 / NIGHT_STEPS.length);
const NIGHT_EVERY_MS = 60_000;
type WreckSet = { fetchedAt: string; source: string; cats: string[]; rows: Array<[number, number, number, number | null, number | null, string, number | null]> };
/** [label, value, dimmed]: dimmed rows are shown greyed as unsure. */
type CardRow = [string, string, boolean?];
type Card = { title: string; sub: string; rows: CardRow[] };

const STYLE_URL = "https://tiles.openfreemap.org/styles/dark";
const ODBL = "https://opendatacommons.org/licenses/odbl/1-0/";
const POLL_MS = 10_000;
/** Below this zoom a view spans too many cells to poll politely. */
const AIRCRAFT_MIN_ZOOM = 4.2;
const CLOSE_ZOOM = 1.25;
const TRAIL_MAX = 60;
const TRAIL_AGE_MS = 15 * 60_000;
const DROP_AFTER_MS = 75_000;
const FONT = ["Noto Sans Regular"];

const CATEGORY: Record<string, string> = {
  A1: "Light aircraft",
  A2: "Small aircraft",
  A3: "Large aircraft",
  A4: "Large, high wake (757)",
  A5: "Heavy aircraft",
  A6: "High performance",
  A7: "Helicopter",
  B1: "Glider",
  B2: "Balloon or airship",
  B3: "Parachutist",
  B4: "Ultralight",
  B6: "Drone",
  B7: "Space vehicle",
  C1: "Emergency vehicle",
  C2: "Service vehicle",
  C3: "Ground obstacle",
};
const WATLEV = ["", "partly submerged", "always dry", "always under water", "covers and uncovers", "awash", "subject to flooding", "floating"];

const fmtInt = (n: number) => Math.round(n).toLocaleString("en-US");
const fmtKm = (km: number) => (km < 10 ? `${km.toFixed(1)} km` : `${fmtInt(km)} km`);
const unwrap = (lons: number[]) => {
  for (let i = 1; i < lons.length; i++) {
    while (lons[i]! - lons[i - 1]! > 180) lons[i]! -= 360;
    while (lons[i]! - lons[i - 1]! < -180) lons[i]! += 360;
  }
  return lons;
};

const RIDE_COLOR = { bus: "#7fe7b0", tram: "#c9a6ff", train: "#ffd793", metro: "#ff9fd0", ferry: "#6fd0ff" } as const;
type RideKind = keyof typeof RIDE_COLOR;

/** A bus, tram, train, metro car or ferry seen from the side, on a small dark badge so it reads over any photograph. */
function rideIcon(kind: RideKind): ImageData {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d")!;
  g.scale(3, 3);
  const color = RIDE_COLOR[kind];
  const box = (x: number, y: number, w: number, h: number, r: number | number[], fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  const dot = (x: number, y: number, r: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const line = (w: number, ...p: number[]) => {
    g.lineWidth = w;
    g.strokeStyle = color;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(p[0]!, p[1]!);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
    g.stroke();
  };
  const ink = "#04140d";
  box(1.5, 1.5, 29, 29, 7, "rgba(3, 18, 12, 0.9)");
  g.lineWidth = 1.3;
  g.strokeStyle = color;
  g.stroke();
  if (kind === "bus") {
    box(5, 9, 22, 12.5, [2.5, 3.5, 1.5, 1.5], color);
    for (const x of [6.8, 11.2, 15.6]) box(x, 11, 3.5, 4, 0.7, ink);
    box(20.4, 11, 4.8, 8.4, 0.8, ink); // the door and windscreen
    for (const x of [10, 21.5]) {
      dot(x, 21.8, 2.7, ink);
      dot(x, 21.8, 1.7, color);
    }
  } else if (kind === "train") {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(4.5, 9.5);
    g.lineTo(18, 9.5);
    g.quadraticCurveTo(25, 10, 27.8, 18.5);
    g.quadraticCurveTo(28, 20.5, 26, 20.5);
    g.lineTo(4.5, 20.5);
    g.fill();
    for (const x of [6, 10.4, 14.8]) box(x, 12, 3.4, 3.3, 0.6, ink);
    g.fillStyle = ink;
    g.beginPath();
    g.moveTo(19.4, 12);
    g.quadraticCurveTo(23, 12.4, 24.4, 15.3);
    g.lineTo(19.4, 15.3);
    g.fill();
    for (const x of [8, 13, 21]) dot(x, 21.6, 1.7, color);
    line(1.3, 4, 25, 28, 25);
  } else if (kind === "tram") {
    line(1.2, 12, 9.6, 15.5, 5.6, 19.5, 9.6);
    line(1.2, 12.5, 5.2, 18.5, 5.2);
    box(4.5, 10, 23, 11, [4, 4, 2, 2], color);
    for (const x of [6.6, 11.4, 17, 21.8]) box(x, 12.4, 3.6, 4.2, 0.7, ink);
    line(1.2, 5, 23.8, 27, 23.8);
    for (const x of [9.5, 22.5]) dot(x, 22, 1.6, color);
  } else if (kind === "metro") {
    box(8, 5.5, 16, 18.5, [6, 6, 3, 3], color);
    box(10.2, 9, 11.6, 6.6, 1.6, ink);
    for (const x of [11.6, 20.4]) dot(x, 19.8, 1.6, ink);
    line(1.4, 11, 24.5, 8.5, 27.5);
    line(1.4, 21, 24.5, 23.5, 27.5);
  } else {
    box(10, 9.5, 11, 5.5, 1.2, color);
    for (const x of [11.5, 15, 18.5]) box(x - 0.2, 11.2, 1.9, 1.9, 0.4, ink);
    box(16.5, 5.5, 2.6, 4.2, 0.4, color);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(4.5, 16);
    g.lineTo(27.5, 16);
    g.lineTo(23.8, 22);
    g.lineTo(8, 22);
    g.fill();
    line(1.4, 5, 25.4, 8.5, 24.2, 12, 25.4, 15.5, 24.2, 19, 25.4, 22.5, 24.2, 26.5, 25.4);
  }
  return g.getImageData(0, 0, 96, 96);
}
/** The way it is heading: a small pointer that rides round the badge. */
function headingIcon(): ImageData {
  const c = document.createElement("canvas");
  c.width = c.height = 120;
  const g = c.getContext("2d")!;
  g.fillStyle = "#eafff4";
  g.strokeStyle = "#04140d";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(60, 1);
  g.lineTo(72, 17);
  g.lineTo(48, 17);
  g.closePath();
  g.stroke();
  g.fill();
  return g.getImageData(0, 0, 120, 120);
}

/** Plane silhouette for an SDF icon, drawn once (pointing up = north). */
function skyIcon(kind: "helicopter" | "drone" | "balloon" | "unknown", size: number): ImageData {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.scale(size / 32, size / 32);
  g.fillStyle = g.strokeStyle = "#fff";
  g.lineCap = "round";
  const line = (w: number, ...p: number[]) => {
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(p[0]!, p[1]!);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!);
    g.stroke();
  };
  const dot = (x: number, y: number, rx: number, ry = rx) => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  if (kind === "helicopter") {
    dot(16, 13, 4, 6.5);
    line(2.4, 16, 18, 16, 28);
    line(2, 12.5, 28, 19.5, 28);
    line(1.8, 5, 4, 27, 22);
    line(1.8, 27, 4, 5, 22);
  } else if (kind === "drone") {
    line(2.4, 9, 9, 23, 23);
    line(2.4, 23, 9, 9, 23);
    dot(16, 16, 4);
    for (const [x, y] of [[8, 8], [24, 8], [8, 24], [24, 24]] as const) {
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, 4.2, 0, Math.PI * 2);
      g.stroke();
    }
  } else if (kind === "balloon") {
    dot(16, 12, 8.5, 9.5);
    line(1.6, 11, 20, 14, 25);
    line(1.6, 21, 20, 18, 25);
    g.fillRect(13, 25, 6, 4.5);
  } else {
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(16, 3);
    g.lineTo(29, 16);
    g.lineTo(16, 29);
    g.lineTo(3, 16);
    g.closePath();
    g.stroke();
    dot(16, 16, 3);
  }
  return g.getImageData(0, 0, size, size);
}

function planeIcon(size: number): ImageData {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const s = size / 32;
  g.fillStyle = "#fff";
  g.beginPath();
  const pts = [
    [16, 2], [18, 5], [18, 12], [29, 18], [29, 21], [18, 17.5], [18, 25], [22, 28], [22, 30], [16, 28.5],
    [10, 30], [10, 28], [14, 25], [14, 17.5], [3, 21], [3, 18], [14, 12], [14, 5],
  ];
  pts.forEach(([x, y], k) => (k ? g.lineTo(x! * s, y! * s) : g.moveTo(x! * s, y! * s)));
  g.closePath();
  g.fill();
  return g.getImageData(0, 0, size, size);
}

function circle(lat: number, lon: number, radiusKm: number, n = 72): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const d = radiusKm / 6371.0088;
  const la = (lat * Math.PI) / 180;
  const lo = (lon * Math.PI) / 180;
  for (let k = 0; k <= n; k++) {
    const b = (2 * Math.PI * k) / n;
    const lat2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(b));
    const lon2 = lo + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(lat2));
    out.push([(lon2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }
  const lons = unwrap(out.map(p => p[0]));
  return out.map((p, k) => [lons[k]!, p[1]]);
}

const fc = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features });

export default function EarthMap({
  center,
  sats,
  reduceMotion,
  onClose,
}: {
  center: [number, number];
  sats: MapSat[];
  reduceMotion: boolean;
  onClose: () => void;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const planesRef = useRef(new Map<string, Plane>());
  const satRecs = useRef<Array<{ name: string; row: GpRow; rec: SatRec | null }>>([]);
  const wrecksRef = useRef<WreckSet | null>(null);
  const userRef = useRef<{ lat: number; lon: number } | null>(null);
  const routesRef = useRef(new Map<string, FlightRoute | null | "loading">());
  const onCloseRef = useRef(onClose);
  const applyVisRef = useRef<() => void>(() => {});
  const drawRef = useRef<() => void>(() => {});
  const buildCardRef = useRef<(sel: Sel | null) => Card | null>(() => null);
  const [card, setCard] = useState<Card | null>(null);
  const [hasUser, setHasUser] = useState(false);
  /** On after "Near you": the map keeps the reader centred until they pan by hand. */
  const followRef = useRef(false);
  const [following, setFollowing] = useState(false);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const subRef = useRef<{ lat: number; lon: number; distAu: number } | null>(null);
  const moonRef = useRef<{ lat: number; lon: number; distKm: number } | null>(null);
  const quakesRef = useRef<EarthFeed | null>(null);
  const [layers, setLayers] = useState<Record<LayerId, boolean>>({
    daynight: true,
    photos: true,
    roads: true,
    buildings: true,
    transit: false,
    relief: false,
    heights: false,
    currents: false,
    water: false,
    aircraft: true,
    satellites: true,
    seafloor: true,
    wrecks: true,
    quakes: false,
    aurora: false,
    clouds: false,
    rain: false,
    snow: false,
    lights: false,
  });
  const layersRef = useRef(layers);
  const [layersOpen, setLayersOpen] = useState(false);
  const [sel, setSel] = useState<Sel | null>(null);
  const selRef = useRef(sel);
  /** How tall mountains are drawn (1 is true to life up close) and where the water stands (meters, 0 today). */
  const [stretch, setStretch] = useState(1.6);
  const stretchRef = useRef(1.6);
  const [sea, setSea] = useState(0);
  const seaRef = useRef(0);
  const [shape, setShape] = useState(false);
  const [standing, setStanding] = useState(false);
  const [pickSpot, setPickSpot] = useState(false);
  const pickSpotRef = useRef(false);
  const standRef = useRef<{ lng: number; lat: number } | null>(null);
  const standActRef = useRef<{ go: (at: { lng: number; lat: number } | null) => void; here: () => void; walk: (m: number) => void; rise: (k: number) => void } | null>(null);
  const gaugesRef = useRef<Gauge[]>([]);
  const ridesRef = useRef<{ sources: string[]; points: Ride[] }>({ sources: [], points: [] });
  const [ridesNote, setRidesNote] = useState("");
  const [photoNote, setPhotoNote] = useState("");
  /** One tap clears every control off the map. */
  const [bare, setBare] = useState(false);
  const [currentsAt, setCurrentsAt] = useState("");
  const unknownRef = useRef(0);
  const [status, setStatus] = useState({ aircraft: 0, note: "", wrecks: 0, ready: false });
  const clock = usePneumaClock();
  // Play runs deep time forward: from Pangea toward today at 10 million years a second.
  const [agesPlaying, setAgesPlaying] = useState(false);
  useEffect(() => {
    if (!agesPlaying) return;
    let raf = 0;
    let last = performance.now();
    const step = (ts: number) => {
      const dt = Math.min(0.1, (ts - last) / 1000);
      last = ts;
      const { agesMa: ma, iceKa: ka } = clockState();
      if (ma != null && ma > 0) setAges(Math.max(0, ma - (reduceMotion ? 25 : 10) * dt));
      else if (ka != null && ka > 0) setIce(Math.max(0, ka - (reduceMotion ? 12 : 5) * dt));
      else {
        setAgesPlaying(false);
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [agesPlaying, reduceMotion]);
  const heldNote =
    clock.mode === "held"
      ? `day and night at ${clockLabel(clock)} · aircraft are live only${Math.abs(clock.atMs - clock.setAtMs) > SATS_KNOWN_MS ? " · satellites show only near today" : ""}`
      : "";
  const [offlineBase, setOfflineBase] = useState(false);
  useEffect(() => {
    selRef.current = sel;
  }, [sel]);

  const recs = useMemo(
    () =>
      sats.map(s => {
        let rec: SatRec | null = null;
        try {
          rec = json2satrec(rowToOmm(s.row) as Parameters<typeof json2satrec>[0]);
        } catch {
          rec = null;
        }
        return { ...s, rec };
      }),
    [sats],
  );
  useEffect(() => {
    satRecs.current = recs;
    drawRef.current();
  }, [recs]);

  /* The reader's dot moves live, only if they already granted location; never asks, never sends. */
  useEffect(
    () =>
      watchUser(fix => {
        userRef.current = { lat: fix.lat, lon: fix.lon };
        setHasUser(true);
        const map = mapRef.current;
        if (followRef.current && map && !map.isMoving()) {
          if (reduceMotion) map.jumpTo({ center: [fix.lon, fix.lat] });
          else map.easeTo({ center: [fix.lon, fix.lat], duration: 900 });
        }
        drawRef.current();
      }),
    [reduceMotion],
  );

  useEffect(() => {
    const box = boxRef.current;
    const root = rootRef.current;
    if (!box || !root) return;
    let alive = true;
    if (!tileProtocolAdded) {
      maplibregl.addProtocol(TILE_CACHE_PROTOCOL, cachedTileLoad);
      maplibregl.addProtocol("photo", loadPhoto);
      tileProtocolAdded = true;
    }
    const map = new maplibregl.Map({
      container: box,
      style: STYLE_URL,
      transformRequest: url => {
        const cached = cacheableUrl(url);
        return cached ? { url: cached } : undefined;
      },
      center,
      zoom: 1.7,
      minZoom: 0.6,
      maxZoom: 22, // about a car across the whole screen; past the photos' own detail there is nothing more to see
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: true, // two fingers up or down leans the map, so buildings stand
      maxPitch: 120,
      renderWorldCopies: true,
      fadeDuration: reduceMotion ? 0 : 200,
    });
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    mapRef.current = map;
    if (process.env.NODE_ENV === "development") (window as unknown as { pmMap?: MlMap }).pmMap = map;
    const openedAt = performance.now();

    const satPos = (rec: SatRec, t: Date) => {
      const pv = propagate(rec, t);
      const p = pv?.position;
      const v = pv?.velocity;
      if (!p || typeof p !== "object" || !v || typeof v !== "object") return null;
      return { p: p as { x: number; y: number; z: number }, v: v as { x: number; y: number; z: number } };
    };

    /* ── layers ── */
    let baseLabels: Array<{ id: string; vis: string; road: boolean }> = [];
    let flatBuildings: string[] = [];
    const addLayers = () => {
      map.setProjection({ type: "globe" });
      const firstSymbol = map.getStyle().layers.find(l => l.type === "symbol")?.id;
      // Today's place names, borders and roads, hidden in deep time (they were not there yet).
      baseLabels = map
        .getStyle()
        .layers.filter(l => l.type === "symbol" || l.type === "line")
        .map(l => ({ id: l.id, vis: (map.getLayoutProperty(l.id, "visibility") as string | undefined) ?? "visible", road: "source-layer" in l && /^transportation/.test(l["source-layer"] ?? "") }));
      flatBuildings = map.getStyle().layers.filter(l => "source-layer" in l && l["source-layer"] === "building").map(l => l.id);
      map.addSource("seafloor", {
        type: "raster",
        tiles: [`${API_BASE || location.origin}/api/seafloor/{z}/{x}/{y}`],
        tileSize: 256,
        maxzoom: 8,
        attribution: "GEBCO",
      });
      map.addLayer(
        {
          id: "seafloor",
          type: "raster",
          source: "seafloor",
          paint: { "raster-saturation": -0.5, "raster-brightness-min": 0.08, "raster-brightness-max": 0.8, "raster-contrast": 0.3, "raster-opacity": 0.9 },
        },
        "water",
      );
      map.setPaintProperty("water", "fill-color", "rgb(16, 46, 92)");
      map.setPaintProperty("water", "fill-opacity", 0.7);
      // Brightened night palette: the stock "dark" style is near-black (land rgb 12), so sea, land,
      // coasts and borders barely read. Lift each in the same cool indigo family.
      const lift = (id: string, prop: string, value: string | number) => {
        if (map.getLayer(id)) map.setPaintProperty(id, prop, value);
      };
      lift("background", "background-color", "rgb(44, 54, 84)");
      lift("landcover_wood", "fill-color", "rgb(48, 74, 78)");
      lift("landuse_park", "fill-color", "rgb(48, 74, 78)");
      lift("landuse_residential", "fill-color", "rgb(58, 66, 98)");
      lift("landcover_glacier", "fill-color", "rgb(196, 208, 236)");
      lift("landcover_ice_shelf", "fill-color", "rgb(150, 164, 200)");
      lift("boundary_state", "line-color", "rgb(112, 124, 170)");
      lift("boundary_country_z0-4", "line-color", "rgb(168, 180, 224)");
      lift("boundary_country_z5-", "line-color", "rgb(168, 180, 224)");
      lift("waterway", "line-color", "rgb(16, 46, 92)");
      lift("highway_minor", "line-color", "#4a5576");
      lift("highway_major_inner", "line-color", "#5a6688");
      lift("highway_major_subtle", "line-color", "#6a7698");
      const waterSource = (map.getStyle().layers.find(l => l.id === "water") as { source?: string } | undefined)?.source;
      if (waterSource) {
        map.addLayer(
          {
            id: "coast-line",
            type: "line",
            source: waterSource,
            "source-layer": "water",
            paint: { "line-color": "rgb(150, 190, 255)", "line-opacity": 0.6, "line-width": ["interpolate", ["linear"], ["zoom"], 0, 0.6, 8, 1.2, 14, 1.8] },
          },
          firstSymbol,
        );
      }

      const empty = fc([]);
      map.addSource("night", { type: "geojson", data: empty });
      map.addLayer(
        {
          id: "night",
          type: "fill",
          source: "night",
          paint: {
            "fill-color": "#01030c",
            "fill-opacity": ["interpolate", ["linear"], ["zoom"], 10, NIGHT_STEP_OPACITY, 13, NIGHT_STEP_OPACITY * 0.15], // up close the night stops hiding the ground
            "fill-antialias": false,
          },
        },
        firstSymbol,
      );
      map.addLayer(
        {
          id: "night-edge",
          type: "line",
          source: "night",
          filter: ["==", ["geometry-type"], "LineString"],
          paint: { "line-color": "#ffc978", "line-opacity": 0.4, "line-width": 1, "line-blur": 1.5 },
        },
        firstSymbol,
      );
      // Real ground, from the sharpest open source for each place, over the drawn map as you come down.
      for (const s of PHOTO_SOURCES) {
        map.addSource(`photo-${s.id}`, { type: "raster", tiles: [s.url], tileSize: s.size, minzoom: s.min, maxzoom: s.max, ...(s.box ? { bounds: s.box } : {}) });
        map.addLayer({ id: `photo-${s.id}`, type: "raster", source: `photo-${s.id}`, minzoom: Math.max(10.5, s.min), layout: { visibility: "none" }, paint: { "raster-opacity": ["interpolate", ["linear"], ["zoom"], 10.5, 0, 12.5, 1], "raster-fade-duration": reduceMotion ? 0 : 250 } }, "night");
      }
      map.addSource("sun", { type: "geojson", data: empty });
      map.addLayer(
        {
          id: "sun-glow",
          type: "circle",
          source: "sun",
          paint: { "circle-radius": 15, "circle-color": "#ffd98a", "circle-opacity": 0.22, "circle-blur": 1 },
        },
        firstSymbol,
      );
      map.addLayer(
        {
          id: "sun",
          type: "circle",
          source: "sun",
          paint: { "circle-radius": 5, "circle-color": "#ffe9b0", "circle-stroke-color": "#ffbf5a", "circle-stroke-width": 1.2 },
        },
        firstSymbol,
      );
      for (const g of GIBS_LAYERS) {
        map.addSource(`gibs-${g.id}`, { type: "raster", tiles: [g.tiles()], tileSize: g.tileSize ?? 256, maxzoom: g.maxzoom, attribution: "NASA GIBS" });
        map.addLayer(
          { id: `gibs-${g.id}`, type: "raster", source: `gibs-${g.id}`, layout: { visibility: "none" }, paint: { "raster-opacity": g.opacity } },
          "night",
        );
      }
      map.addSource("moon", { type: "geojson", data: empty });
      map.addLayer(
        {
          id: "moon",
          type: "circle",
          source: "moon",
          paint: { "circle-radius": 4.5, "circle-color": "#e9ecf5", "circle-stroke-color": "#9aa6c4", "circle-stroke-width": 1.2 },
        },
        firstSymbol,
      );
      map.addSource("aurora", { type: "geojson", data: empty });
      map.addLayer(
        {
          id: "aurora",
          type: "circle",
          source: "aurora",
          layout: { visibility: "none" },
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 2.5, 3, 6, 6, 16],
            "circle-color": ["interpolate", ["linear"], ["get", "v"], 5, "#2bd982", 40, "#7dffb0", 80, "#ff7ad9"],
            "circle-opacity": ["interpolate", ["linear"], ["get", "v"], 5, 0.12, 50, 0.4, 100, 0.6],
            "circle-blur": 0.8,
          },
        },
        firstSymbol,
      );
      map.addSource("quakes", { type: "geojson", data: empty });
      map.addLayer(
        {
          id: "quakes",
          type: "circle",
          source: "quakes",
          layout: { visibility: "none" },
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["get", "mag"], 2.5, 3, 5, 7, 7, 14],
            "circle-color": ["interpolate", ["linear"], ["get", "age"], 0, "#ff5b3a", 12, "#ffb347", 24, "#ffe08a"],
            "circle-opacity": 0.8,
            "circle-stroke-color": "#2a0d05",
            "circle-stroke-width": 0.8,
          },
        },
        firstSymbol,
      );
      updateNight();

      map.addSource("wrecks", { type: "geojson", data: empty });
      map.addLayer(
        {
          id: "wrecks",
          type: "circle",
          source: "wrecks",
          minzoom: 3.5,
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 1.4, 10, 3.5],
            "circle-color": ["match", ["get", "cat"], 0, "#e6a07a", "#8fb7b0"],
            "circle-opacity": 0.75,
            "circle-stroke-width": 0,
          },
        },
        firstSymbol,
      );
      map.addLayer({
        id: "wreck-names",
        type: "symbol",
        source: "wrecks",
        minzoom: 8,
        filter: ["!=", ["get", "name"], ""],
        layout: { "text-field": ["get", "name"], "text-font": FONT, "text-size": 9, "text-offset": [0, 0.9], "text-optional": true },
        paint: { "text-color": "#9fc5be", "text-halo-color": "#03040a", "text-halo-width": 1 },
      });

      map.addSource("sat-tracks", { type: "geojson", data: empty });
      map.addSource("sat-points", { type: "geojson", data: empty });
      map.addLayer({
        id: "sat-footprints",
        type: "fill",
        source: "sat-tracks",
        filter: ["==", ["get", "kind"], "footprint"],
        paint: { "fill-color": "#7dffc8", "fill-opacity": 0.05 },
      });
      map.addLayer({
        id: "sat-footprint-edge",
        type: "line",
        source: "sat-tracks",
        filter: ["==", ["get", "kind"], "footprint"],
        paint: { "line-color": "#7dffc8", "line-opacity": 0.35, "line-width": 0.8 },
      });
      map.addLayer({
        id: "sat-tracks",
        type: "line",
        source: "sat-tracks",
        filter: ["==", ["get", "kind"], "track"],
        paint: {
          "line-color": "#7dffc8",
          "line-width": ["case", ["get", "sel"], 1.6, 1],
          "line-opacity": ["case", ["get", "future"], 0.55, 0.22],
          "line-dasharray": [2, 2],
        },
      });
      map.addLayer({
        id: "sat-points",
        type: "circle",
        source: "sat-points",
        paint: { "circle-radius": 4.5, "circle-color": "#7dffc8", "circle-stroke-color": "#03040a", "circle-stroke-width": 1.2 },
      });
      map.addLayer({
        id: "sat-names",
        type: "symbol",
        source: "sat-points",
        layout: { "text-field": ["get", "name"], "text-font": FONT, "text-size": 11, "text-offset": [0, 1.1], "text-allow-overlap": true },
        paint: { "text-color": "#bfffe6", "text-halo-color": "#03040a", "text-halo-width": 1.2 },
      });

      map.addImage("plane", planeIcon(64), { sdf: true, pixelRatio: 2 });
      for (const k of ["helicopter", "drone", "balloon", "unknown"] as const) map.addImage(k, skyIcon(k, 64), { sdf: true, pixelRatio: 2 });
      map.addSource("trails", { type: "geojson", data: empty });
      map.addSource("planes", { type: "geojson", data: empty });
      map.addLayer({
        id: "trails",
        type: "line",
        source: "trails",
        minzoom: 3,
        layout: { "line-cap": "round", "line-join": "round" },
        paint: {
          "line-color": ["case", ["get", "sel"], "#ffd27a", "#9fb4ff"],
          "line-width": ["case", ["get", "sel"], 2.2, 1],
          "line-opacity": ["case", ["get", "sel"], 0.95, 0.35],
        },
      });
      map.addLayer({
        id: "planes",
        type: "symbol",
        source: "planes",
        layout: {
          "icon-image": ["match", ["get", "thing"], ["helicopter", "drone", "balloon", "unknown"], ["get", "thing"], "plane"],
          "icon-size": ["interpolate", ["linear"], ["zoom"], 3, 0.42, 8, 0.62, 12, 0.8],
          "icon-rotate": ["get", "trk"],
          "icon-rotation-alignment": "map",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "symbol-sort-key": ["get", "alt"],
        },
        paint: {
          "icon-color": [
            "case",
            ["get", "sel"],
            "#ffd27a",
            ["==", ["get", "thing"], "unknown"],
            "#ff7ad9",
            ["get", "mil"],
            "#ff9a8a",
            ["get", "gnd"],
            "#8a8f9a",
            ["interpolate", ["linear"], ["get", "alt"], 0, "#ffb86b", 10000, "#7fe3ff", 30000, "#c9c2ff", 45000, "#ffffff"],
          ],
          "icon-halo-color": "#03040a",
          "icon-halo-width": 0.6,
        },
      });
      map.addLayer({
        id: "plane-labels",
        type: "symbol",
        source: "planes",
        minzoom: 6.5,
        layout: {
          "text-field": ["get", "label"],
          "text-font": FONT,
          "text-size": 9.5,
          "text-offset": [0, 1.25],
          "text-anchor": "top",
          "text-optional": true,
        },
        paint: { "text-color": "#d9dcff", "text-halo-color": "#03040a", "text-halo-width": 1.1 },
      });
      map.addSource("you", { type: "geojson", data: empty });
      map.addLayer({
        id: "you",
        type: "circle",
        source: "you",
        paint: { "circle-radius": 4, "circle-color": "#ffffff", "circle-stroke-color": "#7a6cf0", "circle-stroke-width": 2 },
      });
      /* ── deep time: an open ocean over today's map, then the continents as they were (two frames, crossfaded) ── */
      map.addSource("paleo-ocean", { type: "geojson", data: fc(PALEO_OCEAN) });
      map.addLayer({ id: "paleo-ocean", type: "fill", source: "paleo-ocean", layout: { visibility: "none" }, paint: { "fill-color": "#08203a", "fill-opacity": 1 } }, "night");
      for (const k of ["a", "b"]) {
        map.addSource(`paleo-${k}`, { type: "geojson", data: empty });
        map.addLayer(
          { id: `paleo-land-${k}`, type: "fill", source: `paleo-${k}`, layout: { visibility: "none" }, paint: { "fill-color": "#5d6b45", "fill-opacity": 0 } },
          "night",
        );
        map.addLayer(
          { id: `paleo-edge-${k}`, type: "line", source: `paleo-${k}`, layout: { visibility: "none" }, paint: { "line-color": "#d8bb7a", "line-width": 0.8, "line-opacity": 0 } },
          "night",
        );
      }

      /* ── ice ages: land a lower sea uncovered (sand), land a higher sea drowned (water) ── */
      // A map without the ice-age layer still opens (the Ice ages chip then shows nothing).
      try {
        map.addSource("dem", { type: "raster-dem", tiles: [TERRAIN_URL], tileSize: 256, maxzoom: 10, encoding: "terrarium", attribution: "Terrain Tiles on AWS" });
        map.addLayer(
          {
            id: "sealevel",
            type: "color-relief",
            source: "dem",
            layout: { visibility: "none" },
            paint: { "color-relief-color": seaLevelRamp(0), "color-relief-opacity": 1 },
          } as unknown as maplibregl.LayerSpecification,
          "night",
        );
      } catch (err) {
        console.warn("sea-level layer unavailable", err);
      }

      /* ── heights, depths and the drained sea ── */
      try {
        map.addSource("dem3d", { type: "raster-dem", tiles: [TERRAIN_URL], tileSize: 256, maxzoom: 12, encoding: "terrarium" });
        map.addLayer({ id: "heights", type: "color-relief", source: "dem", layout: { visibility: "none" }, paint: { "color-relief-color": earthRamp(0, true), "color-relief-opacity": 0.92 } } as unknown as maplibregl.LayerSpecification, "night");
        map.addLayer({ id: "hillshade", type: "hillshade", source: "dem", layout: { visibility: "none" }, paint: { "hillshade-exaggeration": 0.55, "hillshade-shadow-color": "#02040c", "hillshade-highlight-color": "#dff7ea", "hillshade-accent-color": "#0c2a22" } }, "night");
      } catch (err) {
        console.warn("height layers unavailable", err);
      }
      const roads = map.getStyle().layers.find(l => "source-layer" in l && l["source-layer"] === "transportation") as { source?: string } | undefined;
      if (roads?.source) {
        // Up close NASA's picture runs out of detail, so the lights are drawn on the real streets and stay sharp.
        const street = { source: roads.source, "source-layer": "transportation", filter: ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service"], true, false] as unknown as maplibregl.FilterSpecification };
        map.addLayer({ id: "street-glow", type: "line", ...street, minzoom: 7, layout: { visibility: "none", "line-cap": "round" }, paint: { "line-color": "#ff9d3c", "line-blur": 5, "line-width": ["interpolate", ["linear"], ["zoom"], 7, 2.5, 14, 12], "line-opacity": ["interpolate", ["linear"], ["zoom"], 7, 0, 9, 0.3] } });
        map.addLayer({ id: "street-lights", type: "line", ...street, minzoom: 7, layout: { visibility: "none", "line-cap": "round" }, paint: { "line-color": ["match", ["get", "class"], ["motorway", "trunk"], "#fff2d2", ["primary", "secondary"], "#ffd793", "#ffb45e"], "line-width": ["interpolate", ["linear"], ["zoom"], 7, 0.4, 14, 1.8], "line-dasharray": [0.4, 2.2], "line-opacity": ["interpolate", ["linear"], ["zoom"], 7, 0, 9, 1] } });
        if (map.getLayer("gibs-lights")) map.setPaintProperty("gibs-lights", "raster-opacity", ["interpolate", ["linear"], ["zoom"], 0, 0.95, 7.5, 0.9, 10, 0.12]);
      }
      if (roads?.source)
        // Over the photographs the roads are thin lines that bow out once you can see the asphalt itself.
        map.addLayer({ id: "photo-roads", type: "line", source: roads.source, "source-layer": "transportation", filter: ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary", "tertiary", "minor"], true, false], minzoom: 11.5, maxzoom: 18.5, layout: { visibility: "none", "line-cap": "round" }, paint: { "line-color": ["match", ["get", "class"], ["motorway", "trunk", "primary"], "#ffd793", "#dff7ea"], "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.6, 16, 1.8], "line-opacity": ["interpolate", ["linear"], ["zoom"], 12, 0.5, 16, 0.4, 18.5, 0] } }, "night");
      const built = map.getStyle().layers.find(l => "source-layer" in l && l["source-layer"] === "building") as { source?: string } | undefined;
      const tiles = built?.source ?? roads?.source;
      if (tiles)
        map.addLayer({ id: "buildings-3d", type: "fill-extrusion", source: tiles, "source-layer": "building", minzoom: 13, layout: { visibility: "none" }, paint: { "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 6], 0, "#1d3a33", 60, "#2f6a56", 200, "#7fc4a4"], "fill-extrusion-height": ["coalesce", ["get", "render_height"], 6], "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0], "fill-extrusion-opacity": 0.94 } });
      map.addSource("currents", { type: "geojson", data: empty });
      const flow = ["interpolate", ["linear"], ["get", "s"], 5, "#4fb6d8", 30, "#7fe7b0", 70, "#ffe08a", 130, "#ff8a5c"] as unknown as string;
      map.addLayer({ id: "currents-bed", type: "line", source: "currents", layout: { visibility: "none", "line-cap": "round", "line-join": "round" }, paint: { "line-color": flow, "line-width": 1, "line-opacity": 0.22 } }, firstSymbol);
      map.addLayer({ id: "currents", type: "line", source: "currents", layout: { visibility: "none", "line-join": "round" }, paint: { "line-color": flow, "line-width": ["interpolate", ["linear"], ["get", "s"], 5, 1.1, 120, 2.6], "line-opacity": 0.9, "line-dasharray": [0, 4, 3] } }, firstSymbol);
      map.addSource("gauges", { type: "geojson", data: empty });
      map.addLayer({ id: "gauges", type: "circle", source: "gauges", minzoom: 6.5, layout: { visibility: "none" }, paint: { "circle-radius": ["case", ["get", "sel"], 9, 6], "circle-color": ["case", [">", ["get", "up"], 0.2], "#ffb45e", ["<", ["get", "up"], -0.2], "#4fb6d8", "#7fe7b0"], "circle-stroke-color": "#eafff4", "circle-stroke-width": 1.4 } });
      map.addLayer({ id: "gauge-names", type: "symbol", source: "gauges", minzoom: 8.5, layout: { visibility: "none", "text-field": ["get", "label"], "text-font": FONT, "text-size": 11, "text-offset": [0, 1.2], "text-anchor": "top" }, paint: { "text-color": "#d6fff0", "text-halo-color": "#02100b", "text-halo-width": 1.3 } });

      for (const k of Object.keys(RIDE_COLOR) as RideKind[]) map.addImage(`ride-${k}`, rideIcon(k), { pixelRatio: 3 });
      map.addImage("ride-heading", headingIcon(), { pixelRatio: 3 });
      map.addSource("rides", { type: "geojson", data: empty });
      map.addLayer({ id: "rides", type: "circle", source: "rides", minzoom: 8, layout: { visibility: "none" }, paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 2.4, 10.4, 3.6, 11, 0], "circle-color": ["match", ["get", "mode"], "train", "#ffd793", "metro", "#ff9fd0", "tram", "#c9a6ff", "ferry", "#6fd0ff", "#7fe7b0"], "circle-stroke-color": "#02100b", "circle-stroke-width": ["step", ["zoom"], 1.2, 10.8, 0] } });
      map.addLayer({ id: "ride-heading", type: "symbol", source: "rides", minzoom: 12.5, filter: [">=", ["get", "bearing"], 0], layout: { visibility: "none", "icon-image": "ride-heading", "icon-rotate": ["get", "bearing"], "icon-rotation-alignment": "map", "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-size": ["interpolate", ["linear"], ["zoom"], 12.5, 0.8, 16, 1.15] } });
      // From far off they are dots; from here on you can tell a bus from a train.
      map.addLayer({ id: "ride-icons", type: "symbol", source: "rides", minzoom: 10.5, layout: { visibility: "none", "icon-image": ["concat", "ride-", ["get", "mode"]], "icon-allow-overlap": true, "icon-ignore-placement": true, "icon-size": ["interpolate", ["linear"], ["zoom"], 10.5, 0.5, 13, 0.78, 16, 1.1] } });
      map.addLayer({ id: "ride-names", type: "symbol", source: "rides", minzoom: 12, layout: { visibility: "none", "text-field": ["get", "line"], "text-font": FONT, "text-size": 10.5, "text-offset": ["interpolate", ["linear"], ["zoom"], 12, ["literal", [0, 1.3]], 16, ["literal", [0, 1.8]]], "text-anchor": "top", "text-optional": true }, paint: { "text-color": "#eafff4", "text-halo-color": "#02100b", "text-halo-width": 1.3 } });

      applyVisibility();
      applyAges();
      applyIce();
      setStatus(s => ({ ...s, ready: true }));
      root.dataset.ready = "1";
    };

    const sayPhoto = () => {
      const z = map.getZoom();
      const c = map.getCenter();
      if (!layersRef.current.photos || z < 12 || clockState().agesMa != null || clockState().iceKa != null) return setPhotoNote("");
      const s = photoAt(c.lng, c.lat, z);
      root.dataset.photo = s.id;
      setPhotoNote(`photo: ${s.name} · ${s.cm >= 100 ? `${s.cm / 100} m` : `${s.cm} cm`} a dot`);
    };
    const applyVisibility = () => {
      if (!map.getLayer("planes")) return;
      const L = layersRef.current;
      // In deep time only the day/night bands stay: planes, satellites, wrecks and today's seafloor are of today.
      // In ice-age time today's place names stay (they say where the old land bridges were).
      const deep = clockState().agesMa != null;
      const today = !deep && clockState().iceKa == null;
      const vis = (on: boolean) => (on ? "visible" : "none");
      for (const id of ["night", "night-edge", "sun-glow", "sun", "moon"]) map.setLayoutProperty(id, "visibility", vis(L.daynight));
      map.setLayoutProperty("quakes", "visibility", vis(L.quakes && today));
      map.setLayoutProperty("aurora", "visibility", vis(L.aurora && today));
      for (const g of GIBS_LAYERS) map.setLayoutProperty(`gibs-${g.id}`, "visibility", vis(L[g.id] && today));
      if ((L.quakes || L.aurora) && today) loadFeeds();
      for (const id of ["planes", "plane-labels", "trails"]) map.setLayoutProperty(id, "visibility", vis(L.aircraft && today));
      for (const id of ["sat-footprints", "sat-footprint-edge", "sat-tracks", "sat-points", "sat-names"]) map.setLayoutProperty(id, "visibility", vis(L.satellites && today));
      map.setLayoutProperty("seafloor", "visibility", vis(L.seafloor && today));
      map.setPaintProperty("water", "fill-opacity", L.seafloor ? 0.55 : 0.85);
      for (const id of ["wrecks", "wreck-names"]) map.setLayoutProperty(id, "visibility", vis(L.wrecks && today));
      for (const b of baseLabels) if (map.getLayer(b.id)) map.setLayoutProperty(b.id, "visibility", deep || (b.road && !L.roads) ? "none" : b.vis);
      for (const id of flatBuildings) map.setLayoutProperty(id, "visibility", vis(L.buildings && !deep));
      if (L.wrecks && !wrecksRef.current) loadWrecks();
      const now = today;
      const sea = seaRef.current;
      const drained = now && sea < 0;
      if (map.getLayer("heights")) {
        map.setLayoutProperty("heights", "visibility", vis((L.heights && now) || drained));
        map.setPaintProperty("heights", "color-relief-color", earthRamp(sea, L.heights));
        map.setLayoutProperty("hillshade", "visibility", vis(now && (L.heights || drained || L.relief)));
      }
      if (drained) {
        map.setPaintProperty("water", "fill-opacity", 0);
        map.setLayoutProperty("seafloor", "visibility", "none");
      }
      for (const id of ["street-glow", "street-lights"]) if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", vis(L.lights && now));
      const photos = L.photos && now && !drained;
      for (const s of PHOTO_SOURCES) map.setLayoutProperty(`photo-${s.id}`, "visibility", vis(photos));
      if (map.getLayer("photo-roads")) map.setLayoutProperty("photo-roads", "visibility", vis(photos && L.roads));
      if (map.getLayer("buildings-3d")) {
        // Straight down, a photograph already shows the roofs: the drawn ones rise when you lean the map.
        const lean = !photos || !!standRef.current || map.getPitch() > 12;
        map.setLayoutProperty("buildings-3d", "visibility", vis(now && L.buildings && lean));
        map.setPaintProperty("buildings-3d", "fill-extrusion-opacity", photos && !standRef.current ? 0.55 : 0.94);
      }
      sayPhoto();
      for (const id of ["rides", "ride-heading", "ride-icons", "ride-names"]) map.setLayoutProperty(id, "visibility", vis(L.transit && now));
      if (L.transit && now) loadRides();
      for (const id of ["currents", "currents-bed"]) map.setLayoutProperty(id, "visibility", vis(L.currents && now && !drained));
      for (const id of ["gauges", "gauge-names"]) map.setLayoutProperty(id, "visibility", vis(L.water && now));
      if (L.currents && now) loadCurrents();
      if (L.water && now) loadGauges();
      applyRelief();
    };
    let reliefWas = -1;
    const applyRelief = () => {
      const on = (layersRef.current.relief || !!standRef.current) && clockState().agesMa == null;
      const k = !on ? 0 : standRef.current ? 1 : reliefHeight(stretchRef.current, map.getZoom());
      if (Math.abs(k - reliefWas) < Math.max(0.05, reliefWas * 0.06)) return;
      reliefWas = k;
      map.setTerrain(k > 0 ? { source: "dem3d", exaggeration: k } : null);
      root.dataset.relief = String(k);
    };
    let currentsAsked = false;
    let flowTimer = 0;
    // The dashes step along each line, so the water is seen to move the way it really runs.
    const FLOW = [[0, 4, 3], [0.5, 4, 2.5], [1, 4, 2], [1.5, 4, 1.5], [2, 4, 1], [2.5, 4, 0.5], [3, 4, 0], [0, 0.5, 3, 3.5], [0, 1, 3, 3], [0, 1.5, 3, 2.5], [0, 2, 3, 2], [0, 2.5, 3, 1.5], [0, 3, 3, 1], [0, 3.5, 3, 0.5]];
    const flowOn = (i: number) => {
      window.clearTimeout(flowTimer);
      if (!alive || !layersRef.current.currents || reduceMotion) return;
      if (!document.hidden && map.getLayer("currents")) map.setPaintProperty("currents", "line-dasharray", FLOW[i % FLOW.length]);
      flowTimer = window.setTimeout(() => flowOn(i + 1), 90);
    };
    const loadCurrents = () => {
      flowOn(0);
      if (currentsAsked) return;
      currentsAsked = true;
      fetch(apiUrl("/api/earth/currents"))
        .then(r => (r.ok ? (r.json() as Promise<CurrentGrid>) : Promise.reject(new Error(String(r.status)))))
        .then(g => {
          if (!alive) return;
          const lines = traceCurrents(g);
          (map.getSource("currents") as GeoJSONSource).setData(fc(lines));
          root.dataset.currents = String(lines.length);
          setCurrentsAt(`${g.source}, ${new Date(g.at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`);
        })
        .catch(() => {
          currentsAsked = false;
          if (alive) setCurrentsAt("not answering right now; try again in a minute");
        });
    };
    let ridesTimer = 0;
    let ridesAsk = 0;
    const loadRides = () => {
      window.clearTimeout(ridesTimer);
      if (!alive || !layersRef.current.transit) return setRidesNote("");
      const again = () => (ridesTimer = window.setTimeout(loadRides, 20_000));
      if (map.getZoom() < 8) return setRidesNote("come closer to see buses and trains");
      if (document.hidden) return void again();
      const v = map.getBounds();
      const box = [v.getWest(), v.getSouth(), v.getEast(), v.getNorth()].map(x => x.toFixed(2)).join(",");
      const ask = ++ridesAsk;
      fetch(apiUrl(`/api/earth/transit?box=${box}`), { signal: AbortSignal.timeout(12_000) })
        .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((j: { sources: string[]; covered: number; points: Ride[] }) => {
          if (!alive || ask !== ridesAsk) return;
          // Feeds seldom name the kind of vehicle; the operator's line does.
          const only = TRANSIT_SOURCES.find(s => s.name === j.sources[0])?.id ?? "";
          for (const p of j.points) if (!p[6]) p[6] = modeOf(only, p[3]);
          ridesRef.current = j;
          root.dataset.rides = String(j.points.length);
          (map.getSource("rides") as GeoJSONSource | undefined)?.setData(fc(j.points.map(p => ({ type: "Feature", geometry: { type: "Point", coordinates: [p[0], p[1]] }, properties: { id: p[2], line: p[3], mode: p[6], bearing: p[4] ?? -1 } }))));
          setRidesNote(!j.covered ? "no operator here shares live positions yet" : j.points.length ? `${fmtInt(j.points.length)} buses and trains` : j.sources.length ? "nothing running in view" : "the operator's feed isn't answering");
        })
        .catch(() => alive && ask === ridesAsk && setRidesNote("live positions need a connection"))
        .finally(() => alive && ask === ridesAsk && again());
    };
    let gaugesFor = "";
    const drawGauges = () => {
      const s = selRef.current;
      (map.getSource("gauges") as GeoJSONSource | undefined)?.setData(
        fc(gaugesRef.current.map(g => ({ type: "Feature", geometry: { type: "Point", coordinates: [g[0], g[1]] }, properties: { id: g[5], label: `${g[3].toFixed(1)} ft`, up: g[6] ?? 0, sel: s?.kind === "gauge" && s.id === g[5] } }))),
      );
    };
    const loadGauges = () => {
      if (!layersRef.current.water || map.getZoom() < 6.5) return;
      const b = map.getBounds();
      const box = gaugeBox(b.getWest(), b.getSouth(), b.getEast(), b.getNorth());
      if (!box || box === gaugesFor) return;
      gaugesFor = box;
      fetch(apiUrl(`/api/earth/water?box=${box}`))
        .then(r => (r.ok ? (r.json() as Promise<{ points: Gauge[] }>) : Promise.reject(new Error(String(r.status)))))
        .then(j => {
          if (!alive || gaugesFor !== box) return;
          gaugesRef.current = j.points;
          root.dataset.gauges = String(j.points.length);
          drawGauges();
        })
        .catch(() => (gaugesFor = ""));
    };

    /* ── stand here: your eyes a few meters above a spot you choose ── */
    const eye = { lng: 0, lat: 0, up: 12, bearing: 0, pitch: 84 };
    const look = () => {
      const ground = Math.max(0, map.queryTerrainElevation([eye.lng, eye.lat]) ?? 0);
      const o = map.calculateCameraOptionsFromCameraLngLatAltRotation([eye.lng, eye.lat], ground + eye.up, eye.bearing, eye.pitch, 0);
      if (!Number.isFinite(o.zoom ?? NaN)) return;
      map.jumpTo(o);
    };
    const stand = (at: { lng: number; lat: number } | null) => {
      if (at) {
        eye.lng = at.lng;
        eye.lat = at.lat;
        eye.bearing = map.getBearing();
        eye.pitch = 84;
        eye.up = 12;
        standRef.current = at;
        map.setMaxZoom(24);
        map.setCenterClampedToGround(false);
        map.setProjection({ type: "mercator" });
        map.dragPan.disable();
        map.touchZoomRotate.disable();
        map.scrollZoom.disable();
        map.doubleClickZoom.disable();
        map.setSky({ "sky-color": "#0a1836", "horizon-color": "#5f8f9a", "fog-color": "#1b2f3d", "sky-horizon-blend": 0.75, "horizon-fog-blend": 0.2, "fog-ground-blend": 1 });
        // land first, then the camera drops to eye level once the ground there has loaded
        map.jumpTo({ center: [at.lng, at.lat], zoom: 14, pitch: 0 });
        applyVisRef.current();
        let tries = 0;
        const settle = () => {
          if (!alive || !standRef.current) return;
          look();
          if (++tries < 12) window.setTimeout(settle, tries < 4 ? 250 : 700);
        };
        map.once("idle", settle);
        window.setTimeout(settle, 1200);
      } else {
        standRef.current = null;
        map.setMaxZoom(15);
        map.setCenterClampedToGround(true);
        map.setProjection({ type: "globe" });
        map.dragPan.enable();
        map.touchZoomRotate.enable();
        map.touchZoomRotate.disableRotation();
        map.scrollZoom.enable();
        map.doubleClickZoom.enable();
        map.jumpTo({ center: [eye.lng, eye.lat], zoom: 12.5, pitch: 0, bearing: 0 });
        applyVisRef.current();
      }
      setStanding(!!at);
      root.dataset.standing = at ? "1" : "";
    };
    standActRef.current = {
      go: stand,
      here: () => {
        const c = map.getCenter();
        stand({ lng: c.lng, lat: c.lat });
      },
      walk: m => {
        const t = (eye.bearing * Math.PI) / 180;
        eye.lat += (m * Math.cos(t)) / 111_195;
        eye.lng += (m * Math.sin(t)) / (111_195 * Math.max(0.05, Math.cos((eye.lat * Math.PI) / 180)));
        look();
      },
      rise: k => {
        eye.up = Math.max(3, Math.min(4000, eye.up * k));
        look();
      },
    };
    let turning: { id: number; x: number; y: number } | null = null;
    const onTurnDown = (e: PointerEvent) => {
      if (standRef.current && !turning) turning = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    const onTurn = (e: PointerEvent) => {
      if (!turning || turning.id !== e.pointerId) return;
      eye.bearing -= (e.clientX - turning.x) * 0.22;
      eye.pitch = Math.max(35, Math.min(112, eye.pitch + (e.clientY - turning.y) * 0.18));
      turning = { id: e.pointerId, x: e.clientX, y: e.clientY };
      look();
    };
    const onTurnUp = (e: PointerEvent) => {
      if (turning?.id === e.pointerId) turning = null;
    };
    box.addEventListener("pointerdown", onTurnDown);
    window.addEventListener("pointermove", onTurn);
    window.addEventListener("pointerup", onTurnUp);
    window.addEventListener("pointercancel", onTurnUp);
    applyVisRef.current = applyVisibility;

    /* ── deep time: load the two nearest frames and crossfade between them ── */
    const paleoCache = new Map<number, Promise<GeoJSON.FeatureCollection>>();
    const paleoFrame = (ma: number) => {
      let p = paleoCache.get(ma);
      if (!p) {
        p = fetch(PALEO_URL(ma)).then(r => (r.ok ? (r.json() as Promise<GeoJSON.FeatureCollection>) : Promise.reject(new Error(String(r.status)))));
        p.catch(() => paleoCache.delete(ma));
        paleoCache.set(ma, p);
      }
      return p;
    };
    /* ── ice ages: recolour the heights for that age's sea level ── */
    const applyIce = () => {
      if (!map.getLayer("sealevel")) return;
      const ka = clockState().iceKa;
      map.setLayoutProperty("sealevel", "visibility", ka == null ? "none" : "visible");
      if (ka == null) {
        delete root.dataset.sea;
        return;
      }
      const m = seaLevelAt(ka);
      map.setPaintProperty("sealevel", "color-relief-color", seaLevelRamp(m));
      root.dataset.sea = String(Math.round(m));
    };

    let paleoShown = "";
    let paleoSeq = 0;
    const applyAges = () => {
      if (!map.getLayer("paleo-ocean")) return;
      const ma = clockState().agesMa;
      for (const id of PALEO_LAYERS) map.setLayoutProperty(id, "visibility", ma == null ? "none" : "visible");
      if (ma == null) {
        delete root.dataset.ages;
        return;
      }
      const f0 = Math.min(AGES_MAX_MA, Math.floor(ma / PALEO_STEP_MA) * PALEO_STEP_MA);
      const f1 = Math.min(AGES_MAX_MA, f0 + PALEO_STEP_MA);
      const t = f1 === f0 ? 0 : (ma - f0) / (f1 - f0);
      const key = `${f0},${f1}`;
      const fade = () => {
        map.setPaintProperty("paleo-land-a", "fill-opacity", 0.95 * (1 - t));
        map.setPaintProperty("paleo-edge-a", "line-opacity", 0.85 * (1 - t));
        map.setPaintProperty("paleo-land-b", "fill-opacity", 0.95 * t);
        map.setPaintProperty("paleo-edge-b", "line-opacity", 0.85 * t);
      };
      if (key === paleoShown) {
        fade();
        return;
      }
      const seq = ++paleoSeq;
      Promise.all([paleoFrame(f0), paleoFrame(f1)])
        .then(([a, b]) => {
          if (!alive || seq !== paleoSeq) return;
          (map.getSource("paleo-a") as GeoJSONSource | undefined)?.setData(a);
          (map.getSource("paleo-b") as GeoJSONSource | undefined)?.setData(b);
          paleoShown = key;
          root.dataset.ages = key;
          fade();
          // keep the next older frame warm, so playing forward through time does not stall
          if (f1 + PALEO_STEP_MA <= AGES_MAX_MA) void paleoFrame(f1 + PALEO_STEP_MA).catch(() => {});
          if (f0 - PALEO_STEP_MA >= 0) void paleoFrame(f0 - PALEO_STEP_MA).catch(() => {});
        })
        .catch(() => {
          if (seq === paleoSeq) root.dataset.ages = "error";
        });
    };

    /* ── day and night: the subsolar point and the twilight bands, once a minute ── */
    let nightTimer = 0;
    const updateNight = () => {
      window.clearTimeout(nightTimer);
      if (!alive) return;
      const { sub, features } = nightBands(clockDate());
      subRef.current = sub;
      const edge = (features[0]!.geometry as GeoJSON.Polygon).coordinates[0]!.filter(p => Math.abs(p[1]!) < 90);
      (map.getSource("night") as GeoJSONSource | undefined)?.setData(
        fc([...features, { type: "Feature", geometry: { type: "LineString", coordinates: edge }, properties: { band: -1 } }]),
      );
      (map.getSource("sun") as GeoJSONSource | undefined)?.setData(
        fc([{ type: "Feature", geometry: { type: "Point", coordinates: [sub.lon, sub.lat] }, properties: {} }]),
      );
      root.dataset.subsolar = `${sub.lat.toFixed(2)},${sub.lon.toFixed(2)}`;
      const moon = sublunarPoint(clockDate());
      moonRef.current = moon;
      (map.getSource("moon") as GeoJSONSource | undefined)?.setData(
        fc([{ type: "Feature", geometry: { type: "Point", coordinates: [moon.lon, moon.lat] }, properties: {} }]),
      );
      nightTimer = window.setTimeout(updateNight, NIGHT_EVERY_MS);
    };

    /* ── public live layers: USGS earthquakes and the NOAA aurora forecast, through our server ── */
    let feedTimer = 0;
    let feedsAt = 0;
    const loadFeeds = () => {
      if (!alive || performance.now() - feedsAt < FEED_EVERY_MS - 1000) return;
      feedsAt = performance.now();
      window.clearTimeout(feedTimer);
      const L = layersRef.current;
      const get = (feed: "quakes" | "aurora") =>
        fetch(apiUrl(`/api/earth/${feed}`)).then(r => (r.ok ? (r.json() as Promise<EarthFeed>) : Promise.reject(new Error(String(r.status)))));
      if (L.quakes) {
        void get("quakes")
          .then(d => {
            if (!alive) return;
            quakesRef.current = d;
            const now = Date.now();
            (map.getSource("quakes") as GeoJSONSource | undefined)?.setData(
              fc(
                d.points.map((p, i) => ({
                  type: "Feature" as const,
                  geometry: { type: "Point" as const, coordinates: [p[0], p[1]] },
                  properties: { i, mag: p[2], age: Math.max(0, (now - (p[4] ?? now)) / 3_600_000) },
                })),
              ),
            );
            root.dataset.quakes = String(d.points.length);
          })
          .catch(() => {
            root.dataset.quakes = "error";
          });
      }
      if (L.aurora) {
        void get("aurora")
          .then(d => {
            if (!alive) return;
            (map.getSource("aurora") as GeoJSONSource | undefined)?.setData(
              fc(d.points.map(p => ({ type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [p[0], p[1]] }, properties: { v: p[2] } }))),
            );
            root.dataset.aurora = String(d.points.length);
          })
          .catch(() => {
            root.dataset.aurora = "error";
          });
      }
      feedTimer = window.setTimeout(() => {
        feedsAt = 0;
        if (layersRef.current.quakes || layersRef.current.aurora) loadFeeds();
      }, FEED_EVERY_MS);
    };

    const loadWrecks = () => {
      if (wrecksRef.current) return;
      wrecksRef.current = { fetchedAt: "", source: "", cats: [], rows: [] };
      fetch("/earth/wrecks.json")
        .then(r => r.json() as Promise<WreckSet>)
        .then(w => {
          if (!alive) return;
          wrecksRef.current = w;
          (map.getSource("wrecks") as GeoJSONSource | undefined)?.setData(
            fc(
              w.rows.map((r, i) => ({
                type: "Feature",
                id: i,
                geometry: { type: "Point", coordinates: [r[0], r[1]] },
                properties: { i, cat: r[2], name: r[5] },
              })),
            ),
          );
          root.dataset.wrecks = String(w.rows.length);
          setStatus(s => ({ ...s, wrecks: w.rows.length }));
        })
        .catch(() => {
          wrecksRef.current = null;
        });
    };

    /* ── aircraft polling: our route per cell, every ~10 s, only while visible and zoomed in ── */
    let pollTimer = 0;
    let polling = false;
    const poll = async () => {
      window.clearTimeout(pollTimer);
      pollTimer = 0;
      if (!alive || document.hidden) return;
      if (!isClockLive()) {
        // Aircraft are live only: no asking for them while time is held.
        pollTimer = window.setTimeout(poll, POLL_MS);
        return;
      }
      const z = map.getZoom();
      let cells: ReturnType<typeof cellsForView> = null;
      if (layersRef.current.aircraft && z >= AIRCRAFT_MIN_ZOOM) {
        const b = map.getBounds();
        cells = cellsForView(Math.max(-89.9, b.getSouth()), b.getWest(), Math.min(89.9, b.getNorth()), b.getEast());
      }
      if (!cells) {
        setStatus(s => ({ ...s, note: layersRef.current.aircraft ? "zoom in to see aircraft" : "" }));
        pollTimer = window.setTimeout(poll, POLL_MS);
        return;
      }
      if (polling) return;
      polling = true;
      const results = await Promise.allSettled(
        cells.map(c => fetch(apiUrl(`/api/aircraft?cell=${cellKey(c)}`)).then(r => (r.ok ? (r.json() as Promise<AircraftCell>) : Promise.reject(r.status)))),
      );
      polling = false;
      if (!alive) return;
      const now = Date.now();
      let failed = 0;
      for (const res of results) {
        if (res.status !== "fulfilled") {
          failed++;
          continue;
        }
        const at = Math.min(now, res.value.at || now);
        for (const row of res.value.rows) {
          const p = planesRef.current.get(row[0]);
          const lastFix = p?.trail[p.trail.length - 1];
          if (!p) {
            planesRef.current.set(row[0], { row, at, seen: now, trail: [[row[5], row[4], at]] });
            continue;
          }
          p.row = row;
          p.at = at;
          p.seen = now;
          if (!lastFix || Math.abs(lastFix[0] - row[5]) + Math.abs(lastFix[1] - row[4]) > 0.0005) p.trail.push([row[5], row[4], at]);
          while (p.trail.length > TRAIL_MAX || (p.trail.length > 1 && now - p.trail[0]![2] > TRAIL_AGE_MS)) p.trail.shift();
        }
      }
      for (const [hex, p] of planesRef.current) if (now - p.seen > DROP_AFTER_MS && selRef.current?.kind !== "plane") planesRef.current.delete(hex);
      setStatus(s => ({ ...s, note: failed === results.length ? "aircraft feed unavailable, retrying" : "" }));
      root.dataset.cells = String(cells.length);
      draw();
      pollTimer = window.setTimeout(poll, POLL_MS);
    };
    let moveTimer = 0;
    const onMoveEnd = () => {
      window.clearTimeout(moveTimer);
      moveTimer = window.setTimeout(() => {
        if (!polling) poll();
      }, 450);
    };

    /* ── per-second redraw: dead-reckoned planes, trails, satellites ── */
    let trackAt = 0;
    let trackSim = 0;
    let lastTracks: GeoJSON.Feature[] = [];
    const draw = () => {
      if (!alive || !map.getSource("planes")) return;
      const now = Date.now();
      // The temple's clock: aircraft only while live; satellites only within a few days of today.
      const live = isClockLive();
      const simNow = clockMs();
      const satsKnown = Math.abs(simNow - now) <= SATS_KNOWN_MS;
      const s = selRef.current;
      const b = map.getBounds();
      const planes: GeoJSON.Feature[] = [];
      const trails: GeoJSON.Feature[] = [];
      let inView = 0;
      let unknowns = 0;
      let maxTrail = 0;
      const mid = { x: box.clientWidth / 2, y: box.clientHeight / 2 };
      let nearest: { d: number; x: number; y: number } | null = null;
      for (const [hex, p] of live ? planesRef.current : new Map<string, never>()) {
        const r = p.row;
        const [lat, lon] = deadReckon(r[4], r[5], r[8], r[12] & 2 ? 0 : r[7], Math.min(90, (now - p.at) / 1000));
        const isSel = s?.kind === "plane" && s.hex === hex;
        if (b.contains([lon, lat])) {
          inView++;
          const q = map.project([lon, lat]);
          const d = Math.hypot(q.x - mid.x, q.y - mid.y);
          if (!(r[12] & 2) && (!nearest || d < nearest.d)) nearest = { d, x: q.x, y: q.y };
        }
        const { thing } = identifyAircraft(r);
        if (thing === "unknown" && map.getBounds().contains([lon, lat])) unknowns++;
        planes.push({
          type: "Feature",
          geometry: { type: "Point", coordinates: [lon, lat] },
          properties: {
            hex,
            trk: r[8] < 0 ? 0 : r[8],
            alt: r[6],
            gnd: !!(r[12] & 2),
            mil: !!(r[12] & 1),
            sel: isSel,
            label: thing === "unknown" ? "unidentified" : r[1] || r[2] || "",
            thing,
          },
        });
        if (p.trail.length) {
          const coords = p.trail.map(t => [t[0], t[1]]);
          coords.push([lon, lat]);
          const lons = unwrap(coords.map(c => c[0]!));
          maxTrail = Math.max(maxTrail, coords.length);
          trails.push({
            type: "Feature",
            geometry: { type: "LineString", coordinates: coords.map((c, k) => [lons[k]!, c[1]!]) },
            properties: { sel: isSel },
          });
        }
      }
      (map.getSource("planes") as GeoJSONSource).setData(fc(planes));
      (map.getSource("trails") as GeoJSONSource).setData(fc(trails));
      root.dataset.aircraft = String(inView);
      unknownRef.current = unknowns;
      const np = nearest as { x: number; y: number } | null;
      root.dataset.planePx = np ? `${np.x.toFixed(1)},${np.y.toFixed(1)}` : "";
      root.dataset.aircraftAll = String(planesRef.current.size);
      root.dataset.trailMax = String(maxTrail);
      if (s?.kind === "plane") root.dataset.selTrail = String((planesRef.current.get(s.hex)?.trail.length ?? 0) + 1);

      const t = new Date(simNow);
      const points: GeoJSON.Feature[] = [];
      const recomputeTracks = now - trackAt > 20_000 || Math.abs(simNow - trackSim) > 60_000;
      const tracks: GeoJSON.Feature[] = [];
      for (const sat of satsKnown ? satRecs.current : []) {
        if (!sat.rec) continue;
        const pv = satPos(sat.rec, t);
        if (!pv) continue;
        const g = temeToGeodetic(pv.p, t);
        const isSel = s?.kind === "sat" && s.norad === sat.row[0];
        if (sat.row[0] === 25544) {
          const q = map.project([g.lonDeg, g.latDeg]);
          root.dataset.issPx = `${q.x.toFixed(1)},${q.y.toFixed(1)}`;
        }
        points.push({
          type: "Feature",
          geometry: { type: "Point", coordinates: [g.lonDeg, g.latDeg] },
          properties: { norad: sat.row[0], name: sat.name, sel: isSel },
        });
        tracks.push({
          type: "Feature",
          geometry: { type: "Polygon", coordinates: [circle(g.latDeg, g.lonDeg, RE_KM * Math.acos(RE_KM / (RE_KM + Math.max(0, g.altKm))))] },
          properties: { kind: "footprint", sel: isSel },
        });
        if (recomputeTracks) {
          const periodMs = (1440 / sat.row[4]) * 60_000;
          for (const [from, to, future] of [
            [-0.5, 0, false],
            [0, 1, true],
          ] as const) {
            const pts: Array<[number, number]> = [];
            for (let k = 0; k <= 90; k++) {
              const tt = new Date(simNow + periodMs * (from + ((to - from) * k) / 90));
              const q = satPos(sat.rec, tt);
              if (!q) continue;
              const gg = temeToGeodetic(q.p, tt);
              pts.push([gg.lonDeg, gg.latDeg]);
            }
            const lons = unwrap(pts.map(p => p[0]));
            tracks.push({
              type: "Feature",
              geometry: { type: "LineString", coordinates: pts.map((p, k) => [lons[k]!, p[1]]) },
              properties: { kind: "track", future, sel: isSel, norad: sat.row[0] },
            });
          }
        }
      }
      (map.getSource("sat-points") as GeoJSONSource).setData(fc(points));
      if (recomputeTracks) {
        trackAt = now;
        trackSim = simNow;
        lastTracks = tracks.filter(f => f.properties?.kind === "track");
      }
      (map.getSource("sat-tracks") as GeoJSONSource).setData(fc([...tracks.filter(f => f.properties?.kind === "footprint"), ...lastTracks]));
      root.dataset.sats = String(points.length);
      const sub = subRef.current;
      if (sub) {
        const q = map.project([sub.lon, sub.lat]);
        root.dataset.sunPx = `${q.x.toFixed(1)},${q.y.toFixed(1)}`;
      }

      const u = userRef.current;
      (map.getSource("you") as GeoJSONSource).setData(fc(u ? [{ type: "Feature", geometry: { type: "Point", coordinates: [u.lon, u.lat] }, properties: {} }] : []));
      setStatus(st => (st.aircraft === inView ? st : { ...st, aircraft: inView }));

      // Origin and destination come from our cached route, asked once per callsign when a card opens.
      const cs = s?.kind === "plane" ? planesRef.current.get(s.hex)?.row[1] : "";
      if (cs && !routesRef.current.has(cs)) {
        const r = planesRef.current.get((s as { hex: string }).hex)!.row;
        routesRef.current.set(cs, "loading");
        fetch(apiUrl(`/api/aircraft/flight/${encodeURIComponent(cs)}?lat=${r[4]}&lon=${r[5]}`))
          .then(res => (res.ok ? (res.json() as Promise<{ route: FlightRoute | null }>) : { route: null }))
          .then(j => routesRef.current.set(cs, j.route))
          .catch(() => routesRef.current.set(cs, null))
          .finally(() => drawRef.current());
      }
      const c = buildCardRef.current(s);
      setCard(c);
      if (c) root.dataset.card = c.title;
      else delete root.dataset.card;
    };
    drawRef.current = draw;

    let drawTimer = 0;
    const loopDraw = () => {
      window.clearTimeout(drawTimer);
      if (!alive || document.hidden) return;
      draw();
      drawTimer = window.setTimeout(loopDraw, map.getZoom() >= 9 ? 250 : 1000);
    };

    /* ── taps ── */
    const onClick = (e: maplibregl.MapMouseEvent) => {
      if (standRef.current) return;
      if (pickSpotRef.current) {
        pickSpotRef.current = false;
        setPickSpot(false);
        stand({ lng: e.lngLat.lng, lat: e.lngLat.lat });
        return;
      }
      const r = 14;
      const box: [[number, number], [number, number]] = [
        [e.point.x - r, e.point.y - r],
        [e.point.x + r, e.point.y + r],
      ];
      const ids = ["planes", "sat-points", "wrecks", "sun", "moon", "quakes", "gauges", "rides", "ride-icons"].filter(id => map.getLayer(id) && map.getLayoutProperty(id, "visibility") !== "none");
      const feats = map.queryRenderedFeatures(box, { layers: ids });
      let best: { f: MapGeoJSONFeature; d: number } | null = null;
      for (const f of feats) {
        if (f.geometry.type !== "Point") continue;
        const pt = map.project(f.geometry.coordinates as [number, number]);
        const d = Math.hypot(pt.x - e.point.x, pt.y - e.point.y) - (f.layer.id === "wrecks" || f.layer.id === "quakes" ? 0 : f.layer.id === "sun" || f.layer.id === "moon" ? 2 : 4);
        if (!best || d < best.d) best = { f, d };
      }
      if (!best) return;
      const pr = best.f.properties as Record<string, unknown>;
      if (best.f.layer.id === "rides" || best.f.layer.id === "ride-icons") setSel({ kind: "ride", id: String(pr.id) });
      else if (best.f.layer.id === "gauges") setSel({ kind: "gauge", id: String(pr.id) });
      else if (best.f.layer.id === "planes") setSel({ kind: "plane", hex: String(pr.hex) });
      else if (best.f.layer.id === "sat-points") setSel({ kind: "sat", norad: Number(pr.norad) });
      else if (best.f.layer.id === "sun") setSel({ kind: "sun" });
      else if (best.f.layer.id === "moon") setSel({ kind: "moon" });
      else if (best.f.layer.id === "quakes") setSel({ kind: "quake", i: Number(pr.i) });
      else setSel({ kind: "wreck", i: Number(pr.i) });
    };

    const onZoom = (e: { originalEvent?: unknown }) => {
      root.dataset.zoom = map.getZoom().toFixed(2);
      if (!e.originalEvent || standRef.current || performance.now() - openedAt < 900) return;
      if (map.getZoom() < CLOSE_ZOOM) onCloseRef.current();
    };

    const onVisibility = () => {
      if (document.hidden) {
        window.clearTimeout(pollTimer);
        window.clearTimeout(drawTimer);
      } else {
        poll();
        loopDraw();
        updateNight();
      }
    };

    let loaded = false;
    let fellBack = false;
    const fallBackToOfflineBase = () => {
      if (fellBack || loaded || !alive) return;
      fellBack = true;
      void loadOfflineMapStyle().then(style => {
        if (!style || !alive || loaded) return;
        map.setStyle(style);
        setOfflineBase(true);
      });
    };
    if (typeof navigator !== "undefined" && navigator.onLine === false) fallBackToOfflineBase();

    map.on("load", () => {
      if (!alive) return;
      loaded = true;
      try {
        addLayers();
      } catch (err) {
        // MapLibre swallows errors thrown in its load handler: say so, or the map hangs on "opening".
        console.error("earth map layers failed", err);
      }
      if (!reduceMotion) map.easeTo({ zoom: 2.6, duration: 1100 });
      else map.jumpTo({ zoom: 2.6 });
      poll();
      loopDraw();
    });
    map.on("error", () => {
      /* before the first load this is the tile server out of reach: draw the built-in world map.
         After it, tile hiccups: MapLibre retries; nothing to show the reader. */
      fallBackToOfflineBase();
    });
    map.on("moveend", onMoveEnd);
    map.on("dragstart", () => {
      followRef.current = false;
      setFollowing(false);
    });
    map.on("zoom", onZoom);
    map.on("zoomend", () => loaded && !standRef.current && applyRelief());
    map.on("moveend", () => loaded && loadGauges());
    map.on("moveend", () => loaded && layersRef.current.transit && loadRides());
    map.on("moveend", () => loaded && sayPhoto());
    map.on("pitchend", () => loaded && applyVisibility());
    map.on("click", onClick);
    document.addEventListener("visibilitychange", onVisibility);
    // A date picked or time frozen anywhere: redraw the day side, the satellites and the planes.
    const eraOf = () => (clockState().agesMa != null ? "deep" : clockState().iceKa != null ? "ice" : "now");
    let eraWas = eraOf();
    const offClock = subscribeClock(() => {
      if (!loaded) return;
      const era = eraOf();
      if (era !== eraWas) {
        applyVisibility();
        // stepping into deep or ice-age time: pull back to see whole continents and shelves
        if (era !== "now" && map.getZoom() > 2) {
          if (reduceMotion) map.jumpTo({ zoom: 1.6 });
          else map.easeTo({ zoom: 1.6, duration: 900 });
        }
      }
      eraWas = era;
      applyAges();
      applyIce();
      updateNight();
      draw();
    });

    return () => {
      alive = false;
      offClock();
      window.clearTimeout(pollTimer);
      window.clearTimeout(drawTimer);
      window.clearTimeout(moveTimer);
      window.clearTimeout(nightTimer);
      window.clearTimeout(feedTimer);
      window.clearTimeout(flowTimer);
      box.removeEventListener("pointerdown", onTurnDown);
      window.removeEventListener("pointermove", onTurn);
      window.removeEventListener("pointerup", onTurnUp);
      window.removeEventListener("pointercancel", onTurnUp);
      document.removeEventListener("visibilitychange", onVisibility);
      map.remove();
      mapRef.current = null;
    };
    // The map is created once per opening; center is only the starting view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flyToUser = () => {
    const u = userRef.current;
    const map = mapRef.current;
    if (!u || !map) return;
    followRef.current = true;
    setFollowing(true);
    const zoom = Math.max(map.getZoom(), 7);
    if (reduceMotion) map.jumpTo({ center: [u.lon, u.lat], zoom });
    else map.flyTo({ center: [u.lon, u.lat], zoom, duration: 2200 });
  };

  const toggleLayer = (id: LayerId) => {
    const next = { ...layersRef.current, [id]: !layersRef.current[id] };
    layersRef.current = next;
    setLayers(next);
    applyVisRef.current();
  };

  useEffect(() => {
    drawRef.current();
  }, [sel]);

  /** The open card, rebuilt with every redraw. */
  useEffect(() => {
  buildCardRef.current = (sel: Sel | null): Card | null => {
    if (!sel) return null;
    const u = userRef.current;
    const now = Date.now();
    if (sel.kind === "plane") {
      const p = planesRef.current.get(sel.hex);
      if (!p) return null;
      const r = p.row;
      const ground = !!(r[12] & 2);
      const [lat, lon] = deadReckon(r[4], r[5], r[8], ground ? 0 : r[7], Math.min(90, (now - p.at) / 1000));
      const id = identifyAircraft(r);
      const rows: CardRow[] = [
        ["What it is", id.what],
        ["Airline or operator", id.who ?? "not in the public data", !id.who],
        ...(id.note ? ([[id.unidentified ? "Unidentified" : "Note", id.note]] as CardRow[]) : []),
        ["Altitude", altitudeLabel(r[6], ground)],
        ["Speed", `${fmtInt(r[7])} kt · ${fmtInt(r[7] * 1.852)} km/h`],
        ["Heading", r[8] >= 0 ? `${Math.round(r[8])}°` : "—"],
      ];
      if (!ground && r[9]) rows.push(["Climb", `${r[9] > 0 ? "+" : "−"}${fmtInt(Math.abs(r[9]))} ft/min`]);
      if (r[3] || r[13]) rows.push(["Model", [r[3], r[13]].filter(Boolean).join(" · ")]);
      if (r[2]) rows.push(["Registration", r[2]]);
      if (r[14] && r[14] !== id.who) rows.push(["Registered to", r[14]]);
      if (r[12] & 1) rows.push(["Military", "yes (adsb.lol database)"]);
      const route = r[1] ? routesRef.current.get(r[1]) : undefined;
      if (route === "loading") rows.push(["Route", "looking up…"]);
      else if (route) {
        const { sure } = routeCheck(route, lat, lon);
        rows.push(["From", `${route.from.iata || route.from.icao} · ${route.from.city || route.from.name}`, !sure]);
        rows.push(["To", `${route.to.iata || route.to.icao} · ${route.to.city || route.to.name}`, !sure]);
        if (!sure) rows.push(["Route note", "route from callsign, may not match", true]);
      } else if (r[1]) rows.push(["Route", "not in the open route data"]);
      if (u) rows.push(["From you", fmtKm(haversineKm(u.lat, u.lon, lat, lon))]);
      rows.push(["Position", `${lat.toFixed(3)}°, ${lon.toFixed(3)}°`]);
      if (r[11]) rows.push(["Squawk", r[11]]);
      rows.push(["ICAO hex", r[0].toUpperCase()]);
      rows.push(["Trail", `${p.trail.length + 1} points · ${Math.max(0, Math.round((now - p.trail[0]![2]) / 1000))} s`]);
      rows.push(["Report age", `${Math.max(0, Math.round((now - p.at) / 1000))} s`]);
      return { title: r[1] || r[2] || r[0].toUpperCase(), sub: [id.who, id.what].filter(Boolean).join(" · "), rows };
    }
    if (sel.kind === "sat") {
      const sat = satRecs.current.find(s => s.row[0] === sel.norad);
      if (!sat?.rec) return null;
      const t = new Date(clockMs());
      const pv = propagate(sat.rec, t);
      const p = pv?.position;
      const v = pv?.velocity;
      if (!p || typeof p !== "object" || !v || typeof v !== "object") return null;
      const m = measureSat(sat.row, p as { x: number; y: number; z: number }, v as { x: number; y: number; z: number }, t);
      const g = temeToGeodetic(p as { x: number; y: number; z: number }, t);
      const foot = RE_KM * Math.acos(RE_KM / (RE_KM + Math.max(0, g.altKm)));
      const cat = satcatFor(sat.row[0], API_BASE, () => drawRef.current());
      const rows: Array<[string, string]> = [
        ...orbitRows(identifyOrbit(sat.row[1], cat), cat === undefined),
        ["Altitude", fmtKm(m.altKm)],
        ["Speed", `${m.speedKmS.toFixed(2)} km/s`],
        ["Orbit", `${m.periodMin.toFixed(1)} min`],
        ["Inclination", `${m.incDeg.toFixed(1)}°`],
        ["Over", `${g.latDeg.toFixed(2)}°, ${g.lonDeg.toFixed(2)}°`],
        ["Seen from", `within ${fmtInt(foot)} km of the ground track`],
      ];
      if (u) rows.push(["From you", fmtKm(Math.hypot(haversineKm(u.lat, u.lon, g.latDeg, g.lonDeg), m.altKm))]);
      rows.push(["NORAD id", String(m.norad)]);
      return { title: sat.name, sub: `${ORBIT_CLASS_LABEL[m.cls]} · ${sat.row[1]}`, rows };
    }
    if (sel.kind === "ride") {
      const r = ridesRef.current.points.find(x => x[2] === sel.id);
      if (!r) return null;
      const rows: CardRow[] = [];
      if (r[5] !== null) rows.push(["Speed", `${r[5]} km/h`]);
      if (r[4] !== null) rows.push(["Heading", `${r[4]}°`]);
      rows.push(["Vehicle", r[2] || "—"], ["Shared by", ridesRef.current.sources.join(", ")]);
      return { title: r[3] ? (r[6] === "train" ? r[3] : `Line ${r[3]}`) : "In service", sub: r[6] ? r[6][0]!.toUpperCase() + r[6].slice(1) : "Public transport", rows };
    }
    if (sel.kind === "gauge") {
      const g = gaugesRef.current.find(x => x[5] === sel.id);
      if (!g) return null;
      const rows: CardRow[] = [
        ["Water level", `${g[3].toFixed(2)} ft · ${(g[3] * 0.3048).toFixed(2)} m on this gauge`],
        ["Last 6 hours", g[6] == null ? "—" : Math.abs(g[6]) < 0.05 ? "steady" : `${g[6] > 0 ? "rising" : "falling"} ${Math.abs(g[6]).toFixed(2)} ft`],
        ["Read at", g[4] ? new Date(g[4]).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—"],
        ["Source", `USGS gauge ${g[5]} · may be revised`],
        ["Note", "Each gauge has its own zero. For flood warnings, follow the National Weather Service."],
      ];
      return { title: g[2], sub: "River or lake gauge", rows };
    }
    if (sel.kind === "sun") {
      const s = subRef.current;
      if (!s) return null;
      const rows: CardRow[] = [
        ["Over", `${Math.abs(s.lat).toFixed(2)}° ${s.lat >= 0 ? "N" : "S"}, ${Math.abs(s.lon).toFixed(2)}° ${s.lon >= 0 ? "E" : "W"}`],
        ["Local solar time", "12:00 here, solar noon"],
      ];
      if (u) {
        const el = sunElevation(u.lat, u.lon, s);
        rows.push(["Your solar time", fmtSolarTime(solarTimeHours(u.lon, s.lon))]);
        rows.push(["Sun from you", `${el >= 0 ? "" : "−"}${Math.abs(el).toFixed(1)}° · ${lightAt(el)}`]);
        rows.push(["From you", fmtKm(haversineKm(u.lat, u.lon, s.lat, s.lon))]);
      }
      const c = mapRef.current?.getCenter();
      if (c) rows.push(["Map centre", `${fmtSolarTime(solarTimeHours(c.lng, s.lon))} solar time · ${lightAt(sunElevation(c.lat, c.lng, s))}`]);
      rows.push(["Sun distance", `${s.distAu.toFixed(4)} AU · ${((s.distAu * 149_597_870.7) / 299_792.458 / 60).toFixed(1)} light-min`]);
      rows.push(["Shading", "night, then civil, nautical and astronomical twilight, updated each minute"]);
      return { title: "Sun overhead here", sub: "Subsolar point", rows };
    }
    if (sel.kind === "moon") {
      const m = moonRef.current;
      if (!m) return null;
      const rows: CardRow[] = [
        ["Over", `${Math.abs(m.lat).toFixed(2)}° ${m.lat >= 0 ? "N" : "S"}, ${Math.abs(m.lon).toFixed(2)}° ${m.lon >= 0 ? "E" : "W"}`],
        ["Moon distance", fmtKm(m.distKm)],
      ];
      if (u) rows.push(["From you", fmtKm(haversineKm(u.lat, u.lon, m.lat, m.lon))]);
      rows.push(["Note", "Where the Moon stands straight overhead; it moves west about 15° an hour"]);
      return { title: "Moon overhead here", sub: "Sublunar point", rows };
    }
    if (sel.kind === "quake") {
      const q = quakesRef.current?.points[sel.i];
      if (!q) return null;
      const hours = q[4] ? (Date.now() - q[4]) / 3_600_000 : null;
      const rows: CardRow[] = [["Magnitude", `M ${q[2].toFixed(1)}`]];
      if (hours != null) rows.push(["When", hours < 1 ? `${Math.max(1, Math.round(hours * 60))} min ago` : `${Math.round(hours)} h ago`]);
      rows.push(["Position", `${q[1].toFixed(3)}°, ${q[0].toFixed(3)}°`]);
      if (u) rows.push(["From you", fmtKm(haversineKm(u.lat, u.lon, q[1], q[0]))]);
      rows.push(["Source", "USGS, magnitude 2.5 and up, past day"]);
      return { title: q[3] || "Earthquake", sub: "Earthquake", rows };
    }
    if (sel.kind !== "wreck") return null;
    const w = wrecksRef.current?.rows[sel.i];
    if (!w) return null;
    const rows: Array<[string, string]> = [["Kind", wrecksRef.current!.cats[w[2]] ?? "wreck"]];
    if (w[3] !== null) rows.push(["Depth over it", `${w[3]} m`]);
    if (w[4] && WATLEV[w[4]]) rows.push(["Water", WATLEV[w[4]]!]);
    if (w[6]) rows.push(["Charted", String(w[6])]);
    rows.push(["Position", `${w[1].toFixed(4)}°, ${w[0].toFixed(4)}°`]);
    if (u) rows.push(["From you", fmtKm(haversineKm(u.lat, u.lon, w[1], w[0]))]);
    rows.push(["Source", "NOAA nautical charts"]);
    rows.push(["Note", "Not for navigation"]);
    return { title: w[5] || "Unnamed wreck", sub: "Shipwreck", rows };
  };
  }, []);

  return (
    <div ref={rootRef} className={`onyx-orr-map${bare ? " bare" : ""}`} data-testid="earth-map">
      <div ref={boxRef} className="onyx-orr-map-box" />
      <header className="onyx-orr-head">
        <button type="button" className="onyx-orr-back" onClick={onClose} aria-label="Back to the globe">
          ‹
        </button>
        <p className="onyx-orr-title">
          Earth map
        </p>
        <span />
      </header>
      <button type="button" className="onyx-map-bare" aria-label={bare ? "Show the map controls" : "Hide the map controls"} data-testid="bare" onClick={() => setBare(b => !b)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
          <circle cx="12" cy="12" r="2.8" />
          {bare ? null : <path d="M4 20 20 4" />}
        </svg>
        <span>{bare ? "Show" : "Hide"}</span>
      </button>

      {card ? (
        <section className="onyx-orr-card" aria-label={`Measurements: ${card.title}`}>
          <header>
            <div>
              <h2>{card.title}</h2>
              <p>{card.sub}</p>
            </div>
            <button type="button" className="onyx-orr-card-x" onClick={() => setSel(null)} aria-label="Close measurements">
              ×
            </button>
          </header>
          <dl>
            {card.rows.map(([k, v, dim]) => (
              <div key={k} className={dim ? "onyx-orr-dim" : undefined}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <div className="onyx-orr-panel">
        <div className="onyx-orr-row onyx-orr-tools">
          <button type="button" className={`onyx-orr-chip${layersOpen ? " on" : ""}`} aria-expanded={layersOpen} onClick={() => setLayersOpen(o => !o)}>
            Layers
          </button>
          <PneumaWhen by="earth" />
          <button
            type="button"
            className={`onyx-orr-chip${clock.agesMa != null ? " on" : ""}`}
            aria-pressed={clock.agesMa != null}
            data-testid="ages-toggle"
            title="Deep time: the continents as they were, back to Pangea (250 million years ago)"
            onClick={() => {
              setAgesPlaying(false);
              setAges(clock.agesMa == null ? AGES_MAX_MA : null);
            }}
          >
            Ages
          </button>
          <button
            type="button"
            className={`onyx-orr-chip${clock.iceKa != null ? " on" : ""}`}
            aria-pressed={clock.iceKa != null}
            data-testid="ice-toggle"
            title="Ice ages: the sea as it was over the last 140,000 years (land bridges at the last ice age)"
            onClick={() => {
              setAgesPlaying(false);
              setIce(clock.iceKa == null ? ICE_START_KA : null);
            }}
          >
            Ice ages
          </button>
          <button type="button" className={`onyx-orr-chip${shape ? " on" : ""}`} aria-pressed={shape} data-testid="shape-toggle" onClick={() => {
            const on = !shape;
            setShape(on);
            if (on && !layersRef.current.relief) toggleLayer("relief");
            if (!on) {
              seaRef.current = 0;
              setSea(0);
              if (layersRef.current.relief) toggleLayer("relief");
              else applyVisRef.current();
              if (mapRef.current && !standing) mapRef.current.easeTo({ pitch: 0, bearing: 0, padding: { top: 0, right: 0, left: 0, bottom: 0 }, duration: reduceMotion ? 0 : 700 });
            } else mapRef.current?.easeTo({ pitch: 50, padding: { top: 0, right: 0, left: 0, bottom: 300 }, duration: reduceMotion ? 0 : 900 });
          }}>
            Shape the Earth
          </button>
          <button
            type="button"
            className={`onyx-orr-chip${standing || pickSpot ? " on" : ""}`}
            aria-pressed={standing}
            data-testid="stand"
            onClick={() => {
              if (standing) return standActRef.current?.go(null);
              pickSpotRef.current = !pickSpot;
              setPickSpot(!pickSpot);
            }}
          >
            {standing ? "Back to the map" : pickSpot ? "Tap a spot…" : "Stand here"}
          </button>
          {hasUser ? (
            <button type="button" className={`onyx-orr-chip${following ? " on" : ""}`} aria-pressed={following} onClick={flyToUser}>
              {following ? "Following you" : "Near you"}
            </button>
          ) : null}
          <span className="onyx-orr-date" aria-live="polite">
            {!status.ready
              ? "opening the map…"
              : offlineBase
                ? "offline · built-in world map; detail, aircraft and seafloor need a connection"
                : typeof navigator !== "undefined" && navigator.onLine === false
                  ? "offline · places you've viewed are kept; aircraft and seafloor need a connection"
                  : clock.agesMa != null
                    ? ageLabel(clock.agesMa)
                    : clock.iceKa != null
                      ? iceAgeLabel(clock.iceKa)
                      : heldNote || status.note || ridesNote || photoNote || (layers.aircraft ? `${fmtInt(status.aircraft)} aircraft in view${unknownRef.current ? ` · ${unknownRef.current} unidentified` : ""}` : "aircraft hidden")}
          </span>
        </div>
        {standing ? (
          <div className="onyx-orr-row" role="group" aria-label="Move around">
            <button type="button" className="onyx-orr-chip" onClick={() => standActRef.current?.walk(40)}>Walk ahead</button>
            <button type="button" className="onyx-orr-chip" onClick={() => standActRef.current?.walk(-40)}>Step back</button>
            <button type="button" className="onyx-orr-chip" onClick={() => standActRef.current?.rise(1.8)}>Rise</button>
            <button type="button" className="onyx-orr-chip" onClick={() => standActRef.current?.rise(1 / 1.8)}>Lower</button>
          </div>
        ) : null}
        {shape && !standing && clock.agesMa == null && clock.iceKa == null ? (
          <div className="onyx-map-shape" role="group" aria-label="Shape the Earth">
            <label>
              <span>Mountains <b>{stretch === 0 ? "flat" : `×${stretch.toFixed(1)}`}</b></span>
              <input className="onyx-orr-scrub" type="range" min={0} max={5} step={0.1} value={stretch} aria-valuetext={stretch === 0 ? "flat" : `${stretch.toFixed(1)} times`} data-testid="stretch" onChange={e => {
                stretchRef.current = Number(e.target.value);
                setStretch(stretchRef.current);
                applyVisRef.current();
              }} />
            </label>
            <label>
              <span>Water <b>{drainLabel(sea)}</b></span>
              <input className="onyx-orr-scrub" type="range" min={0} max={100} step={1} value={Math.round(100 * Math.pow(-sea / DRAIN_MAX_M, 0.6))} aria-valuetext={drainLabel(sea)} data-testid="drain" onChange={e => {
                seaRef.current = -Math.round(DRAIN_MAX_M * Math.pow(Number(e.target.value) / 100, 1 / 0.6));
                setSea(seaRef.current);
                applyVisRef.current();
              }} />
            </label>
          </div>
        ) : null}
        {clock.agesMa != null ? (
          <div className="onyx-orr-row onyx-orr-time" role="group" aria-label="Deep time">
            <button
              type="button"
              className="onyx-orr-chip"
              data-testid="ages-play"
              onClick={() => {
                if (!agesPlaying && (clock.agesMa ?? 0) <= 0) setAges(AGES_MAX_MA);
                setAgesPlaying(p => !p);
              }}
            >
              {agesPlaying ? "Pause" : "Play"}
            </button>
            <input
              className="onyx-orr-scrub"
              type="range"
              min={0}
              max={AGES_MAX_MA}
              step={1}
              value={AGES_MAX_MA - Math.round(clock.agesMa)}
              aria-label="Deep time: Pangea on the left, today on the right"
              aria-valuetext={ageLabel(clock.agesMa)}
              data-testid="ages-scrub"
              onChange={e => {
                setAgesPlaying(false);
                setAges(AGES_MAX_MA - Number(e.target.value));
              }}
            />
          </div>
        ) : null}
        {clock.iceKa != null ? (
          <div className="onyx-orr-row onyx-orr-time" role="group" aria-label="Ice ages">
            <button
              type="button"
              className="onyx-orr-chip"
              data-testid="ice-play"
              onClick={() => {
                if (!agesPlaying && (clock.iceKa ?? 0) <= 0) setIce(ICE_MAX_KA);
                setAgesPlaying(p => !p);
              }}
            >
              {agesPlaying ? "Pause" : "Play"}
            </button>
            <input
              className="onyx-orr-scrub"
              type="range"
              min={0}
              max={ICE_MAX_KA}
              step={0.5}
              value={ICE_MAX_KA - clock.iceKa}
              aria-label="Ice ages: 140,000 years ago on the left, today on the right"
              aria-valuetext={iceAgeLabel(clock.iceKa)}
              data-testid="ice-scrub"
              onChange={e => {
                setAgesPlaying(false);
                setIce(ICE_MAX_KA - Number(e.target.value));
              }}
            />
          </div>
        ) : null}
        {layersOpen ? (
          <div className="onyx-orr-row onyx-orr-layers" role="group" aria-label="Map layers">
            {LAYERS.map(l => (
              <button
                key={l.id}
                type="button"
                className={`onyx-orr-chip${layers[l.id] ? " on" : ""}`}
                aria-pressed={layers[l.id]}
                data-layer={l.id}
                onClick={() => toggleLayer(l.id)}
              >
                {l.label}
              </button>
            ))}
            <button type="button" className="onyx-orr-chip ghost" disabled aria-disabled="true" title="Ships need a live AIS feed; coming later">
              Ships (coming)
            </button>
          </div>
        ) : null}
        <p className="onyx-orr-hint">{standing ? "drag to look around · the ground and buildings are real shapes" : pickSpot ? "tap the place you want to stand" : shape ? "slide to stretch the mountains or drain the sea · heights are exaggerated from far away so you can see them" : "drag to move · pinch out to the globe · tap a plane, helicopter, drone, satellite, bus, wreck, quake or gauge"}</p>
        <p className="onyx-orr-credit">
          Aircraft: adsb.lol (<a href={ODBL} target="_blank" rel="noopener noreferrer">ODbL</a>) · Map:{offlineBase ? " Natural Earth ·" : ""} OpenFreeMap © OpenMapTiles ©{" "}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> · Seafloor:
          GEBCO{photoNote ? ` · Photos: ${photoNote.slice(7).split(" · ")[0]}` : ""} · Wrecks: NOAA{status.wrecks ? ` (${fmtInt(status.wrecks)}, US charts)` : ""}, not for navigation · Orbits:
          CelesTrak{layers.relief || layers.heights || sea < 0 || standing ? " · Heights: Terrain Tiles on AWS (GEBCO, SRTM, ETOPO1, USGS and others)" : ""}{layers.currents ? ` · Currents: ${currentsAt || "asking NOAA…"}` : ""}{layers.water ? " · River levels: USGS, zoom in over the US" : ""}{layers.quakes ? " · Earthquakes: USGS" : ""}{layers.aurora ? " · Aurora forecast: NOAA SWPC (OVATION)" : ""}{layers.clouds || layers.rain || layers.snow || layers.lights ? " · Imagery: NASA GIBS (VIIRS, MODIS, GPM IMERG, Black Marble 2016), yesterday's where daily" : ""}{clock.agesMa != null ? " · Ancient coastlines: Müller et al. 2019 via GPlates (EarthByte), CC BY 4.0" : ""}
          {clock.iceKa != null ? " · Heights: Terrain Tiles on AWS (GEBCO, SRTM, ETOPO1 and others) · Sea level: approximate, after Lambeck et al. 2014 and Spratt & Lisiecki 2016" : ""} ·{" "}
          <a href="/credits">Credits</a>
        </p>
      </div>
    </div>
  );
}
