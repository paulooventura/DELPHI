/**
 * The yearly meteor showers seen by eye: when each is active, when it peaks and where it streams from.
 * Dates, radiants, rates and parents: International Meteor Organization calendar. The peak is a point on
 * Earth's orbit (solar longitude, J2000), so it is worked out for any year. All on the device.
 */
import { Body, Equator, Horizon, Illumination, Observer, SearchSunLongitude } from "astronomy-engine";

export type MeteorShower = {
  id: string;
  name: string;
  /** Solar longitude of the peak, degrees, J2000. */
  peakLon: number;
  /** Active from and to, [month, day]. */
  from: [number, number];
  to: [number, number];
  /** Radiant at the peak: RA hours, Dec degrees. */
  ra: number;
  dec: number;
  /** Meteors an hour under a perfect dark sky with the radiant overhead. */
  zhr: number;
  kmS: number;
  parent: string;
};

export const METEOR_SHOWERS: MeteorShower[] = [
  { id: "qua", name: "Quadrantids", peakLon: 283.15, from: [12, 28], to: [1, 12], ra: 15.3, dec: 49.5, zhr: 80, kmS: 41, parent: "asteroid 2003 EH1" },
  { id: "lyr", name: "Lyrids", peakLon: 32.32, from: [4, 14], to: [4, 30], ra: 18.07, dec: 34, zhr: 18, kmS: 49, parent: "comet Thatcher" },
  { id: "eta", name: "Eta Aquariids", peakLon: 45.5, from: [4, 19], to: [5, 28], ra: 22.53, dec: -1, zhr: 50, kmS: 66, parent: "Halley's Comet" },
  { id: "sda", name: "Southern delta Aquariids", peakLon: 127, from: [7, 12], to: [8, 23], ra: 22.67, dec: -16.4, zhr: 25, kmS: 41, parent: "comet Machholz, most likely" },
  { id: "cap", name: "Alpha Capricornids", peakLon: 127, from: [7, 3], to: [8, 15], ra: 20.47, dec: -10.2, zhr: 5, kmS: 24, parent: "comet NEAT" },
  { id: "per", name: "Perseids", peakLon: 140, from: [7, 17], to: [8, 24], ra: 3.2, dec: 57.6, zhr: 100, kmS: 60, parent: "comet Swift-Tuttle" },
  { id: "ori", name: "Orionids", peakLon: 208, from: [10, 2], to: [11, 7], ra: 6.33, dec: 15.5, zhr: 20, kmS: 67, parent: "Halley's Comet" },
  { id: "sta", name: "Southern Taurids", peakLon: 223, from: [9, 20], to: [11, 20], ra: 3.47, dec: 15, zhr: 5, kmS: 27, parent: "comet Encke" },
  { id: "nta", name: "Northern Taurids", peakLon: 230, from: [10, 20], to: [12, 10], ra: 3.87, dec: 22.7, zhr: 5, kmS: 30, parent: "comet Encke" },
  { id: "leo", name: "Leonids", peakLon: 235.27, from: [11, 6], to: [11, 30], ra: 10.13, dec: 21.6, zhr: 10, kmS: 71, parent: "comet Tempel-Tuttle" },
  { id: "gem", name: "Geminids", peakLon: 262.2, from: [12, 1], to: [12, 20], ra: 7.47, dec: 32.2, zhr: 150, kmS: 35, parent: "asteroid Phaethon" },
  { id: "urs", name: "Ursids", peakLon: 270.7, from: [12, 17], to: [12, 26], ra: 14.47, dec: 74.8, zhr: 10, kmS: 32, parent: "comet Tuttle" },
];

const DAY = 86400_000;

/** The peak that falls in this calendar year (UTC). */
export function showerPeak(s: MeteorShower, year: number): Date {
  // the search uses the equinox of date, which has moved about 0.014° a year since 2000
  const lon = (s.peakLon + 0.01397 * (year - 2000) + 360) % 360;
  const [m, d] = s.from;
  const start = new Date(Date.UTC(m === 12 && s.to[0] === 1 ? year - 1 : year, m - 1, d) - 3 * DAY);
  const hit = SearchSunLongitude(lon, start, 90);
  return hit ? hit.date : start;
}

export type ActiveShower = { shower: MeteorShower; peak: Date; /** Whole days until the peak; negative after it. */ days: number };

/** Showers active at this moment, strongest first. */
export function activeShowers(at: Date): ActiveShower[] {
  const now = (at.getUTCMonth() + 1) * 100 + at.getUTCDate();
  return METEOR_SHOWERS.filter(s => {
    const a = s.from[0] * 100 + s.from[1];
    const b = s.to[0] * 100 + s.to[1];
    return a <= b ? now >= a && now <= b : now >= a || now <= b;
  })
    .map(shower => {
      const wraps = shower.from[0] > shower.to[0] && at.getUTCMonth() === 11;
      const peak = showerPeak(shower, at.getUTCFullYear() + (wraps ? 1 : 0));
      return { shower, peak, days: Math.round((peak.getTime() - at.getTime()) / DAY) };
    })
    .sort((a, b) => b.shower.zhr - a.shower.zhr);
}

export function showerNote(a: ActiveShower): string {
  if (a.days === 0) return "peak now";
  const n = Math.abs(a.days);
  const days = `${n} day${n === 1 ? "" : "s"}`;
  return a.days > 0 ? `peak in ${days}` : `peaked ${days} ago`;
}

export type ShowerNight = { shower: MeteorShower; peak: Date; /** The hour the radiant stands highest in the dark; null if it never rises then. */ best: Date | null; bestAlt: number; moon: number };

/** Peak nights in the next days, with the best hour for a place. */
export function showerNights(from: Date, days: number, place: { lat: number; lon: number } | null): ShowerNight[] {
  const end = from.getTime() + days * DAY;
  const out: ShowerNight[] = [];
  for (const shower of METEOR_SHOWERS) {
    for (const y of [from.getUTCFullYear(), from.getUTCFullYear() + 1]) {
      const peak = showerPeak(shower, y);
      if (peak.getTime() < from.getTime() || peak.getTime() > end) continue;
      let best: Date | null = null;
      let bestAlt = 0;
      if (place) {
        const obs = new Observer(place.lat, place.lon, 0);
        for (let h = -12; h <= 12; h += 0.5) {
          const t = new Date(peak.getTime() + h * 3600_000);
          const sun = Equator(Body.Sun, t, obs, true, true);
          if (Horizon(t, obs, sun.ra, sun.dec, "normal").altitude > -12) continue;
          const alt = Horizon(t, obs, shower.ra, shower.dec, "normal").altitude;
          if (alt > bestAlt) {
            bestAlt = alt;
            best = t;
          }
        }
      }
      out.push({ shower, peak, best, bestAlt, moon: Illumination(Body.Moon, peak).phase_fraction });
    }
  }
  return out.sort((a, b) => a.peak.getTime() - b.peak.getTime());
}
