/**
 * Cross-platform haptics — Capacitor (real Taptic on iOS) → Vibration API fallback.
 * Muted automatically when the app is backgrounded / closed so a pending second-tick
 * cannot buzz after the user leaves.
 */

import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

export type HapticKind = "second" | "minute" | "hour" | "tick" | "step" | "deep";

/** The gap between the two sounds of a resting heartbeat. */
const DUB_MS = 300;

let muted = false;
/** Bumps whenever we mute so in-flight async pulses abort mid-sequence. */
let epoch = 0;
let lifecycleInstalled = false;
/** Chrome blocks vibrate until a user gesture — wait for one. */
let userGestureUnlocked = false;

function canUseCapacitor(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function unlockFromUserGesture(): void {
  userGestureUnlocked = true;
}

/** True after the first pointer/key gesture (web Vibration API requires it). */
export function hapticsGestureUnlocked(): boolean {
  return userGestureUnlocked || canUseCapacitor();
}

function vibrateWeb(pattern: number | number[]): void {
  if (typeof navigator === "undefined" || !navigator.vibrate) return;
  // Desktop Chrome: calling vibrate before a gesture floods the console and
  // never actually vibrates. Skip until the user has touched/keyed once.
  if (!hapticsGestureUnlocked()) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* no-op */
  }
}

function syncMuteFromVisibility(): void {
  if (typeof document === "undefined") return;
  if (document.visibilityState === "hidden") {
    muted = true;
  }
}

/** Hard-mute (and cancel web vibration). Used on background / unmount. */
export function muteHaptics(): void {
  muted = true;
  epoch += 1;
  vibrateWeb(0);
}

export function unmuteHaptics(): void {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") {
    muted = true;
    return;
  }
  muted = false;
}

export function hapticsMuted(): boolean {
  syncMuteFromVisibility();
  return muted;
}

/**
 * Install once: mute on hide/pagehide, unmute on return.
 * Safe to call repeatedly — only attaches listeners once.
 */
export function installHapticLifecycle(): void {
  if (typeof window === "undefined" || lifecycleInstalled) return;
  lifecycleInstalled = true;

  const onVis = () => {
    if (document.visibilityState === "hidden") muteHaptics();
    else unmuteHaptics();
  };
  const onHide = () => muteHaptics();

  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("pagehide", onHide);
  window.addEventListener("freeze", onHide);
  // iOS Capacitor often fires blur as the shell is dismissed.
  window.addEventListener("blur", onHide);
  window.addEventListener("focus", () => unmuteHaptics());
  window.addEventListener("pointerdown", unlockFromUserGesture, { once: true, capture: true });
  window.addEventListener("keydown", unlockFromUserGesture, { once: true, capture: true });

  syncMuteFromVisibility();
}

/** Soft second tick / confirmation / depth steps / minute bloom. */
export async function pulseHaptic(kind: HapticKind): Promise<void> {
  if (typeof window === "undefined") return;
  installHapticLifecycle();
  syncMuteFromVisibility();
  if (muted) return;

  const myEpoch = epoch;

  if (canUseCapacitor()) {
    try {
      switch (kind) {
        case "second":
          // A resting heartbeat, 60 a minute: "lub" firmer, "dub" softer about 0.3 s later (Paulo, Dec 22 2026).
          if (muted || myEpoch !== epoch) return;
          await Haptics.impact({ style: ImpactStyle.Medium });
          await new Promise(r => setTimeout(r, DUB_MS));
          if (muted || myEpoch !== epoch) return;
          await Haptics.impact({ style: ImpactStyle.Light });
          return;
        case "tick":
          if (muted || myEpoch !== epoch) return;
          await Haptics.impact({ style: ImpactStyle.Light });
          return;
        case "step":
          if (muted || myEpoch !== epoch) return;
          await Haptics.impact({ style: ImpactStyle.Medium });
          return;
        case "minute":
          // One short hum: clearly not a heartbeat, clearly less than the hour.
          if (muted || myEpoch !== epoch) return;
          await Haptics.vibrate({ duration: 220 });
          return;
        case "hour":
          // A strike, then a long hum, like a bell.
          if (muted || myEpoch !== epoch) return;
          await Haptics.impact({ style: ImpactStyle.Heavy });
          await new Promise(r => setTimeout(r, 120));
          if (muted || myEpoch !== epoch) return;
          await Haptics.vibrate({ duration: 700 });
          await new Promise(r => setTimeout(r, 850));
          if (muted || myEpoch !== epoch) return;
          await Haptics.impact({ style: ImpactStyle.Heavy });
          return;
        case "deep":
          if (muted || myEpoch !== epoch) return;
          await Haptics.impact({ style: ImpactStyle.Heavy });
          // A short second hit for the “chime” feel.
          await new Promise(r => setTimeout(r, 40));
          if (muted || myEpoch !== epoch) return;
          await Haptics.notification({ type: NotificationType.Success });
          return;
        default:
          if (muted || myEpoch !== epoch) return;
          await Haptics.selectionStart();
          return;
      }
    } catch {
      /* fall through to web */
    }
  }

  if (muted || myEpoch !== epoch) return;

  switch (kind) {
    case "second":
      vibrateWeb([14, DUB_MS - 14, 7]);
      break;
    case "tick":
      vibrateWeb(8);
      break;
    case "step":
      vibrateWeb(14);
      break;
    case "deep":
      vibrateWeb([20, 40, 30]);
      break;
    case "minute":
      vibrateWeb(220);
      break;
    case "hour":
      vibrateWeb([60, 90, 700, 120, 80]);
      break;
  }
}

/** Cancel in-flight web vibration and abort multi-hit sequences (does not stay muted). */
export function cancelHaptic(): void {
  epoch += 1;
  vibrateWeb(0);
}
