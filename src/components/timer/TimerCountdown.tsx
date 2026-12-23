"use client";

import clsx from "clsx";
import { Pause, Play, Plus, X } from "lucide-react";
import { useTimer } from "@/components/timer/TimerProvider";
import { Button } from "@/components/ui/Button";
import { formatSeconds, isPaused, type Timer } from "@/lib/timer";

/** The time left, big enough to read from across the room. */
export function TimerCountdown({ timer }: { timer: Timer }) {
  const { secondsLeft, addMinute, pause, resume, clear } = useTimer();
  const paused = isPaused(timer);
  const seconds = Math.max(0, secondsLeft);

  return (
    <div className="flex h-full flex-col items-center justify-between p-10">
      <div
        role="timer"
        className={clsx(
          "flex flex-1 items-center font-bold leading-none tabular-nums",
          seconds >= 3600 ? "text-[21vw]" : "text-[29vw]",
          paused && "text-zinc-500"
        )}
      >
        {formatSeconds(seconds)}
      </div>
      <div className="mb-10 h-5 w-full overflow-hidden rounded-full bg-zinc-800">
        <div
          className={clsx("h-full rounded-full", paused ? "bg-zinc-500" : "bg-blue-600")}
          style={{ width: `${(seconds * 1000 * 100) / timer.durationMs}%` }}
        />
      </div>
      <div className="grid w-full max-w-5xl grid-cols-3 gap-4">
        <Button size="lg" onClick={addMinute}>
          <Plus size={32} /> 1 min
        </Button>
        <Button size="lg" variant={paused ? "primary" : "secondary"} onClick={paused ? resume : pause}>
          {paused ? <Play size={32} /> : <Pause size={32} />} {paused ? "Resume" : "Pause"}
        </Button>
        <Button size="lg" variant="danger" onClick={clear}>
          <X size={32} /> Cancel
        </Button>
      </div>
    </div>
  );
}
