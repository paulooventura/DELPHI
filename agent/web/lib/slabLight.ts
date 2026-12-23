/**
 * Light for every crystal slab (Paulo, Dec 23 2026: the buttons and boxes should look like the opening's
 * emerald, slightly transparent, with the shimmer). Each slab on screen gets --tx and --ty, as the emerald
 * does in stoneTilt.ts, shifted a little by where it sits so the light travels across the page.
 *
 * Only slabs in view are written to, about 20 times a second, and only when the light really moved, so a
 * long list costs nothing. The colours live in onyx.css (--slab-*) and public/portal.html (#emerald-slabs).
 */
import { trackTilt } from "./stoneTilt";

export const SLABS =
  ".onyx-cut,.onyx-tool-btn,.onyx-primary-btn,.onyx-ghost-btn,.onyx-layer-chip,.onyx-row,.onyx-held-chip,.onyx-held-reset," +
  ".onyx-share-row,.onyx-share-cancel,.onyx-distill-pick,.onyx-distill-chip,.onyx-time-filter,.onyx-orrery-filter-btn," +
  ".onyx-overlay-close,.onyx-chamber-back,.onyx-sky-back,.onyx-sky-align-btn,.onyx-you-chip,.onyx-why,.onyx-filt," +
  ".onyx-share-sheet,.onyx-sheet,.onyx-decomp-card,.onyx-about-block,.onyx-held,.onyx-cast-frame,.onyx-cast-result," +
  ".onyx-cast-spread-slot,.onyx-place-field,.onyx-orrery-teach,.pm-row,.tr-row," +
  ".screen.active button,.screen.active .ledge,.screen.active .card,.modal button,.modal,.gate button,.gate .box";

const WRITE_MS = 50;
const RESCAN_MS = 700;
const MOST = 70;

/** How far a slab's own place on screen shifts its light. */
export function slabShift(centre: number, size: number): number {
  return size > 0 ? Math.max(-0.5, Math.min(0.5, centre / size - 0.5)) * 0.9 : 0;
}

export function followSlabs(): () => void {
  let seen: { el: HTMLElement; dx: number; dy: number }[] = [];
  let scanned = -1e9;
  let wrote = 0;
  let last = "";
  const scan = () => {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const next: typeof seen = [];
    for (const el of document.querySelectorAll<HTMLElement>(SLABS)) {
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
      next.push({ el, dx: slabShift(r.left + r.width / 2, W), dy: slabShift(r.top + r.height / 2, H) });
      if (next.length >= MOST) break;
    }
    seen = next;
    last = "";
  };
  return trackTilt((x, y, now) => {
    if (document.visibilityState !== "visible" || now - wrote < WRITE_MS) return;
    wrote = now;
    if (now - scanned > RESCAN_MS) {
      scanned = now;
      scan();
    }
    const key = `${x.toFixed(2)},${y.toFixed(2)}`;
    if (key === last) return;
    last = key;
    for (const s of seen) {
      s.el.style.setProperty("--tx", (x + s.dx).toFixed(2));
      s.el.style.setProperty("--ty", (y + s.dy).toFixed(2));
    }
  });
}
