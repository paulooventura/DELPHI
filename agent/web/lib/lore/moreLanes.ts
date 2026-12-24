/**
 * More of the world's cycles for the Heliodrome (Paulo, Dec 24 2026: "any other cycles or calendar that we haven't
 * clocked yet"). Sky cycles come from the astronomy engine; calendars from their published rules or the phone's own
 * calendar data. They scroll silently: the chord keeps its first voices.
 */
import { Body, EclipticGeoMoon, EclipticLongitude, Ecliptic, Equator, GeoVector, Observer, SiderealTime, SunPosition } from "astronomy-engine";
import type { OrreryCell, OrreryLaneState } from "./orreryLanes";

export type MoreLaneId =
  | "stem-year" | "katun" | "saturn" | "jupiter" | "metonic" | "sunspots" | "olympiad"
  | "sabbat" | "solar-term" | "haab" | "eclipse" | "venus" | "mercury" | "persian" | "ethiopic" | "saka"
  | "hebrew" | "hijri" | "chinese-month" | "tithi" | "stem-day" | "night-lord" | "sidereal" | "moon-day";

const DAY_S = 86_400;
const YEAR_S = 365.2422 * DAY_S;
/** Seconds one cell takes to cross the line. */
export const MORE_LANE_PERIOD_S: Record<MoreLaneId, number> = {
  "stem-year": YEAR_S, katun: 7200 * DAY_S, saturn: 2.456 * YEAR_S, jupiter: 0.988 * YEAR_S, metonic: YEAR_S, sunspots: 2.75 * YEAR_S, olympiad: YEAR_S,
  sabbat: YEAR_S / 8, "solar-term": YEAR_S / 24, haab: 20 * DAY_S, eclipse: 34.66 * DAY_S, venus: 145.98 * DAY_S, mercury: 28.97 * DAY_S,
  persian: YEAR_S / 12, ethiopic: 30 * DAY_S, saka: YEAR_S / 12, hebrew: 29.53 * DAY_S, hijri: 29.53 * DAY_S, "chinese-month": 29.53 * DAY_S,
  tithi: 0.984 * DAY_S, "stem-day": DAY_S, "night-lord": DAY_S, sidereal: 3590.17, "moon-day": 6.21 * 3600,
};
/** Which existing lane each group follows, slowest first. */
export const MORE_LANES_AFTER: Partial<Record<string, readonly MoreLaneId[]>> = {
  century: ["stem-year", "saturn", "katun", "metonic", "jupiter", "sunspots", "olympiad"],
  season: ["sabbat", "venus", "eclipse", "solar-term", "mercury", "haab"],
  month: ["persian", "ethiopic", "saka", "hebrew", "hijri", "chinese-month"],
  moon: ["tithi"],
  wuku: ["stem-day", "night-lord"],
  day: ["sidereal", "moon-day"],
};
export const MORE_LANE_IDS = Object.values(MORE_LANES_AFTER).flat() as MoreLaneId[];
export const isMoreLane = (id: string): id is MoreLaneId => Object.prototype.hasOwnProperty.call(MORE_LANE_PERIOD_S, id);

export type MoreCtx = { date: Date; lat: number; lon: number; zone: string; y: number; m: number; d: number; dayFrac: number };

