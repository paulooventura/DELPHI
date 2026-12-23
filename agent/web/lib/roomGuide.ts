/**
 * A short spoken walkthrough for each room, in the Pythia's recorded voice: a ring of light rests on the real thing being explained, the page stays
 * lit, and a tap moves on (Paulo, Dec 23 2026: "each tab … has to have a little walkthrough"). Runs by itself the
 * first time a room opens on this device; the small "?" beside the room's name plays it again.
 *
 * Plain DOM, no React, because the portal pages (Mouseion, Adyton) use it too, through lib/portalBundle.ts.
 * Agon and the Omphalos have their own narrated guides.
 */
import { guideVoiceEnabled, preloadGuideVoice, setGuideVoiceEnabled, speakGuideLine, stopGuideVoice, subscribeGuideVoice } from "./guideVoice";
import steps from "./roomGuideSteps.json";

export type RoomStep = {
  /** First selector that is on the page wins; a step with none of them is left out. */
  at: string[];
  title: string;
  text: string;
};

export type RoomId = "aether" | "orrery" | "heliodrome" | "psyche" | "cast" | "atlas" | "senses" | "why" | "mouseion" | "adyton";

/** The words live in roomGuideSteps.json, which scripts/make_guide_voice.py also reads to cut the Pythia's voice. */
export const ROOM_GUIDES = steps as Record<RoomId, RoomStep[]>;

// v2: the guides gained a voice, so phones that saw the silent ones hear them once.
const SEEN = "pm-room-guide-v2:";
/** After a line ends, the guide walks on by itself. */
const NEXT_AFTER_VOICE_MS = 900;

export const roomClipId = (id: RoomId, step: number) => `room.${id}.${step + 1}.pythia`;
export function roomGuideSeen(id: RoomId): boolean {
  try {
    return localStorage.getItem(SEEN + id) === "1";
  } catch {
    return true; // no storage: never nag on every open
  }
}
function markSeen(id: RoomId): void {
  try {
    localStorage.setItem(SEEN + id, "1");
  } catch {
    /* private mode */
  }
}

const CSS = `
.pm-tour{position:fixed;inset:0;z-index:9000;overflow:hidden;cursor:pointer;text-align:center;animation:pm-tour-in .42s ease-out}
.pm-tour-ring{position:absolute;left:0;top:0;pointer-events:none;border-radius:18px;border:1.5px solid rgba(255,214,150,.95);
  box-shadow:0 0 0 200vmax rgba(4,3,10,.42),0 0 22px rgba(214,190,255,.55),inset 0 0 18px rgba(255,200,130,.18);
  transition:transform .55s cubic-bezier(.22,.8,.26,1),width .55s cubic-bezier(.22,.8,.26,1),height .55s cubic-bezier(.22,.8,.26,1)}
.pm-tour-card{position:absolute;left:14px;right:14px;max-width:420px;margin:0 auto;padding:16px 18px 14px;box-sizing:border-box;cursor:default;
  border:1px solid rgba(255,214,150,.45);border-radius:18px;background:rgba(10,7,22,.93);box-shadow:0 12px 40px rgba(0,0,0,.6);color:#f6f2ff}
.pm-tour-card:focus{outline:none}
.pm-tour-card.is-low{bottom:calc(16px + env(safe-area-inset-bottom,0px))}
.pm-tour-card.is-high{top:calc(74px + env(safe-area-inset-top,0px))}
.pm-tour .pm-tour-step{margin:0 0 4px;font-size:12px;letter-spacing:.16em;color:#cfc4ee}
.pm-tour .pm-tour-title{margin:0 0 6px;font-family:var(--font-voice,inherit);font-size:22px;line-height:1.25;font-weight:400;letter-spacing:0;text-transform:none;color:#fff}
.pm-tour .pm-tour-text{margin:0 auto 12px;max-width:36ch;font-size:16px;line-height:1.5;color:#f1ecff}
.pm-tour-row{display:flex;justify-content:space-between;align-items:center;gap:12px}
.pm-tour .pm-tour-row button{min-height:44px;padding:8px 20px;font:inherit;font-size:16px;cursor:pointer;border-radius:22px!important;clip-path:none!important;box-shadow:none!important;text-transform:none;letter-spacing:.02em}
.pm-tour .pm-tour-row button{padding:8px 14px;white-space:nowrap}
.pm-tour .pm-tour-voice{border:1px solid rgba(255,226,180,.35)!important;background:none!important;color:#d9d0f5!important}
.pm-tour .pm-tour-skip{border:0!important;background:none!important;color:#d9d0f5!important}
.pm-tour .pm-tour-next{border:1px solid rgba(255,226,180,.8)!important;background:#5b2fa8!important;color:#fff!important}
.pm-tour button:focus-visible{outline:2px solid #ffe6bf;outline-offset:2px}
button.pm-tour-help.pm-tour-help.pm-tour-help{position:relative;flex:none;width:20px;height:20px;min-height:0!important;padding:0!important;margin:0;border-radius:50%!important;clip-path:none!important;box-shadow:none!important;
  border:1px solid rgba(255,226,180,.75)!important;background:rgba(10,7,22,.6)!important;color:#ffe6bf!important;font:600 12px/18px var(--font-ui,sans-serif)!important;letter-spacing:0!important;text-align:center;cursor:pointer;pointer-events:auto}
button.pm-tour-help.pm-tour-help.pm-tour-help::after{content:"";position:absolute;inset:-12px -8px}
@keyframes pm-tour-in{from{opacity:0}to{opacity:1}}
@media (prefers-reduced-motion:reduce){.pm-tour{animation:none}.pm-tour-ring{transition:none}}
`;

