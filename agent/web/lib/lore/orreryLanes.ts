/**
 * Orrery lane math — true cycle progress for the stacked-lanes clock (CLOCK-SPEC).
 *
 * Fixed now-line at screen center. Cells scroll right→left through it; a cell's
 * offset relative to the line IS the reading (phase within the cycle).
 * Do not center the active cell — that destroys phase information.
 */

import {
  CREATION_TONES,
  TRIBES_OF_TIME,
  dreamspellKinFromDate,
  galacticDayFromKin,
} from "../galacticFrequency";
import { precessionAccumulatedDeg } from "../phase/plugins/astronomical";
import { jdFromDate, zoneForCoords } from "../phase/timeResolution";
import { MORE_LANES_AFTER, MORE_LANE_PERIOD_S, computeMoreLanes, isMoreLane, weaveLanes, type MoreLaneId } from "./moreLanes";
import { QUALIA } from "./qualia";
import { resolveMoment, risingEclipticLon } from "./resolveMoment";
import {
  CHALDEAN_PLANETS,
  solarDayWindow,
  unequalMuhurta,
  unequalPlanetaryHour,
} from "./solarDayHours";

/** 1 ghati = 24 minutes. Zero-point is local sunrise, not midnight. */
export const GHATI_MS = 24 * 60 * 1000;
/** 1 pala / vighaṭi = 24 s. 60 pala in one ghaṭi. */
export const PALA_MS = 24 * 1000;
/** 1 prāṇa = 4 s. Six breaths in one pala. */
export const PRANA_MS = 4 * 1000;
/** 1 helek = 3⅓ s. 1080 per hour, 25920 per sunrise-day. */
export const HELEK_MS = (10 / 3) * 1000;
export const HELEK_PER_HOUR = 1080;
export const HELEK_PER_DAY = 25920;
/** 1 rega = 1/76 helek ≈ 43.86 ms. */
export const REGA_PER_HELEK = 76;

/**
 * Horizontal scroll origin — every lane uses this with true cell-phase progress.
 * Cells move left through a fixed now-line; offset IS the reading:
 *   progress 0   → left edge on the line (cell mostly right — just began / young)
 *   progress 0.5 → cell centered (halfway)
 *   progress 1   → right edge on the line (about to tick)
 *
 * Formula: activeLeft = nowX − progress·cellW
 */
export function laneScrollStartX(
  nowX: number,
  index: number,
  progress: number,
  cellW: number,
): number {
  const p = Math.max(0, Math.min(1, progress));
  return nowX - (index + p) * cellW;
}

/** Center X of the active cell for a given progress (phase helper, not a layout goal). */
export function activeCellCenterX(nowX: number, progress: number, cellW: number): number {
  const p = Math.max(0, Math.min(1, progress));
  return nowX + (0.5 - p) * cellW;
}

export type LaneTier = "measured" | "celebrated" | "display";

export type OrreryLaneId =
  | "precession"
  | "age"
  | "century"
  | "year"
  | "season"
  | "tzolkin"
  | "dreamspell-kin"
  | "dreamspell-tone"
  | "dreamspell-wavespell"
  | "month"
  | "date"
  | "planetary-day"
  | "moon"
  | "nakshatra"
  | "decan"
  | "wuku"
  | "wuku-tzolkin"
  | "pancawara"
  | "manzil"
  | "numerology"
  | "day"
  | "shi"
  | "planetary-hour"
  | "muhurta"
  | "ghati"
  | "ke"
  | "min"
  | "beat"
  | "pala"
  | "prana"
  | "helek"
  | "sec"
  | "rega"
  | "ms"
  | MoreLaneId;

/**
 * Escapement haptic class — all lanes scroll by true phase; discrete-tick
 * lanes also fire a settle tick when their index advances.
 */
export type OrreryMotion = "continuous" | "discrete-tick";

/** Civil / clock subdivisions — no escapement haptic (pure glide). */
export const CONTINUOUS_LANE_IDS: readonly OrreryLaneId[] = [
  "rega",
  "ms",
  "sec",
  "helek",
  "prana",
  "pala",
  "beat",
  "min",
  "ke",
  "ghati",
  "day",
];

/** Reserved — Prāṇa now draws the same scrolling box row as every other lane. */
export const CENTER_ONLY_LANE_IDS: readonly OrreryLaneId[] = [];

/** Visible lanes only (legacy combined row stays out of the picker). */
export function visibleOrreryLaneIds(): OrreryLaneId[] {
  return ALL_ORRERY_LANE_IDS.filter(id => id !== "wuku-tzolkin");
}

/** Cycle-picker presets — Show all / Hide all plus these three cuts. */
export const ORRERY_LANE_GROUPS = {
  scientific: [
    "century", "year", "season", "month", "date", "day", "min", "sec", "ms",
    "saturn", "jupiter", "metonic", "sunspots", "venus", "eclipse", "mercury", "sidereal", "moon-day",
  ] as const satisfies readonly OrreryLaneId[],
  cultural: [
    "tzolkin", "wuku", "planetary-day", "pancawara", "nakshatra", "decan", "manzil",
    "moon", "shi", "planetary-hour", "muhurta", "ghati", "ke", "pala", "helek", "rega",
    "beat", "stem-year", "katun", "olympiad", "solar-term", "haab", "persian", "ethiopic", "saka", "hebrew", "hijri",
    "chinese-month", "tithi", "stem-day", "night-lord",
  ] as const satisfies readonly OrreryLaneId[],
  mystical: [
    "precession", "age", "numerology", "prana", "sabbat",
    "dreamspell-kin", "dreamspell-wavespell", "dreamspell-tone",
  ] as const satisfies readonly OrreryLaneId[],
} as const;

export function laneMotion(id: OrreryLaneId): OrreryMotion {
  return CONTINUOUS_LANE_IDS.includes(id) ? "continuous" : "discrete-tick";
}

export type OrreryCell = {
  id: string;
  label: string;
  glyph?: string;
};

export type OrreryLaneState = {
  id: OrreryLaneId;
  name: string;
  /** Cycle length label for the teaching surface. */
  cycle: string;
  tier: LaneTier;
  /** Colour key for the red→blue speed gradient (0 = fastest/red, 1 = slowest/blue). */
  speedT: number;
  /** Index of the active cell (the unit currently in force). */
  index: number;
  /** 0..1 phase through the current cell — drives continuous scroll offset. */
  progress: number;
  cells: OrreryCell[];
  /** Active cell label (now-line). */
  activeLabel: string;
  source?: string;
  /** Why this cycle exists — shown when the lane is opened. */
  lore?: string;
  /** Historical birthplace / lineage of the unit or cycle. */
  origin?: string;
  /** Cautious period when the convention is attested or standardized. */
  usedSince?: string;
  /** A memorable, relevant fact rather than another definition. */
  curious?: string;
};

type LaneLore = Pick<OrreryLaneState, "origin" | "usedSince" | "curious">;

/**
 * Historical teaching copy for every visible lane.
 * Dates are deliberately cautious ("attested", "standardized") because a
 * convention's ancestry is often older than its surviving written record.
 */
