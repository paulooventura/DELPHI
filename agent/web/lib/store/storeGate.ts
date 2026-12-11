/**
 * Store gate: the demo opens Agon, the Heliodrome and the Studies; everything else unlocks
 * with one purchase.
 *
 * Paulo, 2026-12-02 (inbox M583e535f): "Let's have the demo only give access to the agon,
 * heliodrome, and studies. They don't get the divinations, or aether, psyche... if they
 * attempt to go there, we can have a guided 'preview' of what they're missing." Agon
 * (/agon, /tonal) sits outside the app shell and is never gated. The Omphalos stays open
 * so the doors can be seen, and About stays open for privacy and the replay.
 *
 * Paulo, 2026-12-11: the unlock shown here is US$2.29. The 2 December US$9.99 label
 * is retired. OFF until the App Store purchase is wired (`STORE_GATE.enabled`). QA:
 * `?gate=1` or localStorage pm-store-gate=on turns it on in one browser. A native
 * purchase (StoreKit, later) calls `grantPurchase()`; nothing here takes payment.
 * The trial mechanics remain (trialDays > 0 offers a free window) but the chosen
 * model is the demo.
 */

export const STORE_GATE = {
  enabled: false,
  trialDays: 0,
  /** Display price; the App Store sets the real one per region. Paulo, 2026-12-11. */
  priceLabel: "US$2.29",
  /** Open in the demo. "studies" is the Mouseion door (/studies). */
  demoModes: ["home", "rings", "studies", "tools", "about"] as readonly string[],
} as const;

/** Which narrated preview a locked room plays (`/voice/preview-<id>-pythia.m4a`). */
export type PreviewId = "aether" | "psyche" | "cast" | "instruments";

export function previewFor(mode: string): PreviewId {
  if (mode === "sky") return "aether";
  if (mode === "you") return "psyche";
  if (mode === "cast") return "cast";
  return "instruments";
}

const PURCHASED_KEY = "pm-purchased";
const TRIAL_KEY = "pm-trial-start";
const FORCE_KEY = "pm-store-gate";
const DAY_MS = 86_400_000;

export type StoreGateState = {
  enabled: boolean;
  purchased: boolean;
  /** Trial never started. */
  trialAvailable: boolean;
  /** Whole days left in a running trial, or 0 when it has ended / never began. */
  trialDaysLeft: number;
};

function read(key: string): string | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode: the gate re-asks next open */
  }
}

export function storeGateEnabled(search?: string): boolean {
  if (STORE_GATE.enabled) return true;
  if (read(FORCE_KEY) === "on") return true;
  try {
    const q = search ?? (typeof window === "undefined" ? "" : window.location.search);
    return new URLSearchParams(q).get("gate") === "1";
  } catch {
    return false;
  }
}

export function storeGateState(now = Date.now(), search?: string): StoreGateState {
  const enabled = storeGateEnabled(search);
  const purchased = read(PURCHASED_KEY) === "1";
  const started = Number(read(TRIAL_KEY));
  const trialAvailable = STORE_GATE.trialDays > 0 && !(started > 0);
  const left = started > 0 ? Math.ceil((started + STORE_GATE.trialDays * DAY_MS - now) / DAY_MS) : 0;
  return { enabled, purchased, trialAvailable, trialDaysLeft: Math.max(0, left) };
}

/** True when the chamber may open now. */
export function chamberOpen(mode: string, state: StoreGateState = storeGateState()): boolean {
  if (!state.enabled || state.purchased) return true;
  if (STORE_GATE.demoModes.includes(mode)) return true;
  return state.trialDaysLeft > 0;
}

export function startTrial(now = Date.now()): void {
  if (Number(read(TRIAL_KEY)) > 0) return;
  write(TRIAL_KEY, String(now));
}

/** Called by the native purchase flow once the store confirms. */
export function grantPurchase(): void {
  write(PURCHASED_KEY, "1");
}

/** The native shell listens for this to open its purchase sheet. */
export const PURCHASE_REQUEST_EVENT = "pm-purchase-request";
