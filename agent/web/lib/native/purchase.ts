/**
 * The temple unlock: one non-consumable purchase through the App Store or Google Play.
 * The store takes the payment and keeps the record; this file only asks it and, when it
 * confirms, calls `grantPurchase()`. In a browser, buying goes to Stripe (lib/store/webPurchase.ts).
 */

import { grantPurchase } from "../store/storeGate";
import { startWebCheckout } from "../store/webPurchase";
import { isNativeShell } from "./shell";

/** Must match the product ID in App Store Connect and in Play Console. */
export const TEMPLE_PRODUCT_ID = "org.pauloventura.delphi.temple";

export type PurchaseResult = "unlocked" | "cancelled" | "pending" | "none" | "unavailable" | "failed";

type StorePurchase = {
  productIdentifier: string;
  /** Android: "1" bought, "2" waiting for payment. Unset on iOS. */
  purchaseState?: string;
  /** iOS: set when Apple refunded it. */
  revocationDate?: string;
};

/** A record that really owns the unlock: right product, paid, not refunded. */
export function ownsTemple(p: StorePurchase): boolean {
  if (p.productIdentifier !== TEMPLE_PRODUCT_ID || p.revocationDate) return false;
  return p.purchaseState === undefined || p.purchaseState === "1";
}

/** The plugins report a closed sheet or a waiting payment as an error; tell them apart. */
export function purchaseErrorResult(err: unknown): PurchaseResult {
  const e = err as { message?: unknown; code?: unknown } | null;
  const s = `${String(e?.code ?? "")} ${String(e?.message ?? "")}`.toLowerCase();
  if (/user.?cancel/.test(s)) return "cancelled";
  if (/purchase_state_2|pending/.test(s)) return "pending";
  return "failed";
}

async function plugin() {
  return import("@capgo/native-purchases");
}

/** What the signed-in store account owns now. */
async function checkOwned(): Promise<boolean> {
  const { NativePurchases, PURCHASE_TYPE } = await plugin();
  const { purchases } = await NativePurchases.getPurchases({
    productType: PURCHASE_TYPE.INAPP,
    onlyCurrentEntitlements: true,
  });
  if (!purchases.some(ownsTemple)) return false;
  grantPurchase();
  return true;
}

/** The store's own price for this person's country, or null. */
export async function templePrice(): Promise<string | null> {
  if (!isNativeShell()) return null;
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const { product } = await NativePurchases.getProduct({
      productIdentifier: TEMPLE_PRODUCT_ID,
      productType: PURCHASE_TYPE.INAPP,
    });
    return product.priceString || null;
  } catch {
    return null;
  }
}

export async function buyTemple(): Promise<PurchaseResult> {
  // The website sells it through Stripe. The apps must use their own store.
  if (!isNativeShell()) return startWebCheckout();
  try {
    const { NativePurchases, PURCHASE_TYPE } = await plugin();
    const t = await NativePurchases.purchaseProduct({
      productIdentifier: TEMPLE_PRODUCT_ID,
      productType: PURCHASE_TYPE.INAPP,
    });
    if (!ownsTemple(t)) return t.purchaseState === "2" ? "pending" : "failed";
    grantPurchase();
    return "unlocked";
  } catch (err) {
    const result = purchaseErrorResult(err);
    // "Already owned" arrives as an error on Android: ask the store before saying it failed.
    if (result === "failed" && (await checkOwned().catch(() => false))) return "unlocked";
    return result;
  }
}

export async function restoreTemple(): Promise<PurchaseResult> {
  if (!isNativeShell()) return "unavailable";
  try {
    const { NativePurchases } = await plugin();
    await NativePurchases.restorePurchases();
    return (await checkOwned()) ? "unlocked" : "none";
  } catch (err) {
    return purchaseErrorResult(err) === "cancelled" ? "cancelled" : "failed";
  }
}

/**
 * On launch: pick up a purchase made on another phone, and one that finishes later
 * (a parent approves, a slow payment clears). It only ever unlocks, so being offline
 * or signed out never takes the temple away from someone who paid.
 */
export async function watchTemplePurchase(): Promise<void> {
  if (!isNativeShell()) return;
  try {
    const { NativePurchases } = await plugin();
    await NativePurchases.addListener("transactionUpdated", t => {
      if (ownsTemple(t)) grantPurchase();
    });
    await checkOwned();
  } catch {
    /* no store on this device */
  }
}