const LANE_LORE: Partial<Record<OrreryLaneId, LaneLore>> = {
  year: {
    origin: "Astronomical calendars grew from watching the Sun return through the seasons; the modern civil year is the Gregorian calendar's arithmetic approximation.",
    usedSince: "Seasonal year-counting is prehistoric. The Gregorian reform has governed most international civil time since 1582, spreading gradually by country.",
    curious: "A tropical year is about 365.2422 days, which is why the Gregorian rule keeps most century years common but retains years divisible by 400 as leap years.",
  },
  month: {
    origin: "The word month descends from Moon. Early month systems followed lunations; the modern Gregorian months preserve a reshaped Roman calendar.",
    usedSince: "Lunar month-counting is ancient. The present twelve-month Gregorian arrangement dates to 1582 but inherited the Julian calendar of 45 BCE.",
    curious: "Our unequal 28–31 day months no longer track one lunar phase cycle, which averages about 29.53 days.",
  },
  date: {
    origin: "The numbered day inside a named month is the civil date — the Gregorian count of 1 through 28, 29, 30, or 31.",
    usedSince: "Numbered days inside months are inherited from the Roman calendar and kept by the Julian and Gregorian reforms.",
    curious: "This row grows and shrinks with the month you are in. February is the short one; leap years add the 29th.",
  },
  "planetary-day": {
    origin: "The seven-day planetary week names each civil day for a wandering light — the same Chaldean cascade that generates the weekday words still spoken in many languages.",
    usedSince: "A seven-day planetary week is attested in the Greco-Roman world by the early centuries of the Common Era and became the international civil week.",
    curious: "Sunday through Saturday are the first-hour rulers of this sequence. The planetary-hour lane is the same order, running inside the day.",
  },
  season: {
    origin: "This lane divides the tropical year into twelve equal 30° sectors, following the zodiacal framework developed in Babylonian astronomy and adopted by Hellenistic astrologers.",
    usedSince: "A standardized twelve-sign zodiac is attested in Babylonia by the 5th century BCE and was elaborated in the Hellenistic world.",
    curious: "A tropical sign is anchored to the equinoxes and solstices, so precession slowly separates it from the same-named star constellation.",
  },
  wuku: {
    origin: "Wuku is one week of the Javanese-Balinese Pawukon: thirty named seven-day weeks nested inside a 210-day whole.",
    usedSince: "Pawukon has deep Javanese-Balinese roots and remains culturally active in Java and Bali for ceremony, market, and personal days.",
    curious: "Ten simultaneous week-cycles of different lengths lock together every 210 days; wuku is the seven-day layer of that braid.",
  },
  tzolkin: {
    origin: "The Maya Tzolk'in is a 260-day sacred count pairing twenty day-signs with thirteen tones, independent of the solar year.",
    usedSince: "The 260-day count is attested in Mesoamerica before the Common Era and remains a living calendar among Maya communities.",
    curious: "Twenty signs times thirteen tones equals 260 unique days; the count does not try to stay locked to the tropical year.",
  },
  "dreamspell-kin": {
    origin: "Dreamspell kin is José Argüelles' 13:20 count (1987): 260 named days on its own leap-skipping anchor, not the Maya GMT Tzolk'in.",
    usedSince: "Published in 1987 as the Dreamspell / 13 Moon calendar; Pneuma Mundi uses the well-known 26 July 2013 = Kin 164 Galactic Seed year.",
    curious: "February 29 is a Day Out of Time and carries no kin, so the count does not advance across a leap day the way the GMT Tzolk'in does.",
  },
  "dreamspell-tone": {
    origin: "The thirteen Tones of Creation are Dreamspell's 13-day pulse — Magnetic through Cosmic — each with power, action, and essence words.",
    usedSince: "Argüelles named the tones in the 1987 Dreamspell; they walk with the twenty tribes to make the 260-kin matrix.",
    curious: "Tone number is ((kin − 1) mod 13) + 1. It is the same 13-beat as Maya tones, but the names and code-words are Dreamspell's.",
  },
  "dreamspell-wavespell": {
    origin: "A wavespell is thirteen consecutive kin, twenty of them filling the 260-day Dreamspell round, each named by the tribe that opens it.",
    usedSince: "Wavespell is a Dreamspell teaching unit from 1987, used to group the 13:20 matrix into twenty shorter journeys.",
    curious: "Wavespell number is ceil(kin / 13). The opening seal of wavespell n is the tribe of kin (n − 1) × 13 + 1.",
  },
  "wuku-tzolkin": {
    origin: "Legacy combined row: Javanese-Balinese Pawukon beside the Maya 260-day Tzolk'in. Kept so older marks still resolve.",
    usedSince: "Both counts are ancient; this combined row is a display convenience of Pneuma Mundi, not a historical pairing.",
    curious: "The two calendars do not share an origin. They only looked similar in speed, which is why they were once stacked together.",
  },
  nakshatra: {
    origin: "Nakshatras are the twenty-seven Vedic lunar mansions — equal 13°20′ sectors of the sidereal ecliptic the Moon occupies.",
    usedSince: "The system is attested in Vedic literature and remains central to Indian astrology and electional timing.",
    curious: "The Moon spends a little over a day in each nakshatra; some traditions add a twenty-eighth intercalary mansion.",
  },
  manzil: {
    origin: "The twenty-eight manāzil al-qamar are Arabic lunar stations inherited from pre-Islamic anwā' star-calendars.",
    usedSince: "Anwā' weather-stars are pre-Islamic; the 28-station list was standardized in medieval Arabic astronomy and navigation.",
    curious: "Unlike the 27 nakshatras, the manzil count is twenty-eight, so each station is a slightly shorter slice of the sky.",
  },
  decan: {
    origin: "Egyptian decans are thirty-six star-groups that marked ten-day weeks on Middle Kingdom coffin-lid star clocks.",
    usedSince: "Coffin texts around 2100 BCE already name decans; Hellenistic astrology later turned them into 10° face-rulers.",
    curious: "A decan is both a clock and a spirit: the same 10° band that timed the night became a named being in later astrology.",
  },
  numerology: {
    origin: "Digital-root number-quality is a cross-cultural habit: reduce a civil date until one digit remains, then read its quality.",
    usedSince: "Pythagorean, Vedic, and Chinese number-lore all reduce dates; Pneuma Mundi uses the civil YMD digits of the site timezone.",
    curious: "The digit changes at local midnight, so this lane is a cultural overlay on the civil day, not a sky measurement.",
  },
  century: {
    origin: "A century is one hundred Gregorian years — a civil grouping that lets a life sit inside a numbered hundred.",
    usedSince: "Century-numbering follows the Dionysian Anno Domini count; historians still argue whether a century starts at 00 or 01.",
    curious: "Pneuma Mundi treats 2000–2099 as the 21st hundred on the lane, matching how people say 'the twenty-first century' in casual speech.",
  },
  age: {
    origin: "Astrological ages divide Earth's axial precession into twelve roughly 2,148-year chapters, one per zodiacal sign.",
    usedSince: "The idea is modern Theosophical and astrological teaching built on Hipparchus' discovery of precession (~2nd century BCE).",
    curious: "There is no agreed start-year for the Age of Aquarius; Pneuma Mundi uses a cautious conventional hinge near 2150 CE.",
  },
  precession: {
    origin: "Axial precession — the Great Year — is the slow wobble that walks the vernal point backward around the ecliptic.",
    usedSince: "Hipparchus measured it in the 2nd century BCE; the period is about 25,772 years in modern IAU models.",
    curious: "Heliodrome uses IAU 2006 general precession in longitude from J2000 (JD 2451545.0), matching the PHASE CosmicClock stack.",
  },
  ke: {
    origin: "The Chinese kè originally marked a water-clock notch; later civil practice used one hundred kè in a day (14.4 minutes).",
    usedSince: "Ke timekeeping is attested in imperial China; the 100-kè day became standard in the Qing civil clock.",
    curious: "Older systems used 96 or 108 kè; Pneuma Mundi follows the later 100-kè day so each mark is a clean 14.4 modern minutes.",
  },
  beat: {
    origin: "Swatch .beat Internet Time splits the day into a thousand beats of 86.4 seconds, counted from UTC+1 with no time zones.",
    usedSince: "It was launched as a 1998 consumer experiment; the math is just a decimal day, older than the brand name.",
    curious: "BMT (Biel Mean Time) ignores DST, so a .beat is the same length everywhere — a rare modern attempt at a world clock.",
  },
  rega: {
    origin: "A rega is 1/76 of a ḥeleq in traditional Jewish molad arithmetic — the finest named splinter of that system.",
    usedSince: "It belongs to medieval Jewish calendrical calculation, sitting under the ḥeleq the way a tick sits under a second.",
    curious: "Seventy-six rega'im fill one ḥeleq (~43.86 ms each), which is why the molad can be written without SI milliseconds.",
  },
  moon: {
    origin: "A synodic month measures the Moon's repeating phase relationship with the Sun, one of humanity's oldest visible clocks.",
    usedSince: "Lunar phase tallies appear in prehistoric artifacts; written lunar calendars are documented in early Mesopotamia and many other ancient cultures.",
    curious: "The phase cycle averages about 29.53 days, while the Moon returns to the same stars in only about 27.32 days—the Sun moved meanwhile.",
  },
  pancawara: {
    origin: "Pancawara is the five-day market week of the Javanese-Balinese calendrical family, with each day carrying a traditional name and social quality.",
    usedSince: "Its exact beginning is not recoverable; it is inherited through the old Javanese and Balinese Pawukon traditions and remains in use.",
    curious: "Pancawara meets the seven-day week every 35 days; in Javanese practice that pairing helps identify a person's weton.",
  },
  day: {
    origin: "The physical day comes from Earth's rotation; the civil day turns that changing solar motion into a shared social count.",
    usedSince: "The 24 hours come from Egypt: 12 night hours marked by the rising of decan stars, then 12 day hours (with twilight between). The 60 minutes and 60 seconds come from the Sumerians and Babylonians, who counted in base 60.",
    curious: "Why 12 and 60? One theory, not proven: the thumb counts the 12 joints of the other four fingers on one hand, and the five fingers of the other hand count the dozens. 5 × 12 = 60.",
  },
  shi: {
    origin: "Traditional Chinese time divided the day into twelve shí, each named for an Earthly Branch and later paired with its zodiac animal.",
    usedSince: "The branch cycle is ancient and the twelve double-hour system is firmly attested in imperial China, including the Han era.",
    curious: "The Zǐ hour straddles midnight, roughly 11 p.m.–1 a.m.; therefore a named shí does not begin on the modern even-hour boundary everywhere.",
  },
  "planetary-hour": {
    origin: "Hellenistic astrologers assigned daylight and night to seven wandering lights in the repeating Chaldean order, beginning each day with its ruling planet at sunrise.",
    usedSince: "Planetary-hour schemes are attested in the Greco-Roman world in the early centuries of the Common Era.",
    curious: "Heliodrome uses unequal hours: twelve from sunrise→sunset and twelve from sunset→next sunrise, so winter night-hours run longer than summer ones.",
  },
  muhurta: {
    origin: "Muhūrta is an Indic division of the ahorātra into thirty parts used in astronomy, ritual timing, and electional traditions.",
    usedSince: "The term and related divisions occur in ancient Sanskrit literature and were systematized across classical Indian astronomical traditions.",
    curious: "Heliodrome uses fifteen equal parts of daylight and fifteen of night from true local sunrise — not a fixed 48-minute wall-clock slice.",
  },
  ghati: {
    origin: "Ghaṭī or ghaṭikā is an Indic time unit associated with water clocks: sixty ghaṭī complete a day, making each about 24 modern minutes.",
    usedSince: "Water-clock timekeeping is described in classical Indian sources and ghaṭī remained practical into medieval and early-modern South Asia.",
    curious: "A common device was a small bowl with a calibrated hole; the bowl sank when full, physically turning flowing water into elapsed time.",
  },
  min: {
    origin: "The minute is the Latin pars minuta prima—the first small part—created by applying inherited Babylonian base-60 fractions to an hour.",
    usedSince: "Ptolemy used sexagesimal first fractions in the 2nd century CE; minutes became everyday clock readings as precision clocks and minute hands spread after the late Middle Ages.",
    curious: "Minute originally meant a mathematical fraction, not necessarily a displayed clock unit; early public clocks often had only an hour hand.",
  },
  pala: {
    origin: "Pala, also called vighaṭī in timekeeping contexts, subdivides the Indic ghaṭī: sixty pala make one ghaṭī.",
    usedSince: "It belongs to classical and medieval Indian astronomical time-reckoning, though exact historical values could vary by text and locality.",
    curious: "Under the common 60-ghaṭī day convention, one pala equals 24 modern seconds—an ancient rung between our minute and second.",
  },
  prana: {
    origin: "Prāṇa means breath or vital breath; some Indic time systems used one respiration as a small unit, conventionally six prāṇa to a pala.",
    usedSince: "Breath-based measures occur in classical Indian astronomical and yogic traditions; Pneuma Mundi uses the common approximate four-second convention.",
    curious: "It joins body and clock directly: six measured breaths form a pala, so physiology becomes the metaphor and instrument of subdivision.",
  },
  helek: {
    origin: "The Hebrew ḥeleq—'part'—is the fine unit used in traditional Jewish molad arithmetic: 1/1080 of an hour.",
    usedSince: "The system preserves ancient Near Eastern sexagesimal mathematics and is documented in medieval Jewish calendrical calculation.",
    curious: "There are exactly 18 ḥalakim in a modern minute and 76 rega'im in one ḥeleq; 1080 is useful because it has many divisors.",
  },
  sec: {
    origin: "The second is the Latin pars minuta secunda—the second small part of an hour—built by dividing an hour by 60, then dividing that result by 60 again.",
    usedSince: "Ptolemy used sexagesimal second fractions in the 2nd century CE. Seconds became practical clock units in the 16th–17th centuries and an SI base unit in 1960.",
    curious: "Since 1967, one SI second is not defined by the Sun: it is exactly 9,192,631,770 transitions of the caesium-133 atom.",
  },
  ms: {
    origin: "A millisecond is the metric prefix milli—one thousandth—applied to the SI second.",
    usedSince: "The prefix was created with the metric system in the late 18th century; milliseconds became everyday engineering units with electrical and electronic timing.",
    curious: "Light travels almost 300 kilometres in one millisecond, while a 60 Hz screen frame lasts about 16.7 milliseconds.",
  },
};

