"use client";

import { useEffect, useState } from "react";
import { PmDialog } from "./PmDialog";
import { claimWebPurchase } from "../../lib/store/webPurchase";

type Outcome = "unlocked" | "no" | "failed";

/** Reads ?temple=<session> when someone returns from paying on the website, or opens the link they saved. */
export function WebUnlock({ onUnlocked }: { onUnlocked: () => void }) {
  const [id] = useState(() =>
    typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("temple"),
  );
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    void claimWebPurchase(id).then(r => {
      if (!alive) return;
      if (r !== "failed") window.history.replaceState(window.history.state, "", window.location.pathname);
      setOutcome(r);
      if (r === "unlocked") onUnlocked();
    });
    return () => {
      alive = false;
    };
    // Once per page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (!id || !outcome) return null;
  const link = `${window.location.origin}/?temple=${id}`;
  return (
    <PmDialog
      title={outcome === "unlocked" ? "The temple is open" : "Not unlocked yet"}
      onClose={() => setOutcome(null)}
      closeLabel="Enter"
    >
      {outcome === "unlocked" ? (
        <>
          <p className="pm-dialog-lede">
            Thank you. Every room is open in this browser. To open them in another browser, save your personal link.
          </p>
          <div className="pm-list">
            <button
              type="button"
              className="pm-row"
              onClick={() => void navigator.clipboard?.writeText(link).then(() => setCopied(true), () => {})}
            >
              {copied ? "Link copied" : "Copy my link"}
              <span>Keep it private, like a ticket</span>
            </button>
          </div>
        </>
      ) : (
        <p className="pm-dialog-lede">
          {outcome === "failed"
            ? "We couldn't reach the payment service. Reload this page in a moment; your payment is safe."
            : "We couldn't find a completed payment for this link. If you paid, write to contact@pauloventura.org with your receipt."}
        </p>
      )}
    </PmDialog>
  );
}
