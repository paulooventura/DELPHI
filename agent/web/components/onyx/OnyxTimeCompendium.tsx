"use client";

import type { WorldCyclePreferences } from "../../lib/worldCycles";

/**
 * The time-unit compendium now lives inside the Atlas panel (AtlasPanel), where each
 * clock system expands to show its units, era and sources. Kept as a no-op so the
 * Atlas screen has one calm panel instead of two stacked lists.
 */
export function OnyxTimeCompendium(_props: {
  prefs: WorldCyclePreferences;
  onChange: (next: WorldCyclePreferences) => void;
}) {
  return null;
}
