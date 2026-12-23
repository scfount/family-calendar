"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { ALERT_MS, isPaused, MINUTE_MS, parseTimer, remainingMs, type Timer } from "@/lib/timer";

const STORAGE_KEY = "fc:timer";
const TICK_MS = 250;

type TimerCtx = {
  /** The one timer: running, paused, or ended and waiting for Stop. */
  timer: Timer | null;
  /** Whole seconds left; zero or less once it has ended. */
  secondsLeft: number;
  start: (durationMs: number) => void;
  pause: () => void;
  resume: () => void;
  addMinute: () => void;
  clear: () => void;
};

const Ctx = createContext<TimerCtx | null>(null);

export function useTimer() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useTimer must be used inside TimerProvider");
  return ctx;
}

const secondsOf = (timer: Timer | null) => (timer ? Math.ceil(remainingMs(timer) / 1000) : 0);

/** Keeps the kitchen timer going on every page. It is saved in this browser only. */
export function TimerProvider({ children }: { children: ReactNode }) {
  const [timer, setTimer] = useState<Timer | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const show = useCallback((next: Timer | null) => {
    setTimer(next);
    setSecondsLeft(secondsOf(next));
  }, []);

  const set = useCallback(
    (next: Timer | null) => {
      if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else localStorage.removeItem(STORAGE_KEY);
      show(next);
    },
    [show]
  );

  // Pick up a timer from before a reload.
  useEffect(() => show(parseTimer(localStorage.getItem(STORAGE_KEY))), [show]);

  useEffect(() => {
    if (!timer || isPaused(timer)) return;
    const id = setInterval(() => {
      if (remainingMs(timer) <= -ALERT_MS) set(null);
      else setSecondsLeft(secondsOf(timer));
    }, TICK_MS);
    return () => clearInterval(id);
  }, [timer, set]);

  const start = (durationMs: number) => set({ durationMs, endsAt: Date.now() + durationMs });

  const value: TimerCtx = {
    timer,
    secondsLeft,
    start,
    pause: () => timer && set({ durationMs: timer.durationMs, pausedMs: remainingMs(timer) }),
    resume: () => timer && set({ durationMs: timer.durationMs, endsAt: Date.now() + remainingMs(timer) }),
    addMinute: () => {
      if (!timer) return;
      const durationMs = timer.durationMs + MINUTE_MS;
      if (isPaused(timer)) set({ durationMs, pausedMs: timer.pausedMs + MINUTE_MS });
      else if (remainingMs(timer) <= 0) start(MINUTE_MS);
      else set({ durationMs, endsAt: timer.endsAt + MINUTE_MS });
    },
    clear: () => set(null),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
