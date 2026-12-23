/**
 * Public art slots for Cast faces. Missing files fall back to illustrated SVG.
 * Paths match agent/web/lib/lore/ASSET-MANIFEST.md.
 */

const TAROT_MAJOR_FILES: Record<string, string> = {
  "ta-maj-0": "00-the-fool",
  "ta-maj-I": "01-the-magician",
  "ta-maj-II": "02-the-high-priestess",
  "ta-maj-III": "03-the-empress",
  "ta-maj-IV": "04-the-emperor",
  "ta-maj-V": "05-the-hierophant",
  "ta-maj-VI": "06-the-lovers",
  "ta-maj-VII": "07-the-chariot",
  "ta-maj-VIII": "08-strength",
  "ta-maj-IX": "09-the-hermit",
  "ta-maj-X": "10-wheel-of-fortune",
  "ta-maj-XI": "11-justice",
  "ta-maj-XII": "12-the-hanged-man",
  "ta-maj-XIII": "13-death",
  "ta-maj-XIV": "14-temperance",
  "ta-maj-XV": "15-the-devil",
  "ta-maj-XVI": "16-the-tower",
  "ta-maj-XVII": "17-the-star",
  "ta-maj-XVIII": "18-the-moon",
  "ta-maj-XIX": "19-the-sun",
  "ta-maj-XX": "20-judgement",
  "ta-maj-XXI": "21-the-world",
};

const ORISHA_FILES: Record<string, string> = {
  "or-eshu": "eshu",
  "or-ogun": "ogun",
  "or-yemoja": "yemoja",
  "or-oshun": "oshun",
  "or-shango": "shango",
  "or-oya": "oya",
  "or-obatala": "obatala",
  "or-orunmila": "orunmila",
};

const RUNE_FILES: Record<string, string> = {
  "ru-fehu": "fehu",
  "ru-uruz": "uruz",
  "ru-thurisaz": "thurisaz",
  "ru-ansuz": "ansuz",
  "ru-raidho": "raidho",
  "ru-kenaz": "kenaz",
  "ru-gebo": "gebo",
  "ru-wunjo": "wunjo",
  "ru-hagalaz": "hagalaz",
  "ru-nauthiz": "nauthiz",
  "ru-isa": "isa",
  "ru-jera": "jera",
  "ru-eihwaz": "eihwaz",
  "ru-perthro": "perthro",
  "ru-algiz": "algiz",
  "ru-sowilo": "sowilo",
  "ru-tiwaz": "tiwaz",
  "ru-berkano": "berkano",
  "ru-ehwaz": "ehwaz",
  "ru-mannaz": "mannaz",
  "ru-laguz": "laguz",
  "ru-ingwaz": "ingwaz",
  "ru-dagaz": "dagaz",
  "ru-othala": "othala",
};

/**
 * King Wen number (1–64) from a hexagram id. The lore uses `ic-hex-01` … `ic-hex-64`
 * (lib/lore/qualia.ts); older callers and tests use `ix-1` / `ix-01`. Null for anything else.
 */
export function hexagramNumber(id: string): number | null {
  const m = /^(?:ic-hex-|ix-?)(\d{1,2})$/.exec(id);
  const n = m ? Number(m[1]) : 0;
  return n >= 1 && n <= 64 ? n : null;
}

/**
 * A spread carries one system for the whole reading ("tarot"), while the plates are filed by what each card is.
 * Without this every Tarot card lost its picture (Paulo, Dec 23 2026).
 */
function artSystem(system: string, id: string): string {
  if (system !== "tarot") return system;
  if (id.startsWith("ta-maj-")) return "tarot-major";
  if (id.startsWith("ta-")) return "tarot-minor";
  if (id.startsWith("ru-")) return "tarot-rune";
  if (id.startsWith("or-")) return "tarot-orisha";
  if (hexagramNumber(id)) return "tarot-iching";
  return system;
}

