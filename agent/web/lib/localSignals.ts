import {
  deviceHeadingDeg,
  devicePitchDeg,
  deviceViewAltAz,
  deviceViewEnu,
} from "./deviceOrientation";
import { GeoFixFilter, OrientationFilter } from "./sensorSmoothing";

export type LocalSignals = {
  location: GeoFix;
  emf: {
    magneticFieldUt: number | null;
    method: string;
  };
  network: {
    effectiveType: string | null;
    downlinkMbps: number | null;
    rttMs: number | null;
    hint5G: string;
  };
};

export type GeoFix = {
  latitude: number | null;
  longitude: number | null;
  accuracyM: number | null;
  altitudeM: number | null;
  altitudeAccuracyM: number | null;
  speedMps: number | null;
  headingDeg: number | null;
  timestampMs: number | null;
};

const EMPTY_GEO: GeoFix = {
  latitude: null,
  longitude: null,
  accuracyM: null,
  altitudeM: null,
  altitudeAccuracyM: null,
  speedMps: null,
  headingDeg: null,
  timestampMs: null,
};

const GEO_SNAPSHOT_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 12000,
  maximumAge: 0,
};

/** Watch stream: allow a recent cached fix to reduce chip churn and jitter. */
const GEO_WATCH_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15000,
  maximumAge: 5000,
};

function coordsToFix(coords: GeolocationCoordinates, timestampMs: number): GeoFix {
  return {
    latitude: coords.latitude,
    longitude: coords.longitude,
    accuracyM: Number.isFinite(coords.accuracy) ? coords.accuracy : null,
    altitudeM: coords.altitude != null && Number.isFinite(coords.altitude) ? coords.altitude : null,
    altitudeAccuracyM: coords.altitudeAccuracy != null && Number.isFinite(coords.altitudeAccuracy)
      ? coords.altitudeAccuracy
      : null,
    speedMps: coords.speed != null && Number.isFinite(coords.speed) ? coords.speed : null,
    headingDeg: coords.heading != null && Number.isFinite(coords.heading) ? coords.heading : null,
    timestampMs,
  };
}

type DeviceOrientationEventWithCompass = DeviceOrientationEvent & {
  webkitCompassHeading?: number;
};

type DeviceOrientationEventStatic = {
  requestPermission?: () => Promise<"granted" | "denied">;
};

type NetworkInformation = {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
};

type NavigatorWithNetwork = Navigator & {
  connection?: NetworkInformation;
  mozConnection?: NetworkInformation;
  webkitConnection?: NetworkInformation;
};

type MagnetometerReading = {
  x: number;
  y: number;
  z: number;
  start: () => void;
  stop: () => void;
  addEventListener: (name: string, cb: () => void, opts?: { once?: boolean }) => void;
};

type WindowWithSensors = Window & {
  Magnetometer?: new (opts?: { frequency?: number }) => MagnetometerReading;
};

export function getNetworkInfo(): LocalSignals["network"] {
  const nav = navigator as NavigatorWithNetwork;
  const conn = nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
  const effectiveType = conn?.effectiveType ?? null;
  const downlinkMbps = typeof conn?.downlink === "number" ? conn.downlink : null;
  const rttMs = typeof conn?.rtt === "number" ? conn.rtt : null;

  const hint5G = effectiveType === "4g"
    ? "Potential high-throughput connection (browser does not expose exact 5G radio state)."
    : "No 5G-grade hint exposed by browser network APIs.";

  return { effectiveType, downlinkMbps, rttMs, hint5G };
}

export async function getLocation(): Promise<GeoFix> {
  if (!("geolocation" in navigator)) {
    return { ...EMPTY_GEO };
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(coordsToFix(pos.coords, pos.timestamp)),
      () => resolve({ ...EMPTY_GEO }),
      GEO_SNAPSHOT_OPTIONS,
    );
  });
}

/** Continuous position stream with stationary jitter filtering. */
export function watchLocation(onFix: (fix: GeoFix) => void, onError?: () => void): () => void {
  if (!("geolocation" in navigator)) return () => {};

  const filter = new GeoFixFilter();
  const id = navigator.geolocation.watchPosition(
    (pos) => {
      const raw = coordsToFix(pos.coords, pos.timestamp);
      const smoothed = filter.filter(raw);
      if (smoothed) onFix(smoothed);
    },
    () => onError?.(),
    GEO_WATCH_OPTIONS,
  );
  return () => {
    filter.reset();
    navigator.geolocation.clearWatch(id);
  };
}

