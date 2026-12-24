import type { AtlasPreset } from "./types";

export const ATLAS_PRESETS: AtlasPreset[] = [
  { id: "all", label: "All calendars", blurb: "Every calendar and way of counting time we carry, all on.", systemIds: [] },
  {
    id: "delphi_classic",
    label: "Pneuma Classic",
    blurb: "Gregorian, tropical, lunar, Chinese year, Tzolk’in (GMT and our own anchor), and 13:20.",
    systemIds: [
      "gregorian",
      "tropical_zodiac",
      "lunar_phase",
      "chinese_year",
      "maya_tzolkin",
      "maya_tzolkin_delphi",
      "galactic_1320",
    ],
  },
  {
    id: "abrahamic",
    label: "Abrahamic",
    blurb: "Gregorian with Hijri, Hebrew, and Persian solar calendars.",
    systemIds: ["gregorian", "hijri", "hebrew", "persian", "lunar_phase"],
  },
  {
    id: "asia",
    label: "Asia",
    blurb: "Chinese lunisolar with Gregorian and tropical solar season.",
    systemIds: ["gregorian", "chinese_lunisolar", "chinese_year", "tropical_zodiac", "lunar_phase"],
  },
  {
    id: "time_compendium",
    label: "Time Compendium",
    blurb:
      "How humanity has counted below the hour — helek, ghaṭi, kè, and the .beat — read through one moment.",
    systemIds: [
      "gregorian",
      "time_hebrew_helek",
      "time_hindu_ghati",
      "time_chinese_ke",
      "time_swatch_beat",
    ],
  },
  {
    id: "planet",
    label: "Planet",
    blurb: "Living calendars from across the globe.",
    systemIds: [
      "gregorian",
      "hijri",
      "hebrew",
      "persian",
      "ethiopian",
      "chinese_lunisolar",
      "maya_tzolkin",
      "galactic_1320",
      "tropical_zodiac",
      "lunar_phase",
    ],
  },
];

export function presetById(id: string): AtlasPreset | undefined {
  return ATLAS_PRESETS.find((p) => p.id === id);
}