export function castArtSrcs(systemIn: string, id: string): string[] {
  const system = artSystem(systemIn, id);
  if (system === "tarot-major") {
    const file = TAROT_MAJOR_FILES[id];
    return file ? [`/cast/tarot/major/${file}.webp`, `/cast/tarot/major/${file}.png`] : [];
  }
  if (system === "tarot-minor") {
    const m = /^ta-(wands|cups|swords|pentacles)-(.+)$/.exec(id);
    if (!m) return [];
    return [
      `/cast/tarot/${m[1]}/${m[2]}.webp`,
      `/cast/tarot/${m[1]}/${m[2]}.png`,
      `/cast/tarot/${m[1]}/suit.png`,
    ];
  }
  // Tarot-dialect faces of the other traditions use the same night-paper plates.
  if (system === "tarot-rune" || system === "tarot-iching" || system === "tarot-orisha") {
    const src = castArtSrc(system, id);
    return src ? [src] : [];
  }
  const primary = castArtSrc(system, id);
  if (!primary) return [];
  const full = fullCardArtSrc(system, id);
  return full ? [full, primary] : [primary];
}

/**
 * Full 2:3 card plates in the tarot's night-paper style, drawn from each sign's defining data
 * (scripts/make_cast_plates.py): every rune stave, all 64 hexagrams, the eight Orisha.
 */
export function fullCardArtSrc(system: string, id: string): string | null {
  if (system === "rune-cast") {
    const file = RUNE_FILES[id];
    return file ? `/cast/runes/${file}.webp` : null;
  }
  if (system === "iching-hexagram") {
    const n = hexagramNumber(id);
    return n ? `/cast/iching/${String(n).padStart(2, "0")}.webp` : null;
  }
  if (system === "orisha-cast") {
    const file = ORISHA_FILES[id];
    return file ? `/cast/orisha/plate-${file}.webp` : null;
  }
  return null;
}

/** The 20 Maya day signs (Imix … Ajaw), plate art ready for a Maya Cast tradition. */
const MAYA_DAY_FILES = [
  "imix", "ik", "akbal", "kan", "chikchan", "kimi", "manik", "lamat", "muluk", "ok",
  "chuen", "eb", "ben", "ix", "men", "kib", "kaban", "etznab", "kawak", "ajaw",
] as const;

export function mayaPlateSrc(dayIndex: number): string | null {
  if (!Number.isFinite(dayIndex)) return null;
  const i = ((Math.trunc(dayIndex) % 20) + 20) % 20;
  return `/cast/maya/${String(i).padStart(2, "0")}-${MAYA_DAY_FILES[i]}.webp`;
}

export function isTarotSystem(system: string): boolean {
  return (
    system === "tarot" ||
    system === "tarot-major" ||
    system === "tarot-minor" ||
    system === "tarot-rune" ||
    system === "tarot-iching" ||
    system === "tarot-orisha"
  );
}

/** True when this entry has a full-bleed card plate (all tarot, plus set-2 plates). */
export function hasFullBleedArt(system: string, id: string): boolean {
  return isTarotSystem(system) || fullCardArtSrc(system, id) !== null;
}

export function castArtSrc(systemIn: string, id: string): string | null {
  const system = artSystem(systemIn, id);
  if (system === "tarot-major") {
    const file = TAROT_MAJOR_FILES[id];
    return file ? `/cast/tarot/major/${file}.webp` : null;
  }
  if (system === "tarot-minor") {
    const m = /^ta-(wands|cups|swords|pentacles)-(.+)$/.exec(id);
    if (!m) return null;
    return `/cast/tarot/${m[1]}/${m[2]}.webp`;
  }
  if (system === "tarot-rune") return fullCardArtSrc("rune-cast", id.startsWith("ru-") ? id : `ru-${id}`);
  if (system === "tarot-iching") {
    return fullCardArtSrc("iching-hexagram", id);
  }
  if (system === "tarot-orisha") return fullCardArtSrc("orisha-cast", id.startsWith("or-") ? id : `or-${id}`);
  if (system === "rune-cast") {
    const file = RUNE_FILES[id];
    return file ? `/cast/runes/${file}.png` : null;
  }
  if (system === "orisha-cast") {
    const file = ORISHA_FILES[id];
    return file ? `/cast/orisha/${file}.png` : null;
  }
  if (system === "iching-hexagram") {
    const n = hexagramNumber(id);
    return n ? `/cast/iching/${String(n).padStart(2, "0")}.png` : null;
  }
  return null;
}

export function coinArtSrc(yang: boolean): string {
  return yang ? "/cast/iching/coin-yang.png" : "/cast/iching/coin-yin.png";
}

export function cowrieArtSrc(open: boolean): string {
  return open ? "/cast/orisha/cowrie-open.png" : "/cast/orisha/cowrie-closed.png";
}