export function ensureRoomGuideCss(): void {
  if (document.getElementById("pm-tour-css")) return;
  const s = document.createElement("style");
  s.id = "pm-tour-css";
  s.textContent = CSS;
  document.head.appendChild(s);
}

function find(step: RoomStep): HTMLElement | null {
  for (const sel of step.at) {
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== "hidden") return el;
    }
  }
  return null;
}

/** The part of the page a finger could scroll to bring this into view; a fixed screen has none and stays put. */
function scroller(t: Element): Element | null {
  for (let n = t.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 4) return n;
  }
  const page = document.scrollingElement;
  return page && page.scrollHeight > page.clientHeight + 4 && getComputedStyle(document.body).overflowY !== "hidden" ? page : null;
}

let open: { close: () => void } | null = null;

/** Play a room's guide now. Returns a function that closes it. */
export function playRoomGuide(id: RoomId): () => void {
  open?.close();
  ensureRoomGuideCss();
  const steps = ROOM_GUIDES[id].filter(find);
  if (!steps.length) return () => {};
  const back = document.activeElement as HTMLElement | null;
  const el = document.createElement("div");
  el.className = "pm-tour";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", "A short guide to this room");
  el.innerHTML =
    '<span class="pm-tour-ring" aria-hidden="true"></span><div class="pm-tour-card" tabindex="-1"><p class="pm-tour-step"></p><h2 class="pm-tour-title"></h2>' +
    '<p class="pm-tour-text" aria-live="polite"></p><div class="pm-tour-row"><button type="button" class="pm-tour-skip">Skip</button><button type="button" class="pm-tour-voice"></button><button type="button" class="pm-tour-next"></button></div></div>';
  const q = <T extends HTMLElement>(c: string) => el.querySelector<T>(c)!;
  const ring = q(".pm-tour-ring");
  const card = q(".pm-tour-card");
  const voiceBtn = q<HTMLButtonElement>(".pm-tour-voice");
  const nextBtn = q<HTMLButtonElement>(".pm-tour-next");
  let i = 0;
  let lost = 0;
  // The guide may scroll the room to reach something; put the room back where it was at the end.
  const scrolls = new Map<Element, number>();
  for (const s of steps) for (let n: Element | null = find(s); n; n = n.parentElement) scrolls.set(n, n.scrollTop);

  const place = () => {
    const t = find(steps[i]!);
    if (!t) {
      // The room was left while the guide was up.
      lost += 1;
      if (lost > 4) close(false);
      return;
    }
    lost = 0;
    const r = t.getBoundingClientRect();
    const W = window.innerWidth;
    const H = window.innerHeight;
    const pad = 8;
    const x = Math.max(6, r.left - pad);
    const y = Math.max(6, r.top - pad);
    const w = Math.min(W - 6, r.right + pad) - x;
    const h = Math.min(H - 6, r.bottom + pad) - y;
    ring.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    ring.style.width = `${Math.round(w)}px`;
    ring.style.height = `${Math.round(h)}px`;
    const low = y + h / 2 < H * 0.5 || h > H * 0.5;
    card.classList.toggle("is-low", low);
    card.classList.toggle("is-high", !low);
  };
  // The Pythia reads each step. Her recordings only: never the phone's own voice.
  const clip = () => roomClipId(id, ROOM_GUIDES[id].indexOf(steps[i]!));
  let heard = false;
  let walkOn = 0;
  const speak = () => {
    window.clearTimeout(walkOn);
    heard = false;
    if (guideVoiceEnabled()) void speakGuideLine(clip(), `${steps[i]!.title}. ${steps[i]!.text}`, true);
  };
  const offVoice = subscribeGuideVoice(p => {
    if (p.playing) {
      if (p.id === clip()) heard = true;
      return;
    }
    if (!heard) return;
    heard = false;
    if (i < steps.length - 1) walkOn = window.setTimeout(next, NEXT_AFTER_VOICE_MS);
  });
  const paintVoice = () => {
    const on = guideVoiceEnabled();
    voiceBtn.textContent = on ? "Voice on" : "Voice off";
    voiceBtn.setAttribute("aria-pressed", String(on));
  };
  const show = () => {
    const s = steps[i]!;
    const t = find(s);
    if (t) {
      const r = t.getBoundingClientRect();
      const tall = r.height > window.innerHeight * 0.7;
      if (tall ? r.top > window.innerHeight * 0.6 || r.bottom < 120 : r.top < 76 || r.bottom > window.innerHeight - 24) {
        const box = scroller(t);
        if (box) box.scrollTop += tall ? r.top - 90 : r.top + r.height / 2 - window.innerHeight / 2;
      }
    }
    q(".pm-tour-step").textContent = `${i + 1} / ${steps.length}`;
    q(".pm-tour-title").textContent = s.title;
    q(".pm-tour-text").textContent = s.text;
    nextBtn.textContent = i === steps.length - 1 ? "Start exploring" : "Next";
    place();
    speak();
  };
  const next = () => {
    window.clearTimeout(walkOn);
    if (i >= steps.length - 1) {
      close(true);
      return;
    }
    i += 1;
    show();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close(true);
    } else if (e.key === "Tab") {
      // Only the guide's own buttons take focus while the guide is up.
      e.preventDefault();
      const all = [...el.querySelectorAll<HTMLButtonElement>("button")];
      const from = all.indexOf(document.activeElement as HTMLButtonElement);
      all[(from + (e.shiftKey ? all.length - 1 : 1) + (from < 0 && e.shiftKey ? 1 : 0)) % all.length]!.focus();
    }
  };
  const tick = window.setInterval(place, 200);
  let closed = false;
  function close(done: boolean) {
    if (closed) return;
    closed = true;
    window.clearInterval(tick);
    window.clearTimeout(walkOn);
    offVoice();
    heard = false;
    stopGuideVoice();
    window.removeEventListener("resize", place);
    document.removeEventListener("keydown", onKey, true);
    el.remove();
    if (done) for (const [n, top] of scrolls) if (n.isConnected && n.scrollTop !== top) n.scrollTop = top;
    if (open === handle) open = null;
    if (done) {
      markSeen(id);
      back?.focus?.({ preventScroll: true });
    }
  }
  const handle = { close: () => close(false) };
  open = handle;
  q(".pm-tour-skip").addEventListener("click", e => {
    e.stopPropagation();
    close(true);
  });
  voiceBtn.addEventListener("click", e => {
    e.stopPropagation();
    const on = !guideVoiceEnabled();
    setGuideVoiceEnabled(on);
    paintVoice();
    window.clearTimeout(walkOn);
    heard = false;
    if (on) speak();
    else stopGuideVoice();
  });
  nextBtn.addEventListener("click", e => {
    e.stopPropagation();
    next();
  });
  el.addEventListener("click", next);
  // Rooms listen for drags and taps on the window; the guide's own touches stay with the guide.
  for (const type of ["pointerdown", "pointerup", "touchstart", "touchend"]) el.addEventListener(type, e => e.stopPropagation());
  document.addEventListener("keydown", onKey, true);
  window.addEventListener("resize", place);
  document.body.appendChild(el);
  paintVoice();
  preloadGuideVoice(steps.map(s => roomClipId(id, ROOM_GUIDES[id].indexOf(s))));
  show();
  card.focus({ preventScroll: true });
  return () => close(false);
}

