/**
 * Server side of the website unlock: one US$2.29 Stripe Checkout payment, and a check that it was paid.
 * Uses STRIPE_SECRET_KEY (a restricted key with write access to Checkout Sessions is enough).
 * No card data touches this site; Stripe hosts the payment page.
 */

export const TEMPLE_PRODUCT = "pneuma-mundi-temple";
export const TEMPLE_CENTS = 229;
const API = "https://api.stripe.com/v1/checkout/sessions";

type Fetch = typeof fetch;

export function stripeKey(): string {
  return (process.env.STRIPE_SECRET_KEY ?? "").trim();
}

/** The website lock is on only when it is switched on AND there is a way to pay. */
export function webGateEnabled(): boolean {
  return process.env.NEXT_PUBLIC_STORE_GATE === "1" && stripeKey() !== "";
}

export function checkoutBody(origin: string): URLSearchParams {
  return new URLSearchParams({
    mode: "payment",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(TEMPLE_CENTS),
    "line_items[0][price_data][product_data][name]": "Pneuma Mundi: the whole temple",
    "line_items[0][price_data][product_data][description]": "One-time unlock of every room on the website. No subscription.",
    "metadata[product]": TEMPLE_PRODUCT,
    "payment_intent_data[metadata][product]": TEMPLE_PRODUCT,
    "payment_intent_data[description]": "Pneuma Mundi: the whole temple (website unlock)",
    success_url: `${origin}/?temple={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/`,
  });
}

export async function createCheckout(origin: string, key = stripeKey(), f: Fetch = fetch): Promise<string | null> {
  const res = await f(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: checkoutBody(origin).toString(),
    cache: "no-store",
  });
  if (!res.ok) return null;
  const { url } = (await res.json()) as { url?: string };
  return typeof url === "string" && url.startsWith("https://checkout.stripe.com/") ? url : null;
}

export const SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

type Session = {
  payment_status?: string;
  metadata?: Record<string, string> | null;
  payment_intent?: { latest_charge?: { refunded?: boolean } | string | null } | string | null;
};

/** Paid, for this product, and not refunded. */
export function sessionUnlocks(s: Session): boolean {
  if (s.payment_status !== "paid" || s.metadata?.product !== TEMPLE_PRODUCT) return false;
  const charge = s.payment_intent && typeof s.payment_intent === "object" ? s.payment_intent.latest_charge : null;
  return !(charge && typeof charge === "object" && charge.refunded);
}

export async function verifyCheckout(id: string, key = stripeKey(), f: Fetch = fetch): Promise<boolean | null> {
  if (!SESSION_ID.test(id)) return false;
  const res = await f(`${API}/${id}?expand[]=payment_intent.latest_charge`, {
    headers: { Authorization: `Bearer ${key}` },
    cache: "no-store",
  });
  if (res.status === 404) return false;
  if (!res.ok) return null;
  return sessionUnlocks((await res.json()) as Session);
}