export type SlowSkyItem = {
  id: string;
  label: string;
  value: string;
  tier: LaneTier;
};

const CHALDEAN = CHALDEAN_PLANETS;
/** Sunday→Saturday planetary-day order — matches resolveMoment `PD`. */
const PLANETARY_DAY_IDS = [
  "pd-sun", "pd-moon", "pd-mars", "pd-mercury", "pd-jupiter", "pd-venus", "pd-saturn",
] as const;
const SHI = ["zi", "chou", "yin", "mao", "chen", "si", "wu", "wei", "shen", "you", "xu", "hai"] as const;
const SHI_LABEL = [
  "Zi · Rat", "Chou · Ox", "Yin · Tiger", "Mao · Rabbit", "Chen · Dragon", "Si · Snake",
  "Wu · Horse", "Wei · Goat", "Shen · Monkey", "You · Rooster", "Xu · Dog", "Hai · Pig",
] as const;
const MP_IDS = [
  "mp-new", "mp-wax-cres", "mp-first-q", "mp-wax-gib",
  "mp-full", "mp-wan-gib", "mp-last-q", "mp-wan-cres",
] as const;
const WZ_IDS = [
  "wz-aries", "wz-taurus", "wz-gemini", "wz-cancer", "wz-leo", "wz-virgo",
  "wz-libra", "wz-scorpio", "wz-sagittarius", "wz-capricorn", "wz-aquarius", "wz-pisces",
] as const;
const TZ_IDS = [
  "tz-imix", "tz-ik", "tz-akbal", "tz-kan", "tz-chicchan", "tz-cimi", "tz-manik",
  "tz-lamat", "tz-muluc", "tz-oc", "tz-chuen", "tz-eb", "tz-ben", "tz-ix",
  "tz-men", "tz-cib", "tz-caban", "tz-etznab", "tz-cauac", "tz-ahau",
] as const;
const AGE_IDS = [
  "wz-aries", "wz-pisces", "wz-aquarius", "wz-capricorn", "wz-sagittarius", "wz-scorpio",
  "wz-libra", "wz-virgo", "wz-leo", "wz-cancer", "wz-gemini", "wz-taurus",
] as const;
/** IAU-ish Great Year; ages are 1/12 of that wobble. */
export const PRECESSION_YEARS = 25772;
export const AGE_YEARS = PRECESSION_YEARS / 12;
/** Conventional Pisces→Aquarius hinge used for display, not a claim of fact. */
const AGE_AQUARIUS_YEAR = 2150;
const KE_MS = 14.4 * 60 * 1000;
const BEAT_MS = 86.4 * 1000;
const REGA_MS = HELEK_MS / REGA_PER_HELEK;

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/* ---------------------------------------------------------------------------
 * Caches. computeOrreryState runs every animation frame while the clock plays,
 * so work is redone only when its inputs change:
 *   - static cell rows, qualia lookups, time zones, date formatters: built once;
 *   - local calendar/clock fields: once per minute (seconds and ms come straight
 *     from the timestamp, so every fast lane stays frame-exact);
 *   - the sunrise→next-sunrise window: until the next sunrise;
 *   - sky positions (resolveMoment): once per second. The fastest of them, the
 *     rising degree, moves ~0.004° a second, i.e. <0.0005 of a decan cell.
 * `{ cache: false }` bypasses the time-based caches (tests compare against it).
 * ------------------------------------------------------------------------- */

