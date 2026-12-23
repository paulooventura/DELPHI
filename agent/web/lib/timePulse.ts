/**
 * The felt clock (Paulo, Dec 22 2026): a little pulse each second, a small vibration on the minute,
 * a deeper one on the hour. One place decides which beat this second is, for every room.
 */
export type TimeBeat = "second" | "minute" | "hour";

export function timeBeat(d: Date): TimeBeat {
  if (d.getSeconds() !== 0) return "second";
  return d.getMinutes() === 0 ? "hour" : "minute";
}

/**
 * Calls `onBeat` once per wall-clock second, on the second. Timers late by more than half a second
 * (a paused app) are dropped, so coming back never plays a burst or a beat out of time.
 */
export function startTimePulse(onBeat: (beat: TimeBeat) => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const arm = () => {
    const wait = 1000 - (Date.now() % 1000);
    const due = Date.now() + wait;
    timer = setTimeout(() => {
      if (Math.abs(Date.now() - due) < 500) onBeat(timeBeat(new Date(Math.round(Date.now() / 1000) * 1000)));
      arm();
    }, wait);
  };
  arm();
  return () => clearTimeout(timer);
}