/** The room is truly in view: its first thing is on top, with no film, dialog or lock over it. */
function roomReady(id: RoomId): boolean {
  if (open || document.querySelector("#studies-intro.show, html.pm-intro-pending")) return false;
  const t = find(ROOM_GUIDES[id][0]!);
  if (!t) return false;
  // A dialog over the room waits its turn; the Orrery is itself a dialog.
  for (const d of document.querySelectorAll('[role="dialog"], .pm-dialog')) if (!d.contains(t) && d.getBoundingClientRect().height > 4) return false;
  const r = t.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = Math.min(window.innerHeight - 40, r.top + Math.min(r.height / 2, 200));
  const hit = document.elementFromPoint(x, y);
  if (!hit) return false;
  return t.contains(hit) || hit.contains(t) || Boolean(t.parentElement?.contains(hit));
}

/** Play the guide by itself the first time, once the room has settled. Returns a cleanup for leaving the room. */
export function armRoomGuide(id: RoomId): () => void {
  if (roomGuideSeen(id)) return () => {};
  let stop: (() => void) | null = null;
  let steady = 0;
  const poll = window.setInterval(() => {
    steady = document.visibilityState === "visible" && roomReady(id) ? steady + 1 : 0;
    if (steady < 4) return;
    window.clearInterval(poll);
    stop = playRoomGuide(id);
  }, 250);
  return () => {
    window.clearInterval(poll);
    stop?.();
  };
}

