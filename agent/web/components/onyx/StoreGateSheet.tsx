"use client";

import { PmDialog } from "./PmDialog";
import { PURCHASE_REQUEST_EVENT, STORE_GATE, startTrial, type StoreGateState } from "../../lib/store/storeGate";

/** The one place a locked chamber sends the pilgrim: try it, unlock it, or go to Agon (free). */
export function StoreGateSheet({
  state,
  onClose,
  onUnlocked,
}: {
  state: StoreGateState;
  onClose: () => void;
  onUnlocked: () => void;
}) {
  return (
    <PmDialog title="Unlock Pneuma Mundi" size="s" onClose={onClose} closeLabel="Back to the Omphalos">
      <p className="pm-dialog-lede">
        The sky, the clocks of the world, the library and your own chart open with the full temple.
        Agon stays open to everyone.
      </p>
      <div className="pm-list">
        {state.trialAvailable ? (
          <button
            type="button"
            className="pm-row"
            onClick={() => {
              startTrial();
              onUnlocked();
            }}
          >
            Try everything free
            <span>{STORE_GATE.trialDays} days, nothing to pay, no card</span>
          </button>
        ) : (
          <p className="onyx-layer-meta" style={{ textAlign: "center" }}>
            Your free days have ended.
          </p>
        )}
        <button
          type="button"
          className="pm-row"
          onClick={() => window.dispatchEvent(new CustomEvent(PURCHASE_REQUEST_EVENT))}
        >
          Unlock the temple
          <span>One purchase through the App Store</span>
        </button>
        <a className="pm-row" href="/agon">
          Agon, the gathering
          <span>Free · enroll without unlocking</span>
        </a>
      </div>
    </PmDialog>
  );
}
