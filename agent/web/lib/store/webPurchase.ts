import { grantPurchase } from "./storeGate";

/** Browser side of the website unlock. The apps never call this: they use their own store. */
export async function startWebCheckout(): Promise<"cancelled" | "unavailable" | "failed"> {
  try {
    const res = await fetch("/api/temple/checkout", { method: "POST" });
    if (res.status === 503) return "unavailable";
    const { url } = (await res.json()) as { url?: string };
    if (!res.ok || !url) return "failed";
    window.location.assign(url);
    return "cancelled"; // leaving the page; nothing to say
  } catch {
    return "failed";
  }
}

/** Back from Stripe, or opening the saved link in another browser: ask the server if it was paid. */
export async function claimWebPurchase(id: string): Promise<"unlocked" | "no" | "failed"> {
  try {
    const res = await fetch(`/api/temple/verify?id=${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!res.ok) return "failed";
    const { ok } = (await res.json()) as { ok?: boolean };
    if (!ok) return "no";
    grantPurchase();
    return "unlocked";
  } catch {
    return "failed";
  }
}