const SKY_QUANTUM_MS = 1000;
const MINUTE_MS = 60_000;

function lru<V>(max: number) {
  const m = new Map<string, V>();
  return {
    get(k: string): V | undefined {
      const v = m.get(k);
      if (v !== undefined) { m.delete(k); m.set(k, v); }
      return v;
    },
    set(k: string, v: V): void {
      m.set(k, v);
      if (m.size > max) m.delete(m.keys().next().value as string);
    },
  };
}

const QUALIA_BY_ID = new Map<string, (typeof QUALIA)[number]>();
for (const q of QUALIA) if (!QUALIA_BY_ID.has(q.id)) QUALIA_BY_ID.set(q.id, q);
const qid = (id: string) => QUALIA_BY_ID.get(id);

const staticCellRows = new Map<string, OrreryCell[]>();
function staticCells(key: string, build: () => OrreryCell[]): OrreryCell[] {
  let row = staticCellRows.get(key);
  if (!row) { row = build(); staticCellRows.set(key, row); }
  return row;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function localFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      weekday: "short",
      hourCycle: "h23",
    });
    formatters.set(timeZone, f);
  }
  return f;
}

const WD_MAP: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

type LocalFields = {
  year: number; month: number; day: number;
  hour: number; minute: number; second: number; weekday: number;
};

function localFieldsAt(date: Date, timeZone: string): LocalFields {
  const parts = localFormatter(timeZone).formatToParts(date);
  const num = (t: string) => Number(parts.find(p => p.type === t)?.value ?? 0);
  return {
    year: num("year"),
    month: num("month"),
    day: num("day"),
    hour: num("hour"),
    minute: num("minute"),
    second: num("second"),
    weekday: WD_MAP[parts.find(p => p.type === "weekday")?.value ?? ""] ?? date.getUTCDay(),
  };
}

const minuteFields = lru<LocalFields>(8);
/** Local fields, formatting once per minute. Falls back to exact formatting for zones with second offsets (LMT). */
function localFields(date: Date, timeZone: string, cache: boolean): LocalFields {
  if (!cache) return localFieldsAt(date, timeZone);
  const t = date.getTime();
  const minuteStart = Math.floor(t / MINUTE_MS) * MINUTE_MS;
  const key = `${timeZone}|${minuteStart}`;
  let base = minuteFields.get(key);
  if (!base) {
    base = localFieldsAt(new Date(minuteStart), timeZone);
    minuteFields.set(key, base);
  }
  if (base.second !== 0) return localFieldsAt(date, timeZone);
  return { ...base, second: Math.floor((t - minuteStart) / 1000) };
}

function localHourFrac(date: Date, f: LocalFields): {
  dayFrac: number;
  hour: number;
  minute: number;
  second: number;
  ms: number;
  weekday: number;
} {
  const { hour, minute, second, weekday } = f;
  const ms = date.getMilliseconds();
  const dayFrac = (hour + minute / 60 + second / 3600 + ms / 3_600_000) / 24;
  return { dayFrac, hour, minute, second, ms, weekday };
}

const zones = new Map<string, string>();
function zoneFor(lat: number, lon: number): string {
  const key = `${lat},${lon}`;
  let z = zones.get(key);
  if (z === undefined) {
    try {
      z = zoneForCoords(lat, lon);
    } catch {
      z = "UTC";
    }
    zones.set(key, z);
  }
  return z;
}

function cellsFromSystem(system: string): OrreryCell[] {
  return staticCells(`sys:${system}`, () =>
    QUALIA.filter(q => q.system === system)
      .sort((a, b) => a.id.localeCompare(b.id))
      .map(q => ({ id: q.id, label: q.name, glyph: q.glyph })),
  );
}

const skyCache = lru<ReturnType<typeof resolveMoment>>(4);
function skyAt(date: Date, lat: number, lon: number, cache: boolean): ReturnType<typeof resolveMoment> {
  if (!cache) return resolveMoment(jdFromDate(date), lat, lon);
  const q = Math.floor(date.getTime() / SKY_QUANTUM_MS) * SKY_QUANTUM_MS;
  const key = `${lat},${lon}|${q}`;
  let r = skyCache.get(key);
  if (!r) {
    r = resolveMoment(jdFromDate(new Date(q)), lat, lon);
    skyCache.set(key, r);
  }
  return r;
}

let solarCache: { key: string; win: ReturnType<typeof solarDayWindow> } | null = null;
/** The window holds from its sunrise until the next sunrise; recompute only when the clock leaves it. */
function solarWindowAt(date: Date, lat: number, lon: number, timeZone: string, cache: boolean) {
  if (!cache) return solarDayWindow(date, lat, lon, timeZone);
  const key = `${lat},${lon}|${timeZone}`;
  const t = date.getTime();
  const c = solarCache;
  if (c && c.key === key && t >= c.win.sunrise.getTime() && t < c.win.nextSunrise.getTime()) return c.win;
  const win = solarDayWindow(date, lat, lon, timeZone);
  solarCache = { key, win };
  return win;
}

/**
 * Compute moving lanes + slow-sky cluster for `date` at lat/lon.
 * Call from rAF with the wall clock — rates are true, not faked.
 */
