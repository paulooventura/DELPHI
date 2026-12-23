/**
 * The Heliodrome's mixer: five faders over the temple's time sound, kept on this device and heard in every
 * room (the portal pages load the same module). 70 is the sound as tuned; 0 is silent; 100 is about twice as loud.
 */
export type MixPart = "high" | "low" | "temple" | "ticks" | "bells";
export type HeliodromeMix = Record<MixPart, number>;

export const MIX_NEUTRAL = 70;
export const MIX_DEFAULT: HeliodromeMix = { high: 70, low: 70, temple: 70, ticks: 70, bells: 70 };
export const MIX_PARTS: { id: MixPart; name: string; note: string }[] = [
  { id: "high", name: "High tones", note: "The bright, fast cycles" },
  { id: "low", name: "Low tones", note: "The deep hum and slow cycles" },
  { id: "temple", name: "Temple", note: "The sound of the hall around you" },
  { id: "ticks", name: "Ticks", note: "The knock on every second" },
  { id: "bells", name: "Bells", note: "Minutes, hours, sunrise and sunset" },
];
/** Chord notes from here up belong to the high fader (two octaves above the root). */
export const MIX_SPLIT_HZ = 500;

const KEY = "pm-heliodrome-mix";
const listeners = new Set<() => void>();
let mix: HeliodromeMix = MIX_DEFAULT;

export function readMix(raw: string | null): HeliodromeMix {
  try {
    const v = JSON.parse(raw || "{}") as Partial<Record<MixPart, unknown>>;
    const one = (p: MixPart) =>
      typeof v?.[p] === "number" && Number.isFinite(v[p]) ? Math.max(0, Math.min(100, Math.round(v[p] as number))) : MIX_DEFAULT[p];
    return { high: one("high"), low: one("low"), temple: one("temple"), ticks: one("ticks"), bells: one("bells") };
  } catch {
    return MIX_DEFAULT;
  }
}

/** Fader position to gain: squared, so the travel feels even to the ear. */
export function mixGain(level: number): number {
  return level <= 0 ? 0 : (level / MIX_NEUTRAL) ** 2;
}

export function getMix(): HeliodromeMix {
  return mix;
}

export function mixGainOf(part: MixPart): number {
  return mixGain(mix[part]);
}

export function setMix(next: Partial<HeliodromeMix>): void {
  mix = { ...mix, ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(mix));
  } catch {
    /* private mode: the mix lasts for this visit */
  }
  listeners.forEach(fn => fn());
}

export function subscribeMix(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

if (typeof window !== "undefined") {
  try {
    mix = readMix(localStorage.getItem(KEY));
  } catch {
    /* storage blocked */
  }
  window.addEventListener("storage", e => {
    if (e.key !== KEY) return;
    mix = readMix(e.newValue);
    listeners.forEach(fn => fn());
  });
}