/** Mouseion and Adyton are two sides of one portal page: follow whichever is showing, and give its title a "?". */
export function followPortalRooms(): void {
  const screen = document.getElementById("screen-studies");
  const heading = document.getElementById("studies-page-title");
  const deck = document.getElementById("studies-deck");
  if (!screen || !heading || !deck) return;
  ensureRoomGuideCss();
  const room = (): RoomId => (deck.classList.contains("is-hr") ? "adyton" : "mouseion");
  const help = document.createElement("button");
  help.type = "button";
  help.className = "pm-tour-help";
  help.textContent = "?";
  help.setAttribute("aria-label", "Show me around this room");
  help.style.cssText = "position:absolute;right:10px;top:22px;width:26px;height:26px;line-height:24px!important";
  help.addEventListener("click", () => playRoomGuide(room()));
  heading.insertAdjacentElement("afterend", help);

  let at: RoomId | null = null;
  let leave: () => void = () => {};
  const sync = () => {
    const now = screen.classList.contains("active") ? room() : null;
    if (now === at) return;
    at = now;
    leave();
    leave = now ? armRoomGuide(now) : () => {};
  };
  const watch = new MutationObserver(sync);
  watch.observe(screen, { attributes: true, attributeFilter: ["class"] });
  watch.observe(deck, { attributes: true, attributeFilter: ["class"] });
  sync();
}