// iOS 13+ requires this to be called from a user gesture (a click handler,
// not an effect) before "deviceorientation" will ever fire. Other browsers
// don't expose requestPermission at all, so this resolves true immediately.
export async function requestOrientationPermission(): Promise<boolean> {
  const DOE = (typeof DeviceOrientationEvent !== "undefined" ? DeviceOrientationEvent : undefined) as
    (typeof DeviceOrientationEvent & DeviceOrientationEventStatic) | undefined;
  if (DOE && typeof DOE.requestPermission === "function") {
    try {
      return (await DOE.requestPermission()) === "granted";
    } catch {
      return false;
    }
  }
  return typeof window !== "undefined" && "DeviceOrientationEvent" in window;
}

function headingFromOrientation(event: DeviceOrientationEventWithCompass): number | null {
  return deviceHeadingDeg(event);
}

function pitchFromOrientation(event: DeviceOrientationEvent): number | null {
  return devicePitchDeg(event);
}

import { resolveHeldCompassDeg, shortestOffsetDeg, type SkyPoseHint } from "./orientationCalibration";

export type DeviceOrientationReading = {
  /** Continuous look direction (east, north, up). */
  view: import("./sphericalView").Vec3 | null;
  roll: number;
  heading: number | null;
  pitch: number | null;
  viewAz: number | null;
  viewAlt: number | null;
  beta: number | null;
  gamma: number | null;
  pose: SkyPoseHint;
  /** Heading for a compass dial, right in any hold: flat, tilted, upright or sideways. */
  compass: number | null;
};

export { deviceViewAltAz } from "./deviceOrientation";

// Continuous heading + pitch from device tilt — call requestOrientationPermission() first.
export function watchDeviceOrientation(
  onReading: (reading: DeviceOrientationReading) => void,
): () => void {
  let compass: number | null = null;
  const filter = new OrientationFilter(reading => onReading({ ...reading, compass }));
  const onOrientation = (event: Event) => {
    const e = event as DeviceOrientationEventWithCompass;
    // Android fires both absolute + relative; skip relative unless it carries webkit
    // (iOS). Losing webkit was dropping the only true-north lock on iPhone.
    const hasWebkit =
      typeof e.webkitCompassHeading === "number" && Number.isFinite(e.webkitCompassHeading);
    if (event.type === "deviceorientation" && hasAbsoluteListener && !hasWebkit) {
      return;
    }
    const view = deviceViewEnu(e);
    if (!view) return;
    const held = resolveHeldCompassDeg(e, window.screen?.orientation?.angle ?? 0);
    if (held != null) {
      compass = compass == null ? held : (((compass + shortestOffsetDeg(held - compass) * 0.3) % 360) + 360) % 360;
    }
    const beta = typeof e.beta === "number" && Number.isFinite(e.beta) ? e.beta : null;
    const gamma = typeof e.gamma === "number" && Number.isFinite(e.gamma) ? e.gamma : null;
    filter.push({ view, roll: 0, beta, gamma });
  };
  const hasAbsoluteListener = typeof window !== "undefined" && "ondeviceorientationabsolute" in window;
  window.addEventListener("deviceorientation", onOrientation, true);
  if (hasAbsoluteListener) {
    window.addEventListener("deviceorientationabsolute", onOrientation, true);
  }
  return () => {
    filter.destroy();
    window.removeEventListener("deviceorientation", onOrientation, true);
    if (hasAbsoluteListener) {
      window.removeEventListener("deviceorientationabsolute", onOrientation, true);
    }
  };
}

/** @deprecated Use watchDeviceOrientation */
export function watchCompassHeading(onHeading: (headingDeg: number | null) => void): () => void {
  return watchDeviceOrientation(({ heading }) => onHeading(heading));
}

export async function getMagneticField(): Promise<LocalSignals["emf"]> {
  const w = window as WindowWithSensors;
  const MagnetometerCtor = w.Magnetometer;
  if (!MagnetometerCtor) {
    return { magneticFieldUt: null, method: "magnetometer-api-unavailable" };
  }

  return new Promise((resolve) => {
    try {
      const sensor = new MagnetometerCtor({ frequency: 5 });
      sensor.addEventListener("reading", () => {
        const ut = Math.sqrt(sensor.x ** 2 + sensor.y ** 2 + sensor.z ** 2);
        sensor.stop();
        resolve({ magneticFieldUt: Number(ut.toFixed(2)), method: "magnetometer" });
      }, { once: true });

      sensor.start();

      window.setTimeout(() => {
        try { sensor.stop(); } catch {}
        resolve({ magneticFieldUt: null, method: "magnetometer-timeout" });
      }, 2500);
    } catch {
      resolve({ magneticFieldUt: null, method: "magnetometer-denied" });
    }
  });
}
