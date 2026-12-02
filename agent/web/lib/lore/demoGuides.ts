/**
 * DEMO GATES — narrated previews before a demo chamber is entered.
 *
 * The Pneuma demo chambers the temple shows on purpose — Agon (Show Thyself), the
 * Heliodrome (the wheels) and the Studies (the Mouseion / library) — open behind a
 * demo gate whose only content is a narrated preview: the Pythia's voice walking the
 * pilgrim through what the chamber holds, before the door itself.
 *
 * Narration rides the same delivery chain as every guided surface (lib/guideVoice):
 * a bundled Pythia clip when one exists, on-device speech otherwise. Nothing leaves
 * the device; the guide is narration, not a character.
 */

export type DemoChamberId = "agon" | "heliodrome" | "studies";

export type DemoChamberGuide = {
  id: DemoChamberId;
  name: string;
  tagline: string;
  previewLines: readonly string[];
};

export const DEMO_CHAMBERS: readonly DemoChamberGuide[] = [
  {
    id: "agon",
    name: "Agon",
    tagline: "Show Thyself",
    previewLines: [
      "Agon. The gathering. Show Thyself.",
      "People who carry the world together. Events, crews, nights.",
      "The way in is simple: you bring the world, the gathering brings the music.",
    ],
  },
  {
    id: "heliodrome",
    name: "Heliodrome",
    tagline: "the wheels",
    previewLines: [
      "Heliodrome. The clocks of the world.",
      "Every cycle running now, on the great wheel. The jewels at its centre.",
    ],
  },
  {
    id: "studies",
    name: "Studies",
    tagline: "the library",
    previewLines: [
      "Mouseion. The library.",
      "Scales and papers behind the question. The deep reading, patiently kept.",
    ],
  },
];

export function demoChamberById(id: string): DemoChamberGuide | null {
  const chamber = DEMO_CHAMBERS.find(c => c.id === id);
  return chamber ?? null;
}

/** The spoken preview for a demo chamber, in the Pythia's calm house tone. */
export function demoPreviewScript(id: string): string {
  const chamber = demoChamberById(id);
  if (!chamber) return "";
  return chamber.previewLines.join(" · ");
}

// ── Demo gate state ───────────────────────────────────────────────────────────

let demoGateChamber: DemoChamberId | null = null;

/** Arm the demo gate for a chamber. One gate per open; the pilgrim answers it. */
export function armDemoGate(chamber: DemoChamberId): void {
  demoGateChamber = chamber;
}

/** Take the armed demo gate. Returns the chamber, or null when none was armed. */
export function takeDemoGate(): DemoChamberId | null {
  const id = demoGateChamber;
  demoGateChamber = null;
  return id;
}

/** True while a demo gate is waiting on the pilgrim. */
export function demoGateOpen(): boolean {
  return demoGateChamber !== null;
}

// ── Agon voice guide ──────────────────────────────────────────────────────────

/**
 * The Agon voice guide — the Pythia's spoken lines for the Show Thyself demo, keyed
 * by step. A bundled clip wins over device speech (see lib/guideVoice); the text here is
 * the source the clip was cut from, and the device fallback speaks it verbatim.
 */
export const AGON_GUIDE_LINES: Record<string, string> = {
  open: "Agon. The gathering. Show Thyself.",
  events: "The directory of the gathering. Events, crews, nights.",
  enroll: "To join the gathering. Enroll when the door is yours to open.",
};

export function agonGuideLine(id: string): string {
  return AGON_GUIDE_LINES[id] ?? AGON_GUIDE_LINES.open;
}