export function computeOrreryState(
  date: Date,
  lat: number,
  lon: number,
  opts: { cache?: boolean } = {},
): { lanes: OrreryLaneState[]; slowSky: SlowSkyItem[] } {
  const cache = opts.cache !== false;
  const timeZone = zoneFor(lat, lon);
  const fields = localFields(date, timeZone, cache);
  const { dayFrac, hour, minute, second, ms, weekday } = localHourFrac(date, fields);
  const jd = jdFromDate(date);
  const resolved = skyAt(date, lat, lon, cache);
  const meta = resolved.meta;

  const muhCells = cellsFromSystem("muhurta");
  const phCells = staticCells("ph", () => CHALDEAN.map(p => {
    const e = qid(`ph-${p}`);
    return { id: `ph-${p}`, label: e?.name ?? `${p} hour`, glyph: e?.glyph };
  }));
  const shiCells = staticCells("shi", () => SHI.map((b, i) => ({
    id: `shi-${b}`,
    label: SHI_LABEL[i]!,
    glyph: qid(`shi-${b}`)?.glyph,
  })));
  const pancaCells = cellsFromSystem("pancawara");
  const pdCells = staticCells("pd", () => PLANETARY_DAY_IDS.map(id => {
    const e = qid(id);
    return { id, label: e?.name ?? id, glyph: e?.glyph };
  }));
  const moonCells = staticCells("moon", () => MP_IDS.map(id => {
    const e = qid(id);
    return { id, label: e?.name ?? id, glyph: e?.glyph };
  }));
  const wukuCells = cellsFromSystem("pawukon-wuku");
  const seasonCells = staticCells("season", () => WZ_IDS.map(id => {
    const e = qid(id);
    return { id, label: e?.name ?? id, glyph: e?.glyph };
  }));

  // Muhūrta — 15 day + 15 night unequal parts from true sunrise/sunset.
  const solarWin = solarWindowAt(date, lat, lon, timeZone, cache);
  const muhState = unequalMuhurta(date, solarWin);
  const muhIndex = muhState.index;
  const muhProg = muhState.progress;

  // Shí — 2 h cells; Zi straddles 23:00–01:00.
  const shiIndex = Math.floor(((hour + 1) % 24) / 2) % 12;
  const shiProg = mod((hour + 1) % 24, 2) / 2
    + (minute + second / 60 + ms / 60_000) / 120;

  // Planetary hour — unequal day/night twelfths (same math as resolveMoment).
  const phState = unequalPlanetaryHour(date, solarWin);
  const phIndex = phState.planetIndex;
  const phProg = phState.progress;

  // Moon phase — 8 equal synodic sectors, named phase at sector center.
  // progress = fraction elapsed through the current sector's true boundaries.
  const moonFloat = (((meta.moonPhase * 360) + 22.5) % 360) / 45;
  const moonIndex = Math.floor(moonFloat) % 8;
  const moonProg = moonFloat - Math.floor(moonFloat);

  // Solar season — 30° tropical-longitude cells (true ecliptic boundaries).
  const seasonIndex = Math.floor(meta.sunTropicalDeg / 30) % 12;
  const seasonProg = (meta.sunTropicalDeg % 30) / 30;
  const wukuIndex = Math.max(0, meta.wuku - 1);
  const civilDay = Math.floor(jd + 0.5);
  const pawukon = mod(civilDay - 2451545, 210);
  const wukuProg = (pawukon % 7) / 7 + dayFrac / 7;
  const pancaIndex = Math.max(0, meta.pancawara - 1);
  const pancaProg = dayFrac; // advances with the civil day

  const tzCells = staticCells("tz", () => TZ_IDS.map(id => {
    const e = qid(id);
    return { id, label: e?.name ?? id, glyph: e?.glyph };
  }));
  const tzSignId = TZ_IDS.find(id => id === (
    {
      Imix: "tz-imix", Ik: "tz-ik", Akbal: "tz-akbal", Kan: "tz-kan",
      Chikchan: "tz-chicchan", Kimi: "tz-cimi", Manik: "tz-manik", Lamat: "tz-lamat",
      Muluk: "tz-muluc", Ok: "tz-oc", Chuen: "tz-chuen", Eb: "tz-eb",
      Ben: "tz-ben", Ix: "tz-ix", Men: "tz-men", Kib: "tz-cib",
      Kaban: "tz-caban", Etznab: "tz-etznab", Kawak: "tz-cauac", Ajaw: "tz-ahau",
    } as Record<string, (typeof TZ_IDS)[number]>
  )[meta.tzolkinSign]) ?? "tz-imix";
  const tzIndex = Math.max(0, TZ_IDS.indexOf(tzSignId));
  const tzProg = dayFrac;

  const nkCells = cellsFromSystem("nakshatra");
  const nkId = resolved.ids.find(id => id.startsWith("nk-")) ?? nkCells[0]?.id ?? "";
  const nkIndex = Math.max(0, nkCells.findIndex(c => c.id === nkId));
  const nkProg = mod(meta.moonSiderealDeg / (360 / 27), 1);

  const mzCells = cellsFromSystem("anwa-manzil");
  const mzIndex = Math.max(0, (meta.manzil - 1) % Math.max(1, mzCells.length));
  const mzProg = mod(meta.moonSiderealDeg / (360 / 28), 1);

  const dcCells = cellsFromSystem("egyptian-decan");
  // The ascendant sweeps a decan in minutes, so it is read exactly each frame, not from the 1 s sky.
  const rising = risingEclipticLon(jd, lat, lon);
  const dcId = `dc-${String((Math.floor(rising / 10) % 36) + 1).padStart(2, "0")}`;
  const dcIndex = Math.max(0, dcCells.findIndex(c => c.id === dcId));
  const dcProg = mod(rising / 10, 1);

  const numCells = staticCells("num", () => Array.from({ length: 10 }, (_, i) => {
    const e = qid(`num-${i}`);
    return { id: `num-${i}`, label: e?.name ?? String(i), glyph: e?.glyph };
  }));
  const numIndex = Math.max(0, meta.numerology % 10);
  const numProg = dayFrac;

  // Ghati — 60 × 24 min from the same sunrise that opened this solar day.
  const sunrise = solarWin.sunrise;
  const ghatiFloat = (date.getTime() - sunrise.getTime()) / GHATI_MS;
  const ghatiIndex = Math.floor(mod(ghatiFloat, 60));
  const ghatiProg = mod(ghatiFloat, 1);

  // Gregorian year and month
  const calYear = fields.year;
  const calMonth = fields.month; // 1-12
  const calDay = fields.day;
  const dsKin = dreamspellKinFromDate(calYear, calMonth, calDay);
  const dsDay = galacticDayFromKin(dsKin);
  const dsToneIndex = dsDay.tone.tone - 1;
  const dsWavespell = Math.ceil(dsKin / 13);
  const dsWavespellIndex = dsWavespell - 1;
  const dsWavespellProg = (((dsKin - 1) % 13) + dayFrac) / 13;
  const dsKinCells = staticCells("dsk", () => Array.from({ length: 260 }, (_, i) => ({
    id: `dsk-${i + 1}`,
    label: String(i + 1),
  })));
  const dsToneCells = staticCells("dst", () => CREATION_TONES.map(t => ({
    id: `dst-${t.tone}`,
    label: t.name,
  })));
  const dsWavespellCells = staticCells("dsw", () => Array.from({ length: 20 }, (_, i) => {
    const startKin = i * 13 + 1;
    const tribe = TRIBES_OF_TIME[(startKin - 1) % 20]!;
    return {
      id: `dsw-${i + 1}`,
      label: tribe.name,
    };
  }));
  const daysThisMonth = new Date(calYear, calMonth, 0).getDate();
  const monthProg = (calDay - 1 + dayFrac) / daysThisMonth;

  const MONTH_NAMES = ["January","February","March","April","May","June",
    "July","August","September","October","November","December"];
  const monthCells = staticCells("mo", () => MONTH_NAMES.map((n, i) => ({ id: `mo-${i+1}`, label: n })));

  // Year lane: decade-scale, 10 years visible
  const yearStart = Math.floor(calYear / 10) * 10;
  const yearCells = staticCells(`yr-${yearStart}`, () => Array.from({ length: 10 }, (_, i) => ({
    id: `yr-${yearStart + i}`,
    label: String(yearStart + i),
  })));
  const yearInDecade = calYear - yearStart;
  const yearProg = (calMonth - 1 + (calDay - 1) / daysThisMonth) / 12;

  const centuryStart = Math.floor(calYear / 100) * 100;
  const centuryCells = staticCells(`c-${centuryStart}`, () => Array.from({ length: 10 }, (_, i) => ({
    id: `c-${centuryStart - 400 + i * 100}`,
    label: String(centuryStart - 400 + i * 100),
  })));
  const centuryIndex = 4;
  const centuryProg = (calYear - centuryStart + yearProg) / 100;

  const precDeg = mod(precessionAccumulatedDeg(jd), 360);
  const precArcSec = precDeg * 3600;
  const precCells = staticCells("prec", () => Array.from({ length: 12 }, (_, i) => ({
    id: `prec-${i * 30}`,
    label: `${i * 30}°`,
  })));
  const precIndex = Math.floor(precDeg / 30) % 12;
  const precProg = (precDeg % 30) / 30;

  const yearsToAquarius = AGE_AQUARIUS_YEAR - (calYear + yearProg);
  const ageFloat = mod(1 - yearsToAquarius / AGE_YEARS, 12); // 1 = Pisces at the hinge
  const ageIndex = Math.floor(ageFloat) % 12;
  const ageProg = ageFloat - Math.floor(ageFloat);
  const ageCells = staticCells("age", () => AGE_IDS.map((id, i) => {
    const e = qid(id);
    return { id: `age-${id}`, label: e?.name?.split("·")[0]?.trim() ?? `Age ${i + 1}`, glyph: e?.glyph };
  }));

  const keFloat = (hour * 3600 + minute * 60 + second + ms / 1000) / 864;
  const keIndex = Math.floor(mod(keFloat, 100));
  const keProg = mod(keFloat, 1);
  const bmtMs = date.getTime() + 3_600_000;
  const bmt = new Date(bmtMs);
  const beatFloat =
    (bmt.getUTCHours() * 3600 + bmt.getUTCMinutes() * 60 + bmt.getUTCSeconds() + bmt.getUTCMilliseconds() / 1000) /
    86.4;
  const beatIndex = Math.floor(mod(beatFloat, 1000));
  const beatProg = mod(beatFloat, 1);
  const beatCells = staticCells("bt", () => Array.from({ length: 100 }, (_, i) => ({
    id: `bt-${i * 10}`,
    label: String(i * 10).padStart(3, "0"),
  })));
  const beatLaneIndex = Math.floor(beatIndex / 10) % 100;
  const beatLaneProg = (beatIndex % 10 + beatProg) / 10;

  const helekFloat = (second + ms / 1000) / (10 / 3);
  const regaFloat = (helekFloat - Math.floor(helekFloat)) * REGA_PER_HELEK;
  const regaIndex = Math.floor(mod(regaFloat, REGA_PER_HELEK));
  const regaProg = mod(regaFloat, 1);

  // Display order: top = slowest, bottom = fastest. speedT high = blue/north.
  const lanesNorthToSouth: OrreryLaneState[] = [
    {
      id: "precession",
      name: "Great Year (precession)",
      cycle: "~25,772 years",
      tier: "measured",
      speedT: 1.2,
      index: precIndex,
      progress: precProg,
      cells: precCells,
      activeLabel: `+${precArcSec.toFixed(1)}″ J2000`,
      lore: "Earth's axial wobble — twelve 30° sectors of the Great Year. Slower than any civil calendar on this stack.",
    },
    {
      id: "age",
      name: "Zodiac age (~2150y)",
      cycle: `~${Math.round(AGE_YEARS)} years`,
      tier: "celebrated",
      speedT: 1.16,
      index: ageIndex,
      progress: ageProg,
      cells: ageCells,
      activeLabel: ageCells[ageIndex]?.label ?? "—",
      lore: "One twelfth of precession. The Age of Aquarius hinge is a convention near 2150 — a teaching mark, not a proven start-gun.",
    },
    {
      id: "century",
      name: "Century (100 years)",
      cycle: "100 years",
      tier: "display",
      speedT: 1.12,
      index: centuryIndex,
      progress: centuryProg,
      cells: centuryCells,
      activeLabel: String(centuryStart),
      lore: "Ten centuries in view, so this hundred sits among its neighbors. Civil counting — not a sky cycle.",
    },
    {
      id: "year",
      name: "Calendar year",
      cycle: "10 years",
      tier: "display",
      speedT: 1.08,
      index: yearInDecade,
      progress: yearProg,
      cells: yearCells,
      activeLabel: String(calYear),
      lore: "The Gregorian calendar year — ten years in view, so you can feel where this year sits in its decade.",
    },
    {
      id: "season",
      name: "Zodiac season (signs)",
      cycle: "~1 year",
      tier: "celebrated",
      speedT: 1.06,
      index: seasonIndex,
      progress: seasonProg,
      cells: seasonCells,
      activeLabel: seasonCells[seasonIndex]?.label ?? "—",
      source: qid(WZ_IDS[seasonIndex]!)?.source,
      lore: "The tropical year cut into twelve 30° signs. Celebrated Hellenistic season — one of several ways a sky can be named, not the only one.",
    },
    {
      id: "tzolkin",
      name: "Maya Tzolk'in (260d)",
      cycle: "260 days",
      tier: "celebrated",
      speedT: 1.02,
      index: tzIndex,
      progress: tzProg,
      cells: tzCells,
      activeLabel: `${meta.tzolkinTone} ${meta.tzolkinSign}`,
      source: qid(tzSignId)?.source,
      lore: "The Maya 260-day count — twenty day-signs walking with thirteen tones. Its own row, not folded into wuku.",
    },
    {
      id: "dreamspell-kin",
      name: "Dreamspell kin (260)",
      cycle: "260 days",
      tier: "celebrated",
      speedT: 1.01,
      index: dsKin - 1,
      progress: dayFrac,
      cells: dsKinCells,
      activeLabel: `Kin ${dsKin}`,
      lore: "Dreamspell's 260-kin count — Argüelles 13:20, not the GMT Tzolk'in. Leap days are skipped.",
    },
    {
      id: "dreamspell-wavespell",
      name: "Dreamspell wavespell",
      cycle: "13 days × 20",
      tier: "celebrated",
      speedT: 1.0,
      index: dsWavespellIndex,
      progress: dsWavespellProg,
      cells: dsWavespellCells,
      activeLabel: `Wavespell ${dsWavespell} · ${dsWavespellCells[dsWavespellIndex]?.label ?? ""}`,
      lore: "Twenty wavespells of thirteen kin. Each is named by the tribe that opens it.",
    },
    {
      id: "dreamspell-tone",
      name: "Dreamspell tone (13)",
      cycle: "13 days",
      tier: "celebrated",
      speedT: 0.99,
      index: dsToneIndex,
      progress: dayFrac,
      cells: dsToneCells,
      activeLabel: `${dsDay.tone.tone} ${dsDay.tone.name}`,
      lore: "Thirteen Tones of Creation walking one per day. Magnetic through Cosmic, independent of the Maya tone names.",
    },
    {
      id: "month",
      name: "Calendar month",
      cycle: "12 months",
      tier: "display",
      speedT: 0.985,
      index: calMonth - 1,
      progress: monthProg,
      cells: monthCells,
      activeLabel: MONTH_NAMES[calMonth - 1] ?? "—",
      lore: "The civil calendar month. Twelve Gregorian months advancing left as the year moves.",
    },
    {
      id: "date",
      name: "Day of the month",
      cycle: `${daysThisMonth} days`,
      tier: "display",
      speedT: 0.96,
      index: Math.max(0, calDay - 1),
      progress: dayFrac,
      cells: staticCells(`md-${daysThisMonth}`, () => Array.from({ length: daysThisMonth }, (_, i) => ({
        id: `md-${i + 1}`,
        label: String(i + 1),
      }))),
      activeLabel: String(calDay),
      lore: "The numbered civil day — 1 through the last date of this month. The month row names the month; this row is the day inside it.",
    },
    {
      id: "moon",
      name: "Moon phase (synodic)",
      cycle: "~29.5 days",
      tier: "measured",
      speedT: 0.92,
      index: moonIndex,
      progress: moonProg,
      cells: moonCells,
      activeLabel: moonCells[moonIndex]?.label ?? "—",
      source: qid(MP_IDS[moonIndex]!)?.source,
      lore: "Eight equal synodic sectors of the real moon. Measured light — the face you can see, not a personality.",
    },
    {
      id: "nakshatra",
      name: "Nakshatra (lunar mansion)",
      cycle: "~27.3 days",
      tier: "measured",
      speedT: 0.88,
      index: nkIndex,
      progress: nkProg,
      cells: nkCells.length ? nkCells : [{ id: "nk-0", label: "—" }],
      activeLabel: nkCells[nkIndex]?.label ?? "—",
      source: qid(nkId)?.source,
      lore: "Twenty-seven Vedic lunar mansions. The Moon's sidereal address — measured sky, named in Sanskrit.",
    },
    {
      id: "decan",
      name: "Egyptian decan (10°)",
      cycle: "~10 days",
      tier: "celebrated",
      speedT: 0.84,
      index: Math.max(0, dcIndex),
      progress: dcProg,
      cells: dcCells.length ? dcCells : [{ id: "dc-0", label: "—" }],
      activeLabel: dcCells[dcIndex]?.label ?? "—",
      source: qid(dcId)?.source,
      lore: "Thirty-six Egyptian star-weeks of ten days. The rising 10° band — celebrated night-clock, later an astrological face.",
    },
    {
      id: "wuku",
      name: "Javanese–Balinese wuku",
      cycle: "7 days",
      tier: "celebrated",
      speedT: 0.8,
      index: wukuIndex,
      progress: mod(wukuProg, 1),
      cells: wukuCells,
      activeLabel: wukuCells[wukuIndex]?.label ?? "—",
      source: qid(`wk-${String(meta.wuku).padStart(2, "0")}`)?.source,
      lore: "One named week of the Javanese-Balinese Pawukon. Its own row now — no longer sharing the line with Tzolk'in.",
    },
    {
      id: "planetary-day",
      name: "Planetary weekday",
      cycle: "7 days",
      tier: "celebrated",
      speedT: 0.78,
      index: weekday,
      progress: dayFrac,
      cells: pdCells,
      activeLabel: pdCells[weekday]?.label ?? "—",
      source: qid(PLANETARY_DAY_IDS[weekday]!)?.source,
      lore: "The seven-day planetary week — each civil day named for its first-hour ruler. Same cascade as the planetary-hour lane, one step slower.",
    },
    {
      id: "pancawara",
      name: "Javanese 5-day week",
      cycle: "5 days",
      tier: "celebrated",
      speedT: 0.76,
      index: pancaIndex,
      progress: pancaProg,
      cells: pancaCells,
      activeLabel: pancaCells[pancaIndex]?.label ?? "—",
      source: qid(`pc-${meta.pancawara}`)?.source,
      lore: "The Javanese five-day market week. Celebrated social time, not a measured orbit.",
    },
    {
      id: "manzil",
      name: "Arabic manzil (lunar)",
      cycle: "~1 day",
      tier: "celebrated",
      speedT: 0.72,
      index: mzIndex,
      progress: mzProg,
      cells: mzCells.length ? mzCells : [{ id: "mz-0", label: "—" }],
      activeLabel: mzCells[mzIndex]?.label ?? "—",
      source: qid(`mz-${String(meta.manzil).padStart(2, "0")}`)?.source,
      lore: "Twenty-eight Arabic lunar stations. The Moon's nightly house in the anwā' / manāzil tradition.",
    },
    {
      id: "numerology",
      name: "Date numerology",
      cycle: "1 day",
      tier: "celebrated",
      speedT: 0.68,
      index: numIndex,
      progress: numProg,
      cells: numCells,
      activeLabel: numCells[numIndex]?.label ?? `Number ${meta.numerology}`,
      lore: "The digital root of today's civil date. A cultural overlay that flips at local midnight.",
    },
    {
      id: "day",
      name: "Civil hours (24h)",
      cycle: "24 h",
      tier: "measured",
      speedT: 0.64,
      index: hour,
      progress: (minute + second / 60) / 60,
      cells: staticCells("h", () => Array.from({ length: 24 }, (_, i) => ({
        id: `h-${i}`,
        label: `${String(i).padStart(2, "0")}h`,
      }))),
      activeLabel: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
      source: "Local civil day — sunrise→sunset arc as measured light",
      lore: "Twenty-four civil hours of this place. The measured day-arc — light, not a named quality.",
    },
    {
      id: "shi",
      name: "Chinese shí (double-hour)",
      cycle: "2 h",
      tier: "celebrated",
      speedT: 0.55,
      index: shiIndex,
      progress: mod(shiProg, 1),
      cells: shiCells,
      activeLabel: shiCells[shiIndex]?.label ?? "—",
      source: qid(`shi-${SHI[shiIndex]!}`)?.source,
      lore: "Twelve double-hours named by earthly branch. Zi straddles midnight. Celebrated Chinese civil time.",
    },
    {
      id: "planetary-hour",
      name: "Unequal planetary hour",
      cycle: "day / night 1⁄12",
      tier: "celebrated",
      speedT: 0.45,
      index: Math.max(0, phIndex),
      progress: phProg,
      cells: phCells,
      activeLabel: phCells[Math.max(0, phIndex)]?.label ?? "—",
      source: qid(`ph-${phState.planet}`)?.source,
      lore: "Classical unequal planetary hours — twelve from sunrise to sunset, twelve from sunset to next sunrise, named in the Chaldean cascade.",
    },
    {
      id: "muhurta",
      name: "Vedic muhūrta",
      cycle: "day/night 1⁄15",
      tier: "celebrated",
      speedT: 0.36,
      index: muhIndex,
      progress: muhProg,
      cells: muhCells,
      activeLabel: muhCells[muhIndex]?.label ?? `Muhūrta ${muhIndex + 1}`,
      source: qid(`muh-${String(muhIndex + 1).padStart(2, "0")}`)?.source,
      lore: "Thirty muhūrta of the ahorātra: fifteen equal parts of daylight, fifteen of night — counted from true local sunrise.",
    },
    {
      id: "ghati",
      name: "Ghati (~24 min)",
      cycle: "~24 min",
      tier: "display",
      speedT: 0.27,
      index: ghatiIndex,
      progress: ghatiProg,
      cells: staticCells("g", () => Array.from({ length: 60 }, (_, i) => ({
        id: `g-${i}`,
        label: `G ${i + 1}`,
      }))),
      activeLabel: `Ghati ${ghatiIndex + 1}`,
      source: "Vedic ghati — 60 × ~24 min from local sunrise (not midnight)",
      lore: "The water-clock mark of the Indic day: sixty ghaṭi from sunrise, each about twenty-four minutes. Display pulse — it measures light, it does not name a mood.",
    },
    {
      id: "ke",
      name: "Chinese kè (14.4 min)",
      cycle: "14.4 min",
      tier: "display",
      speedT: 0.24,
      index: keIndex,
      progress: keProg,
      cells: staticCells("ke", () => Array.from({ length: 100 }, (_, i) => ({
        id: `ke-${i}`,
        label: String(i + 1),
      }))),
      activeLabel: `Kè ${keIndex + 1}`,
      lore: "One hundred notches of the later Chinese civil day. Each kè is 14.4 modern minutes from local midnight.",
    },
    {
      id: "min",
      name: "Minutes",
      cycle: "60 min",
      tier: "display",
      speedT: 0.2,
      index: minute,
      progress: (second + ms / 1000) / 60,
      cells: staticCells("m", () => Array.from({ length: 60 }, (_, i) => ({
        id: `m-${i}`,
        label: String(i).padStart(2, "0"),
      }))),
      activeLabel: `${String(minute).padStart(2, "0")}m`,
      lore: "Ptolemy's first small part of the hour — sixty of them make the civil hour you already know.",
    },
    {
      id: "beat",
      name: "Swatch .beat",
      cycle: "86.4 s",
      tier: "display",
      speedT: 0.18,
      index: beatLaneIndex,
      progress: beatLaneProg,
      cells: beatCells,
      activeLabel: `@${String(beatIndex).padStart(3, "0")}`,
      lore: "Internet Time: a thousand beats from UTC+1. Shown in tens so the row stays readable; the label is the true .beat.",
    },
    {
      id: "pala",
      name: "Pala (~24 s)",
      cycle: "~24 s",
      tier: "display",
      speedT: 0.16,
      index: Math.floor(mod(ghatiProg * 60, 60)),
      progress: mod(ghatiProg * 60, 1),
      cells: staticCells("pa", () => Array.from({ length: 60 }, (_, i) => ({
        id: `pa-${i}`,
        label: `P ${i + 1}`,
      }))),
      activeLabel: `Pala ${Math.floor(mod(ghatiProg * 60, 60)) + 1}`,
      source: "Vedic pala / vighaṭi — 1/60 of a ghaṭi ≈ 24 s, counted from sunrise",
      lore: "The older cousin of the minute: sixty pala fill one ghaṭi. Between the civil minute and the civil second, this is how the Indic day subdivides the ghaṭi.",
    },
    {
      id: "prana",
      name: "Prāṇa (~4 s breath)",
      cycle: "~4 s",
      tier: "display",
      speedT: 0.13,
      index: Math.floor(mod((date.getTime() - sunrise.getTime()) / PRANA_MS, 6)),
      progress: mod((date.getTime() - sunrise.getTime()) / PRANA_MS, 1),
      cells: staticCells("pr", () => Array.from({ length: 6 }, (_, i) => ({
        id: `pr-${i}`,
        label: `Breath ${i + 1}`,
      }))),
      activeLabel: `Prāṇa ${Math.floor(mod((date.getTime() - sunrise.getTime()) / PRANA_MS, 6)) + 1}`,
      source: "Vedic prāṇa — a breath, 1/6 of a pala ≈ 4 s from sunrise",
      lore: "A breath: six of them fill a pala. In the sonics it is a tiny warm harmonic pulse — present without drowning the civil second.",
    },
    {
      id: "helek",
      name: "Helek (Hebrew 1/1080h)",
      cycle: "3⅓ s",
      tier: "display",
      speedT: 0.11,
      index: Math.floor((second + ms / 1000) / (10 / 3)) % 18,
      progress: mod((second + ms / 1000) / (10 / 3), 1),
      cells: staticCells("hk", () => Array.from({ length: 18 }, (_, i) => ({
        id: `hk-${i}`,
        label: String(i + 1),
      }))),
      activeLabel: `Helek ${Math.floor((second + ms / 1000) / (10 / 3)) % 18 + 1}`,
      source: "Hebrew ḥeleq — 1/1080 of an hour = 3⅓ s. The molad is stated in these parts.",
      lore: "Eighteen ḥalakim fill a civil minute. This is the Jewish calendar's fine gear — the molad (mean conjunction) is written in days, hours, and ḥalakim, not in SI seconds.",
    },
    {
      id: "sec",
      name: "Seconds",
      cycle: "60 s",
      tier: "display",
      speedT: 0.09,
      index: second,
      progress: ms / 1000,
      cells: staticCells("s", () => Array.from({ length: 60 }, (_, i) => ({
        id: `s-${i}`,
        label: String(i).padStart(2, "0"),
      }))),
      activeLabel: `${String(second).padStart(2, "0")}s`,
      lore: "The second small part of the hour — SI's base unit, and the pulse you can hear. Display, not a named quality.",
    },
    {
      id: "rega",
      name: "Rega (1/76 helek)",
      cycle: "~44 ms",
      tier: "display",
      speedT: 0.04,
      index: regaIndex,
      progress: regaProg,
      cells: staticCells("rg", () => Array.from({ length: REGA_PER_HELEK }, (_, i) => ({
        id: `rg-${i}`,
        label: String(i + 1),
      }))),
      activeLabel: `Rega ${regaIndex + 1}`,
      lore: "Seventy-six rega'im fill one ḥeleq. The finest named splinter of the Jewish molad arithmetic.",
    },
    {
      id: "ms",
      name: "Milliseconds",
      cycle: "1000 ms",
      tier: "display",
      speedT: 0,
      index: Math.floor(ms / 100) % 10,
      progress: (ms % 100) / 100,
      cells: staticCells("ms", () => Array.from({ length: 10 }, (_, i) => ({
        id: `ms-${i}`,
        label: "",
      }))),
      activeLabel: "",
    },
  ];

  const nk = qid(
    resolved.ids.find(id => id.startsWith("nk-")) ?? "",
  );
  const mz = qid(`mz-${String(meta.manzil).padStart(2, "0")}`);
  const dc = qid(dcId);
  const num = qid(`num-${meta.numerology}`);

  const slowSky: SlowSkyItem[] = [
    {
      id: "nakshatra",
      label: "Nakshatra",
      value: nk?.name ?? "—",
      tier: "measured",
    },
    {
      id: "manzil",
      label: "Manzil",
      value: mz?.name ?? "—",
      tier: "celebrated",
    },
    {
      id: "decan",
      label: "Decan",
      value: dc?.name ?? "—",
      tier: "celebrated",
    },
    {
      id: "numerology",
      label: "Number",
      value: num?.name ?? `Number ${meta.numerology}`,
      tier: "celebrated",
    },
  ];

  const lanesWithLore = lanesNorthToSouth.map(lane => ({
    ...lane,
    ...LANE_LORE[lane.id],
  }));

  const more = computeMoreLanes({ date, lat, lon, zone: "UTC", y: calYear, m: calMonth, d: calDay, dayFrac });
  return { lanes: weaveLanes(lanesWithLore, more), slowSky };
}

