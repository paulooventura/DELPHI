import { afterEach, describe, expect, it, vi } from "vitest";
import { TEMPLE_PRODUCT, checkoutBody, createCheckout, sessionUnlocks, verifyCheckout, webGateEnabled } from "./stripeTemple";

const paid = { payment_status: "paid", metadata: { product: TEMPLE_PRODUCT } };
const reply = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status }));
const ID = "cs_live_abcdefghijklmnop";

afterEach(() => vi.unstubAllEnvs());

describe("website unlock", () => {
  it("locks the website only when there is also a way to pay", () => {
    vi.stubEnv("NEXT_PUBLIC_STORE_GATE", "1");
    vi.stubEnv("STRIPE_SECRET_KEY", "");
    expect(webGateEnabled()).toBe(false);
    vi.stubEnv("STRIPE_SECRET_KEY", "k");
    expect(webGateEnabled()).toBe(true);
    vi.stubEnv("NEXT_PUBLIC_STORE_GATE", "");
    expect(webGateEnabled()).toBe(false);
  });

  it("charges US$2.29 once and comes back with the session", () => {
    const b = checkoutBody("https://x.org");
    expect(b.get("mode")).toBe("payment");
    expect(b.get("line_items[0][price_data][unit_amount]")).toBe("229");
    expect(b.get("success_url")).toBe("https://x.org/?temple={CHECKOUT_SESSION_ID}");
  });

  it("only sends people to Stripe's own page", async () => {
    expect(await createCheckout("https://x.org", "k", reply({ url: "https://checkout.stripe.com/c/1" }))).toBe("https://checkout.stripe.com/c/1");
    expect(await createCheckout("https://x.org", "k", reply({ url: "https://evil.example/" }))).toBeNull();
    expect(await createCheckout("https://x.org", "k", reply({}, 401))).toBeNull();
  });

  it("unlocks for a paid session of this product only", () => {
    expect(sessionUnlocks(paid)).toBe(true);
    expect(sessionUnlocks({ ...paid, payment_status: "unpaid" })).toBe(false);
    expect(sessionUnlocks({ ...paid, metadata: { product: "agon-fee" } })).toBe(false);
    expect(sessionUnlocks({ ...paid, payment_intent: { latest_charge: { refunded: true } } })).toBe(false);
  });

  it("never asks Stripe about a malformed id, and tells an outage from a no", async () => {
    const f = reply(paid);
    expect(await verifyCheckout("../customers", "k", f)).toBe(false);
    expect(f).not.toHaveBeenCalled();
    expect(await verifyCheckout(ID, "k", f)).toBe(true);
    expect(await verifyCheckout(ID, "k", reply({}, 404))).toBe(false);
    expect(await verifyCheckout(ID, "k", reply({}, 500))).toBeNull();
  });
});
