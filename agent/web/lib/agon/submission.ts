import { createHash } from "node:crypto";

/**
 * One press of "Submit for review" is one enrollment. When a connection stalls, the browser or the network can
 * deliver the same request twice (seen live Dec 23 2026, nine seconds apart), so the row's id is made from the
 * request itself: a repeat has the same id and the database keeps the first. A changed form gets its own id.
 */
export function submissionId(body: Record<string, unknown>): string {
  const h = createHash("sha256").update(JSON.stringify(Object.keys(body).sort().map((k) => [k, body[k]]))).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
