import { writeLocal } from "../localChange";

const STORAGE_KEY = "delphi.worldCycles.v1";
const ALL_SEEN = "pm.worldCycles.all";

export type WorldCyclePreferences = {
  enabledIds: string[];
  presetId: string | null;
  ayanamsa: "lahiri" | "fagan_bradley";
};

export function defaultPreferences(defaultEnabledIds: string[]): WorldCyclePreferences {
  return {
    enabledIds: [...defaultEnabledIds],
    presetId: "all",
    ayanamsa: "lahiri",
  };
}

export function loadPreferences(defaultEnabledIds: string[]): WorldCyclePreferences {
  const fallback = defaultPreferences(defaultEnabledIds);
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<WorldCyclePreferences>;
    // "planet" was the old starting set, not a choice; "all" always means all, also when calendars are added.
    if (parsed.presetId === "all" || (parsed.presetId === "planet" && !window.localStorage.getItem(ALL_SEEN))) {
      window.localStorage.setItem(ALL_SEEN, "1");
      return { ...fallback, ayanamsa: parsed.ayanamsa === "fagan_bradley" ? "fagan_bradley" : "lahiri" };
    }
    return {
      enabledIds: Array.isArray(parsed.enabledIds) ? parsed.enabledIds.map(String) : fallback.enabledIds,
      presetId: typeof parsed.presetId === "string" || parsed.presetId === null ? parsed.presetId : fallback.presetId,
      ayanamsa: parsed.ayanamsa === "fagan_bradley" ? "fagan_bradley" : "lahiri",
    };
  } catch {
    return fallback;
  }
}

export function savePreferences(prefs: WorldCyclePreferences): void {
  if (typeof window === "undefined") return;
  try {
    writeLocal(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore quota */
  }
}
