// The kitchen timer. A running timer stores when it ends, not how many
// seconds are left, so it can't drift and survives a page reload.

export type Timer = { durationMs: number } & ({ endsAt: number } | { pausedMs: number });

export const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;
/** How long the "Time's up" alert stays before it clears itself. */
export const ALERT_MS = 3 * MINUTE_MS;

/** Longest number pad entry: H MM SS. */
export const MAX_DIGITS = 5;
const MAX_MS = 10 * HOUR_MS - 1000;

export function isPaused(timer: Timer): timer is Timer & { pausedMs: number } {
  return "pausedMs" in timer;
}

/** Time left; negative once it has ended. */
export function remainingMs(timer: Timer, now = Date.now()) {
  return isPaused(timer) ? timer.pausedMs : timer.endsAt - now;
}

/** "7:42" or "1:07:42". */
export function formatSeconds(total: number) {
  const pad = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = pad(total % 60);
  return h > 0 ? `${h}:${pad(m)}:${s}` : `${m}:${s}`;
}

/** Number pad digits as typed, like a microwave: "730" is "7:30". */
export function formatDigits(digits: string) {
  const d = digits.padStart(3, "0");
  const end = `${d.slice(-4, -2)}:${d.slice(-2)}`;
  return d.length > 4 ? `${d.slice(0, -4)}:${end}` : end;
}

/** "730" is 7 min 30 s; "90" is 90 seconds. */
export function digitsToMs(digits: string) {
  const d = digits.padStart(MAX_DIGITS, "0");
  const ms = Number(d.slice(0, -4)) * HOUR_MS + Number(d.slice(-4, -2)) * MINUTE_MS + Number(d.slice(-2)) * 1000;
  return Math.min(ms, MAX_MS);
}

/** A timer saved earlier, or null if there is none worth resuming. */
export function parseTimer(json: string | null): Timer | null {
  try {
    const t = JSON.parse(json ?? "null") as Partial<{ durationMs: number; endsAt: number; pausedMs: number }> | null;
    if (!t || !Number.isFinite(t.durationMs)) return null;
    if (!Number.isFinite(t.pausedMs) && !Number.isFinite(t.endsAt)) return null;
    const timer = t as Timer;
    return remainingMs(timer) > -ALERT_MS ? timer : null;
  } catch {
    return null;
  }
}
