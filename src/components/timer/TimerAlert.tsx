"use client";

import { BellRing, Plus } from "lucide-react";
import { useTimer } from "@/components/timer/TimerProvider";
import { Button } from "@/components/ui/Button";
import { formatSeconds } from "@/lib/timer";

/** Covers everything on every page when the timer ends, until Stop or ALERT_MS. */
export function TimerAlert() {
  const { timer, secondsLeft, addMinute, clear } = useTimer();
  if (!timer || secondsLeft > 0) return null;
  const ago = Math.abs(secondsLeft);

  return (
    // Same colors in both themes: this has to stand out from either.
    <div
      role="alert"
      className="fixed inset-0 z-[80] flex animate-alert flex-col items-center justify-center gap-8 bg-amber-400 p-10 text-black"
    >
      <BellRing size={140} />
      <div className="text-[9rem] font-bold leading-none">Time&apos;s up</div>
      <div className="text-kiosk-2xl font-semibold tabular-nums">
        {formatSeconds(timer.durationMs / 1000)} timer{ago > 0 && ` · ended ${formatSeconds(ago)} ago`}
      </div>
      <div className="mt-6 flex w-full max-w-3xl gap-4">
        <Button size="lg" className="flex-1" onClick={addMinute}>
          <Plus size={32} /> 1 min
        </Button>
        <Button size="lg" variant="primary" className="flex-1" onClick={clear}>
          Stop
        </Button>
      </div>
    </div>
  );
}
