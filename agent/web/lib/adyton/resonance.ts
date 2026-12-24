/**
 * "Does this page match your experience?" (Paulo, Dec 23 2026): the polarity scale instead of stars. People judge
 * whether the page is true to what they lived, never the substance. Anonymous: only the page and the answer are
 * kept, with the day. Totals are not shown to the public, so a crowd can't vote down a safety warning.
 *
 * ON since Dec 24 2026 (Paulo: "let users not review a substance, but be like, hey, this is accurate to what I've
 * experienced"). An answer is kept on the phone at once; it reaches us only when the server has the table (run the SQL in
 * supabase/migrations/20261223000000…) and ADYTON_RESONANCE=1. Until then the page says it is kept on this phone.
 */
export const RESONANCE_ON: boolean = true;

export const RESONANCE_STEPS = [
  { value: -2, label: "Not accurate" },
  { value: -1, label: "Mostly not" },
  { value: 0, label: "Half and half" },
  { value: 1, label: "Accurate" },
  { value: 2, label: "Very accurate" },
] as const;

export type Resonance = { page: string; value: number };

export function pageKey(name: string): string {
  return name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}

/** Exactly a page and one of the five answers; anything else sent along is dropped. */
export function readResonance(body: unknown): Resonance | null {
  if (!body || typeof body !== "object") return null;
  const { page, value } = body as Record<string, unknown>;
  if (typeof page !== "string" || !page || page.length > 60 || pageKey(page) !== page) return null;
  if (!RESONANCE_STEPS.some(s => s.value === value)) return null;
  return { page, value: value as number };
}

const KEY = "pm-resonance:";
const remembered = (page: string): number | null => {
  try {
    const v = localStorage.getItem(KEY + page);
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
};

const CSS = `
.ady-res{text-align:center}
.ady-res-row{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:12px 0 8px}
.ady .ady-res-row button{min-height:56px;padding:6px 2px;border-radius:12px!important;clip-path:none!important;font:500 13px/1.2 var(--font-ui,inherit);letter-spacing:0;text-transform:none;color:#fff;cursor:pointer;
  border:1px solid rgba(255,255,255,.22)!important;background:var(--res)!important}
.ady .ady-res-row button[aria-pressed="true"]{border-color:#ffe6bf!important;box-shadow:0 0 0 1px #ffe6bf,0 0 18px rgba(255,214,150,.35)!important}
.ady-res-note{min-height:3em;font-size:14px}
`;
const TINT = ["#26324a", "#22404a", "#1d4b44", "#1c6049", "#1f7a55"];

/** Adds the scale to an open Adyton page, just before its closing disclaimer. */
export function mountResonance(name: string, on: boolean = RESONANCE_ON): void {
  if (!on) return;
  const article = document.querySelector("article.ady");
  if (!article || article.querySelector(".ady-res")) return;
  const page = pageKey(name);
  if (!document.getElementById("ady-res-css")) {
    const s = document.createElement("style");
    s.id = "ady-res-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  const box = document.createElement("section");
  box.className = "ady-sec ady-res";
  box.innerHTML =
    '<h3>Is this accurate to what you lived?</h3><p>You are judging this page, not the substance.</p><div class="ady-res-row" role="group" aria-label="From not accurate to very accurate"></div>' +
    '<p class="ady-res-note" aria-live="polite">Anonymous. We keep only your answer, never who sent it.</p>';
  const row = box.querySelector(".ady-res-row")!;
  const note = box.querySelector(".ady-res-note")!;
  let mine = remembered(page);
  const buttons = RESONANCE_STEPS.map((s, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = s.label;
    b.style.setProperty("--res", TINT[i]!);
    b.addEventListener("click", () => void send(s.value));
    row.appendChild(b);
    return b;
  });
  const paint = () =>
    buttons.forEach((b, i) => {
      b.setAttribute("aria-pressed", String(RESONANCE_STEPS[i]!.value === mine));
      b.disabled = mine !== null;
    });
  async function send(value: number) {
    if (mine !== null) return;
    mine = value;
    paint();
    try {
      const base = (window as { PM_API_BASE?: string }).PM_API_BASE || "";
      const r = await fetch(`${base}/api/adyton/resonance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        body: JSON.stringify({ page, value }),
      });
      // 404: the shared count isn't open yet, so the answer stays here.
      const here = r.status === 404;
      if (!r.ok && !here) throw new Error(String(r.status));
      try {
        localStorage.setItem(KEY + page, String(value));
      } catch {
        /* private mode */
      }
      note.textContent = (here ? "Thank you. Your answer is kept on this phone. " : "Thank you. ") + "If you or someone else feels unwell now, call 911 or Poison Control, 1-800-222-1222.";
    } catch {
      mine = null;
      paint();
      note.textContent = "That didn't go through. Check your connection and tap again.";
    }
  }
  paint();
  if (mine !== null) note.textContent = "You answered this one. Thank you.";
  article.insertBefore(box, article.querySelector(".adyton-disclaimer, .ady-back-end"));
}
