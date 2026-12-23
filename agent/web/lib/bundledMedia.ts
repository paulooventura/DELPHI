/**
 * Did a fetch of one of our own sound files work?
 *
 * On the website that is `res.ok`. In the iPhone app, Capacitor hands media files (m4a, wav, mp4) to the
 * page without an HTTP status, so `status` is 0 and `ok` is false although the whole file is there.
 * Reading that as a failure made the Pythia fall back to the phone's robotic voice (found Dec 22 2026).
 */
export function mediaArrived(res: Pick<Response, "ok" | "status" | "type">): boolean {
  return res.ok || (res.status === 0 && res.type !== "error" && res.type !== "opaque" && res.type !== "opaqueredirect");
}
