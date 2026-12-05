"use client";

import { useState } from "react";

/** Copy the template as plain text, or print it (the browser's Print offers Save as PDF). */
export default function Actions({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the text is on the page to select */
    }
  };
  return (
    <div className="agd-actions">
      <button type="button" className="agd-btn" onClick={copy}>
        {copied ? "Copied" : "Copy as text"}
      </button>
      <button type="button" className="agd-btn" onClick={() => window.print()}>
        Print or save as PDF
      </button>
    </div>
  );
}
