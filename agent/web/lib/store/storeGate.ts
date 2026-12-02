/**
 * Store gate — everything except Agon locks until purchase, with a try-before-you-buy window.
 *
 * OFF by default. The pricing and trial terms are Paulo's call (asked in his HQ inbox,
 * 2026-12-02); `STORE_GATE` holds the mechanics so either answer is a one-line change:
 *  - `trialDays > 0`: a full free trial that starts on purpose (the pilgrim taps "Start").
 *  - `demoModes`: chambers that stay open forever as the demo, trial or not.
 * Agon (/agon, /tonal) is outside the app shell and never gated.
 *
 * QA: `?gate=1` (or localStorage pm-store-gate=on) turns the gate on in this browser.
 * A native purchase (StoreKit, later) calls `grantPurchase()`; nothing here takes payment.
 */

export const STORE_GATE = {
  enabled: false,
  trialDays: 7,
  /** Open without purchase: the Omphalos itself, so the doors and the gate can be seen. */
  demoModes: ["home"] as readonly string[],
} as const;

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
