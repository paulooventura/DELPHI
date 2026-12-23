import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({
  native: true,
  purchaseProduct: vi.fn(),
  getPurchases: vi.fn(),
  restorePurchases: vi.fn(),
  getProduct: vi.fn(),
  addListener: vi.fn(),
  grant: vi.fn(),
  web: vi.fn(),
}));
vi.mock("./shell", () => ({ isNativeShell: () => store.native }));
vi.mock("../store/storeGate", () => ({ grantPurchase: store.grant }));
vi.mock("../store/webPurchase", () => ({ startWebCheckout: store.web }));
vi.mock("@capgo/native-purchases", () => ({ NativePurchases: store, PURCHASE_TYPE: { INAPP: "inapp" } }));

import { TEMPLE_PRODUCT_ID, buyTemple, restoreTemple, watchTemplePurchase } from "./purchase";

const owned = { productIdentifier: TEMPLE_PRODUCT_ID };

beforeEach(() => {
  vi.resetAllMocks();
  store.native = true;
  store.getPurchases.mockResolvedValue({ purchases: [] });
});

describe("temple purchase", () => {
  it("sends a browser to the web checkout, never to the app store", async () => {
    store.native = false;
    store.web.mockResolvedValue("unavailable");
    expect(await buyTemple()).toBe("unavailable");
    expect(store.web).toHaveBeenCalledTimes(1);
    expect(store.purchaseProduct).not.toHaveBeenCalled();
  });

  it("unlocks only when the store confirms", async () => {
    store.purchaseProduct.mockResolvedValue(owned);
    expect(await buyTemple()).toBe("unlocked");
    expect(store.grant).toHaveBeenCalledTimes(1);
  });

  it("keeps the temple shut on cancel, a waiting payment, or an error", async () => {
    store.purchaseProduct.mockRejectedValueOnce(new Error("User cancelled"));
    expect(await buyTemple()).toBe("cancelled");
    store.purchaseProduct.mockRejectedValueOnce(
      Object.assign(new Error("Purchase is not purchased"), { code: "PURCHASE_STATE_2" }),
    );
    expect(await buyTemple()).toBe("pending");
    store.purchaseProduct.mockResolvedValueOnce({ ...owned, purchaseState: "2" });
    expect(await buyTemple()).toBe("pending");
    store.purchaseProduct.mockRejectedValueOnce(new Error("network"));
    expect(await buyTemple()).toBe("failed");
    expect(store.grant).not.toHaveBeenCalled();
  });

  it("an already-owned error unlocks when the store lists it", async () => {
    store.purchaseProduct.mockRejectedValue(new Error("ITEM_ALREADY_OWNED"));
    store.getPurchases.mockResolvedValue({ purchases: [{ ...owned, purchaseState: "1" }] });
    expect(await buyTemple()).toBe("unlocked");
  });

  it("restores a past purchase, never a refunded or different one", async () => {
    store.getPurchases.mockResolvedValue({
      purchases: [{ ...owned, revocationDate: "2027-01-01" }, { productIdentifier: "other" }],
    });
    expect(await restoreTemple()).toBe("none");
    store.getPurchases.mockResolvedValue({ purchases: [owned] });
    expect(await restoreTemple()).toBe("unlocked");
  });

  it("unlocks later when a waiting payment clears", async () => {
    await watchTemplePurchase();
    expect(store.grant).not.toHaveBeenCalled();
    store.addListener.mock.calls[0][1](owned);
    expect(store.grant).toHaveBeenCalledTimes(1);
  });
});