const FIRST_LANE_IDS: readonly OrreryLaneId[] = [
  "precession", "age", "century", "year", "season", "tzolkin",
  "dreamspell-kin", "dreamspell-wavespell", "dreamspell-tone",
  "month", "date", "moon",
  "nakshatra", "decan", "wuku", "planetary-day", "pancawara", "manzil", "numerology", "day",
  "shi", "planetary-hour", "muhurta", "ghati", "ke", "min", "beat", "pala",
  "prana", "helek", "sec", "rega", "ms",
];
export const ALL_ORRERY_LANE_IDS: readonly OrreryLaneId[] = FIRST_LANE_IDS.flatMap(id => [id, ...(MORE_LANES_AFTER[id] ?? [])]);

/** Left = future (+1 unit), right = past (−1 unit). Calendar lanes use civil adders. */
export function stepOrreryDate(date: Date, id: OrreryLaneId, dir: number): Date {
  const d = new Date(date.getTime());
  const step = dir < 0 ? -1 : 1;
  if (isMoreLane(id)) {
    d.setTime(d.getTime() + step * MORE_LANE_PERIOD_S[id] * 1000);
    return d;
  }
  switch (id) {
    case "precession":
      d.setUTCFullYear(d.getUTCFullYear() + step * 72);
      return d;
    case "age":
      d.setUTCFullYear(d.getUTCFullYear() + step * Math.round(AGE_YEARS));
      return d;
    case "century":
      d.setUTCFullYear(d.getUTCFullYear() + step * 100);
      return d;
    case "year":
    case "season":
      d.setFullYear(d.getFullYear() + step);
      return d;
    case "month":
      d.setMonth(d.getMonth() + step);
      return d;
    case "date":
    case "planetary-day":
      d.setDate(d.getDate() + step);
      return d;
    case "tzolkin":
    case "dreamspell-kin":
    case "dreamspell-tone":
    case "wuku":
    case "wuku-tzolkin":
    case "pancawara":
    case "manzil":
    case "numerology":
    case "nakshatra":
    case "decan":
      d.setDate(d.getDate() + step);
      return d;
    case "dreamspell-wavespell":
      d.setDate(d.getDate() + step * 13);
      return d;
    case "moon":
      d.setTime(d.getTime() + step * 3.69 * 86_400_000);
      return d;
    case "day":
      d.setHours(d.getHours() + step);
      return d;
    case "shi":
      d.setHours(d.getHours() + step * 2);
      return d;
    case "planetary-hour":
      d.setHours(d.getHours() + step);
      return d;
    case "muhurta":
      d.setTime(d.getTime() + step * 48 * 60 * 1000);
      return d;
    case "ghati":
      d.setTime(d.getTime() + step * GHATI_MS);
      return d;
    case "ke":
      d.setTime(d.getTime() + step * KE_MS);
      return d;
    case "min":
      d.setMinutes(d.getMinutes() + step);
      return d;
    case "beat":
      d.setTime(d.getTime() + step * BEAT_MS);
      return d;
    case "pala":
      d.setTime(d.getTime() + step * PALA_MS);
      return d;
    case "prana":
      d.setTime(d.getTime() + step * PRANA_MS);
      return d;
    case "helek":
      d.setTime(d.getTime() + step * HELEK_MS);
      return d;
    case "sec":
      d.setSeconds(d.getSeconds() + step);
      return d;
    case "rega":
      d.setTime(d.getTime() + step * REGA_MS);
      return d;
    case "ms":
      d.setTime(d.getTime() + step * 100);
      return d;
    default:
      d.setTime(d.getTime() + step * 86_400_000);
      return d;
  }
}

/** Map speedT 0..1 → CSS/canvas colour (red hot → deep blue). */
export function laneColor(speedT: number, alpha = 1): string {
  const t = Math.max(0, Math.min(1, speedT));
  // red (0) → amber → green → teal → blue (1)
  const stops: [number, number, number][] = [
    [220, 48, 40],
    [230, 120, 36],
    [200, 170, 40],
    [60, 170, 90],
    [40, 160, 170],
    [70, 100, 220],
    [50, 70, 180],
  ];
  const x = t * (stops.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  const a = stops[i]!;
  const b = stops[Math.min(i + 1, stops.length - 1)]!;
  const r = Math.round(a[0] + (b[0] - a[0]) * f);
  const g = Math.round(a[1] + (b[1] - a[1]) * f);
  const bl = Math.round(a[2] + (b[2] - a[2]) * f);
  return `rgba(${r},${g},${bl},${alpha})`;
}

/** The teaching copy for one lane (origin, used since, curious fact), for tap-to-reveal outside the Heliodrome. */
export function laneLore(id: OrreryLaneId): { origin?: string; usedSince?: string; curious?: string } {
  return LANE_LORE[id] ?? {};
}