const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Julian Day Number of a Gregorian civil date. */
export function civilJdn(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

const STEMS = ["Jiǎ", "Yǐ", "Bǐng", "Dīng", "Wù", "Jǐ", "Gēng", "Xīn", "Rén", "Guǐ"];
const ELEMENTS = ["Wood", "Wood", "Fire", "Fire", "Earth", "Earth", "Metal", "Metal", "Water", "Water"];
const BRANCHES = ["zǐ", "chǒu", "yín", "mǎo", "chén", "sì", "wǔ", "wèi", "shēn", "yǒu", "xū", "hài"];
const ANIMALS = ["Rat", "Ox", "Tiger", "Rabbit", "Dragon", "Snake", "Horse", "Goat", "Monkey", "Rooster", "Dog", "Pig"];
const TERMS = ["Start of spring", "Rain water", "Insects wake", "Spring equinox", "Clear and bright", "Grain rain", "Start of summer", "Grain buds", "Grain in ear", "Summer solstice", "Slight heat", "Great heat", "Start of autumn", "End of heat", "White dew", "Autumn equinox", "Cold dew", "First frost", "Start of winter", "Light snow", "Heavy snow", "Winter solstice", "Slight cold", "Great cold"];
const HAAB = ["Pop", "Wo'", "Sip", "Sotz'", "Sek", "Xul", "Yaxk'in", "Mol", "Ch'en", "Yax", "Sak'", "Keh", "Mak", "K'ank'in", "Muwan", "Pax", "K'ayab", "Kumk'u", "Wayeb'"];
const SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
const WHEEL = ["Spring equinox", "Beltane", "Summer solstice", "Lughnasadh", "Autumn equinox", "Samhain", "Winter solstice", "Imbolc"];
const TITHI = ["Pratipadā", "Dvitīyā", "Tṛtīyā", "Caturthī", "Pañcamī", "Ṣaṣṭhī", "Saptamī", "Aṣṭamī", "Navamī", "Daśamī", "Ekādaśī", "Dvādaśī", "Trayodaśī", "Caturdaśī"];

const list = (labels: string[], prefix: string): OrreryCell[] => labels.map((label, i) => ({ id: `${prefix}-${i}`, label }));
const CELLS = {
  stemYear: list(Array.from({ length: 60 }, (_, i) => `${ELEMENTS[i % 10]} ${ANIMALS[i % 12]}`), "sy"),
  stemDay: list(Array.from({ length: 60 }, (_, i) => `${STEMS[i % 10]}${BRANCHES[i % 12]}`), "sd"),
  katun: list(Array.from({ length: 20 }, (_, i) => `K'atun ${i}`), "kt"),
  signsS: list(SIGNS, "sat"), signsJ: list(SIGNS, "jup"),
  metonic: list(Array.from({ length: 19 }, (_, i) => `Year ${i + 1}`), "met"),
  sun: list(["Waking", "Near its peak", "Fading", "Near quiet"], "spot"),
  games: list(["Olympia", "Nemea · Isthmia", "Pythia · Delphi", "Nemea · Isthmia"], "oly"),
  wheel: list(WHEEL, "sab"), terms: list(TERMS, "st"), haab: list(HAAB, "hb"),
  eclipse: list(["Eclipse season", "Clear", "Clear", "Clear", "Clear", "Eclipse season", "Clear", "Clear", "Clear", "Clear"], "ecl"),
  venus: list(["Morning star", "Far side, at dawn", "Far side, at dusk", "Evening star"], "ven"),
  mercury: list(["Morning, near", "Far side, at dawn", "Far side, at dusk", "Evening, near"], "mer"),
  tithi: list([...TITHI, "Full Moon", ...TITHI, "New Moon"], "ti"),
  lords: list(Array.from({ length: 9 }, (_, i) => `G${i + 1}`), "gl"),
  sidereal: list(Array.from({ length: 24 }, (_, i) => `${i}h of stars`), "lst"),
  tide: list(["Moon sinking", "Under the earth", "Climbing back", "Moon rising high"], "md"),
};

/** Month of a living calendar, from the phone's own calendar data; null where the phone doesn't carry it. */
type Month = { cells: OrreryCell[]; index: number; start: number; length: number; year: string };
const monthCache = new Map<string, Month | null>();
export function calendarMonth(cal: string, zone: string, y: number, m: number, d: number): Month | null {
  const key = `${cal}|${zone}|${y}-${m}-${d}`;
  const hit = monthCache.get(key);
  if (hit !== undefined) return hit;
  let out: Month | null = null;
  try {
    const f = new Intl.DateTimeFormat(`en-u-ca-${cal}`, { timeZone: "UTC", year: "numeric", month: "long" });
    if (f.resolvedOptions().calendar === cal || cal.startsWith("islamic")) {
      const noon = Date.UTC(y, m - 1, d, 12);
      const read = (off: number) => {
        const p = f.formatToParts(noon + off * 86_400_000);
        const get = (t: string) => p.find(x => (x.type as string) === t)?.value ?? "";
        return { month: get("month"), year: get("year") || get("relatedYear") };
      };
      const now = read(0);
      let back = 0;
      while (back < 32 && read(-back - 1).month === now.month) back++;
      let on = 0;
      while (on < 32 && read(on + 1).month === now.month) on++;
      // the months either side of this one, by name, so a leap month shows where it falls
      const names: string[] = [];
      let at = 0;
      let last = "";
      for (let off = -back - 170; off <= on + 200; off += 5) {
        const n = read(off).month;
        if (n !== last) {
          names.push(n);
          last = n;
          if (off <= 0) at = names.length - 1;
        }
      }
      if (names[at] !== now.month) at = names.indexOf(now.month);
      const label = (n: string) => (/^\d/.test(n) || /^Month/i.test(n) || cal === "chinese" ? `${n.replace(/^Month\s*/i, "").replace(/ Month$/i, "")} month` : n);
      out = { cells: list(names.map(label), cal), index: Math.max(0, at), start: back, length: back + on + 1, year: now.year };
    }
  } catch {
    out = null;
  }
  if (monthCache.size > 200) monthCache.clear();
  monthCache.set(key, out);
  return out;
}

type Lore = Pick<OrreryLaneState, "origin" | "usedSince" | "curious" | "lore">;
const LORE: Record<MoreLaneId, Lore> = {
  "stem-year": { lore: "Ten heavenly stems meet twelve earthly branches: sixty years before the same pair returns.", origin: "The sexagenary cycle pairs ten stems (five elements, yang and yin) with twelve branches, later given animals.", usedSince: "For days since the Shang oracle bones, over 3,000 years ago; for years since the Han dynasty.", curious: "Turning sixty means your own birth pair has come home. The change is drawn here at the Start of Spring, as the Four Pillars tradition does." },
  katun: { lore: "7,200 days, about 19.7 years: the Maya Long Count's generation.", origin: "Twenty tuns of 360 days make a k'atun; twenty k'atuns make a b'ak'tun.", usedSince: "Long Count dates are carved from the 1st century BCE.", curious: "Maya cities raised a stone when a k'atun closed. The one before last ended a b'ak'tun on December 21, 2012." },
  saturn: { lore: "Where Saturn stands among the twelve signs, seen from Earth. One round takes 29.5 years.", origin: "The slowest wanderer visible to the bare eye.", usedSince: "Babylonian diaries follow Saturn from the 7th century BCE.", curious: "Coming back to where it stood at your birth, near 29 and 58, is what people call a Saturn return." },
  jupiter: { lore: "Jupiter crosses about one sign a year and comes round in 11.9 years.", origin: "Twelve Jupiter years are an old root of the Chinese twelve branches and the Indian Bṛhaspati cycle.", usedSince: "Jupiter year-counting is documented in China by the 4th century BCE.", curious: "Every twenty years it meets Saturn: the great conjunction, last seen on December 21, 2020." },
  metonic: { lore: "Nineteen years hold almost exactly 235 moons, so the Moon's phases return to the same dates.", origin: "Named for Meton of Athens; Babylonian astronomers knew it too.", usedSince: "Meton announced it in 432 BCE. It still sets Easter and the Hebrew leap years.", curious: "The Antikythera machine turns this cycle in bronze. Your 19th birthday had nearly the same Moon as your birth." },
  sunspots: { lore: "The Sun's own tide of storms, about eleven years from quiet to quiet.", origin: "Its magnetic field winds up, breaks out as spots, and flips over.", usedSince: "Samuel Heinrich Schwabe found it in 1843 after 17 years of drawing the Sun.", curious: "This lane runs on the average length from December 2019, when Cycle 25 began. Real cycles last from 9 to 14 years." },
  olympiad: { lore: "Four Greek years, each with its crown games. The third belongs to Apollo's Pythian Games, here at Delphi.", origin: "The circuit of the great games: Olympia, Nemea, Isthmia and the Pythia at Delphi.", usedSince: "Counted from 776 BCE; the Pythian Games took this place in 582 BCE.", curious: "At Delphi the first contest was not a race but a song to Apollo. The year is turned here at midsummer." },
  sabbat: { lore: "The four turning points of the Sun and the four fire days midway between them.", origin: "Gaelic festivals (Imbolc, Beltane, Lughnasadh, Samhain) joined with the solstices and equinoxes.", usedSince: "The old festivals are medieval and older; the wheel of eight was drawn in 1950s Britain.", curious: "The midpoints here follow the real Sun, so they fall a few days after the calendar dates people keep." },
  "solar-term": { lore: "Twenty-four steps of the Sun, fifteen degrees each: a farmer's year.", origin: "Jiéqì, made in the Yellow River valley to time sowing and harvest.", usedSince: "All twenty-four are listed by the 2nd century BCE.", curious: "UNESCO added them to humanity's living heritage in 2016." },
  haab: { lore: "Eighteen months of twenty days, and five days at the end that belong to no month.", origin: "The Maya year of 365 days, the farming partner of the sacred 260.", usedSince: "Carved and painted since before the Common Era; still kept in highland Guatemala.", curious: "Haab' and Tzolk'in meet again only after 52 years: the Calendar Round." },
  eclipse: { lore: "The Sun passes the Moon's crossing points twice in 346.6 days. Only then can they cover each other.", origin: "The Moon's path is tilted five degrees, so most new and full Moons miss.", usedSince: "Babylonian scribes were predicting eclipse windows by the 6th century BCE.", curious: "Each season lasts about five weeks and always holds at least two eclipses." },
  venus: { lore: "584 days from one passage before the Sun to the next: morning star, hidden, evening star, hidden.", origin: "The bright light the Maya timed wars and rites by.", usedSince: "The Venus tablet of Ammisaduqa records it from the 17th century BCE.", curious: "Five of these rounds fit eight years almost perfectly, and draw a five-petalled flower around the Earth." },
  mercury: { lore: "116 days from passing between us and the Sun to doing it again.", origin: "The quickest wanderer, never far from sunrise or sunset.", usedSince: "Followed in Babylonian records since the first millennium BCE.", curious: "Mercury seems to run backward for about three weeks around each near passage: it is overtaking us on the inside lane." },
  persian: { lore: "The Persian solar year begins at the very moment of the spring equinox.", origin: "Shaped by Omar Khayyam and his colleagues in 1079.", usedSince: "The modern form has been Iran's and Afghanistan's calendar since the 1920s.", curious: "Because it follows the Sun itself, it keeps the seasons better than our own calendar." },
  ethiopic: { lore: "Twelve months of thirty days and a short thirteenth.", origin: "Descends from the Egyptian and Coptic year.", usedSince: "Ethiopia has kept it since antiquity.", curious: "It runs seven to eight years behind the Gregorian count: thirteen months of sunshine, people say." },
  saka: { lore: "India's national solar calendar, from Chaitra at the spring equinox.", origin: "Counts years from the Śaka era, 78 CE.", usedSince: "Made the official civil calendar in 1957.", curious: "You'll find its date printed beside the Gregorian one on Indian government papers." },
  hebrew: { lore: "Months follow the Moon; a thirteenth month in seven of nineteen years holds them to the seasons.", origin: "Month names came home from Babylon with the returning exiles.", usedSince: "The calculated form is credited to Hillel II, 4th century CE.", curious: "Its days begin at sunset; this lane turns at midnight, so in the evening the date is already one further." },
  hijri: { lore: "Twelve true moons and no leap month, so it walks backward through the seasons.", origin: "Counted from the Hijra, the journey from Mecca to Medina in 622.", usedSince: "Set in order under Caliph ʿUmar, about 638.", curious: "Ramadan meets every season in about 33 years. Local sightings of the crescent can move a month by a day." },
  "chinese-month": { lore: "Each month opens on the day of the new Moon; a leap month steps in when the Sun falls behind.", origin: "A Moon calendar steered by the twenty-four solar terms.", usedSince: "Its roots are Shang; today's rules date from 1645.", curious: "Lunar New Year, the Dragon Boat and the Mid-Autumn Moon all come from this count." },
  tithi: { lore: "One thirtieth of the Moon's round: twelve degrees gained on the Sun.", origin: "The lunar day of the Indian almanac, the pañcāṅga.", usedSince: "Used since the Vedic age and still the date of most Hindu festivals.", curious: "The Moon runs unevenly, so a tithi lasts from about 19 to 26 hours." },
  "stem-day": { lore: "Sixty named days, one after another, never reset.", origin: "The same stems and branches as the years, counted by the day.", usedSince: "On Shang oracle bones, about 1250 BCE.", curious: "It may be the longest unbroken day-count people have kept." },
  "night-lord": { lore: "Nine lords take the nights in turn.", origin: "Scholars call them G1 to G9; most of their names are still unread.", usedSince: "They stand beside Classic Maya dates.", curious: "Nine is the number of levels in the Maya underworld." },
  sidereal: { lore: "Which slice of the star sphere stands due south now, where you are.", origin: "The Earth turns once against the stars in 23 hours 56 minutes.", usedSince: "Astronomers have steered by it since Hipparchus.", curious: "That is why each star rises four minutes earlier every night." },
  "moon-day": { lore: "The Moon's own day over you, 24 hours and 50 minutes long.", origin: "The Moon moves on while the Earth turns, so it rises later each day.", usedSince: "Shore people have read the tides by it for as long as there have been boats.", curious: "Most coasts have two high tides in one of these days, which is why they come about 50 minutes later tomorrow." },
};
const NAME: Record<MoreLaneId, [string, string, OrreryLaneState["tier"], number]> = {
  "stem-year": ["Chinese sixty-year round", "60 years", "celebrated", 1.115],
  saturn: ["Saturn through the signs", "29.5 years", "measured", 1.11],
  katun: ["Maya k'atun (Long Count)", "20 k'atuns, 394 years", "celebrated", 1.105],
  metonic: ["Metonic cycle", "19 years", "measured", 1.1],
  jupiter: ["Jupiter through the signs", "11.9 years", "measured", 1.095],
  sunspots: ["Sunspot cycle", "about 11 years", "measured", 1.09],
  olympiad: ["Olympiad", "4 years", "celebrated", 1.085],
  sabbat: ["Wheel of the year", "1 year", "celebrated", 0.99],
  venus: ["Venus round", "584 days", "measured", 0.985],
  eclipse: ["Eclipse seasons", "346.6 days", "measured", 0.98],
  "solar-term": ["Twenty-four solar terms", "1 year", "measured", 0.975],
  mercury: ["Mercury round", "116 days", "measured", 0.97],
  haab: ["Maya Haab'", "365 days", "celebrated", 0.965],
  persian: ["Persian months", "1 year", "celebrated", 0.8],
  ethiopic: ["Ethiopian months", "1 year", "celebrated", 0.795],
  saka: ["Indian national months", "1 year", "celebrated", 0.79],
  hebrew: ["Hebrew months", "354 to 385 days", "celebrated", 0.785],
  hijri: ["Islamic months", "354 days", "celebrated", 0.78],
  "chinese-month": ["Chinese moon months", "354 to 385 days", "celebrated", 0.775],
  tithi: ["Tithi, the lunar day", "29.5 days", "measured", 0.7],
  "stem-day": ["Chinese sixty-day round", "60 days", "celebrated", 0.6],
  "night-lord": ["Nine Lords of the Night", "9 days", "celebrated", 0.595],
  sidereal: ["Star time", "23h 56m", "measured", 0.5],
  "moon-day": ["The Moon's day", "24h 50m", "measured", 0.495],
};
export const MORE_LANE_TITLE = Object.fromEntries(Object.entries(NAME).map(([k, v]) => [k, v[0]])) as Record<MoreLaneId, string>;

let cached: { key: string; lanes: Map<MoreLaneId, OrreryLaneState> } | null = null;

export function computeMoreLanes(c: MoreCtx): Map<MoreLaneId, OrreryLaneState> {
  // nothing here moves visibly within a second
  const key = `${Math.floor(c.date.getTime() / 1000)}|${c.lat.toFixed(2)}|${c.lon.toFixed(2)}|${c.zone}`;
  if (cached?.key === key) return cached.lanes;
  const out = new Map<MoreLaneId, OrreryLaneState>();
  const put = (id: MoreLaneId, cells: OrreryCell[], at: number, activeLabel?: string) => {
    const x = mod(at, cells.length);
    const index = Math.min(cells.length - 1, Math.floor(x));
    const [name, cycle, tier, speedT] = NAME[id];
    out.set(id, { id, name, cycle, tier, speedT, index, progress: x - index, cells, activeLabel: activeLabel ?? cells[index]!.label, ...LORE[id] });
  };
  const jdn = civilJdn(c.y, c.m, c.d);
  const maya = jdn - 584283;
  const leap = (c.y % 4 === 0 && c.y % 100 !== 0) || c.y % 400 === 0;
  const yearFrac = (jdn - civilJdn(c.y, 1, 1) + c.dayFrac) / (leap ? 366 : 365);
  const sun = SunPosition(c.date).elon;
  const moon = EclipticGeoMoon(c.date).lon;

  const spring = mod(sun - 315, 360);
  const stemYear = c.m <= 2 && spring > 180 ? c.y - 1 : c.y;
  put("stem-year", CELLS.stemYear, mod(stemYear - 4, 60) + spring / 360);
  put("stem-day", CELLS.stemDay, mod(jdn + 49, 60) + c.dayFrac);
  put("katun", CELLS.katun, (maya + c.dayFrac) / 7200);
  for (const [id, body, cells] of [["saturn", Body.Saturn, CELLS.signsS], ["jupiter", Body.Jupiter, CELLS.signsJ]] as const) put(id, cells, Ecliptic(GeoVector(body, c.date, true)).elon / 30);
  put("metonic", CELLS.metonic, mod(c.y, 19) + yearFrac);
  put("sunspots", CELLS.sun, (mod(c.y + yearFrac - 2019.96, 11) / 11) * 4);
  // the Greek year turned at midsummer; year 1 of the first Olympiad began in 776 BCE
  const summer = mod(sun - 90, 360);
  const greek = c.m < 7 && summer > 180 ? c.y - 1 : c.y;
  const games = greek + 775;
  put("olympiad", CELLS.games, mod(games, 4) + summer / 360, `${CELLS.games[mod(games, 4)]!.label} · Olympiad ${Math.floor(games / 4) + 1}`);
  put("sabbat", CELLS.wheel, sun / 45);
  put("solar-term", CELLS.terms, spring / 15);
  const haab = mod(maya + 348, 365);
  const month = Math.floor(haab / 20);
  put("haab", CELLS.haab, month + ((haab % 20) + c.dayFrac) / (month === 18 ? 5 : 20), `${haab % 20} ${HAAB[month]}`);
  const t = (c.date.getTime() / 86_400_000 + 2440587.5 - 2451545) / 36525;
  put("eclipse", CELLS.eclipse, mod(sun - (125.0445 - 1934.1363 * t) + 18, 360) / 36);
  const earth = EclipticLongitude(Body.Earth, c.date);
  put("venus", CELLS.venus, mod(EclipticLongitude(Body.Venus, c.date) - earth, 360) / 90);
  put("mercury", CELLS.mercury, mod(EclipticLongitude(Body.Mercury, c.date) - earth, 360) / 90);
  put("tithi", CELLS.tithi, mod(moon - sun, 360) / 12);
  put("night-lord", CELLS.lords, mod(maya - 1, 9) + c.dayFrac);
  const lst = mod(SiderealTime(c.date) + c.lon / 15, 24);
  put("sidereal", CELLS.sidereal, lst);
  put("moon-day", CELLS.tide, mod(lst - Equator(Body.Moon, c.date, new Observer(c.lat, c.lon, 0), true, true).ra, 24) / 6);
  for (const [id, cal] of [["persian", "persian"], ["ethiopic", "ethiopic"], ["saka", "indian"], ["hebrew", "hebrew"], ["hijri", "islamic-umalqura"], ["chinese-month", "chinese"]] as const) {
    const mth = calendarMonth(cal, c.zone, c.y, c.m, c.d);
    if (mth) put(id, mth.cells, mth.index + (mth.start + c.dayFrac) / mth.length, `${mth.start + 1} ${mth.cells[mth.index]!.label}${mth.year ? ` ${mth.year}` : ""}`);
  }
  cached = { key, lanes: out };
  return out;
}

/** The first lanes with the new ones set in where their speed belongs. */
export function weaveLanes(lanes: OrreryLaneState[], more: Map<MoreLaneId, OrreryLaneState>): OrreryLaneState[] {
  return lanes.flatMap((l, i) => {
    const mine = (MORE_LANES_AFTER[l.id] ?? []).flatMap(id => more.get(id) ?? []);
    const next = lanes[i + 1]?.speedT ?? 0;
    // colour runs on from the lane above toward the one below
    return [l, ...mine.map((x, k) => ({ ...x, speedT: l.speedT + ((next - l.speedT) * (k + 1)) / (mine.length + 1) }))];
  });
}
