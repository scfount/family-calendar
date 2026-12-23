"use client";

import clsx from "clsx";
import { Delete, Play } from "lucide-react";
import { useState } from "react";
import { useTimer } from "@/components/timer/TimerProvider";
import { Button } from "@/components/ui/Button";
import { digitsToMs, formatDigits, MAX_DIGITS, MINUTE_MS } from "@/lib/timer";

const PRESET_MINUTES = [1, 3, 5, 10, 15, 20, 30, 45, 60];
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0"];

// Both cards share these rows, so the number pad lines up with the second row of presets.
const CARD = "grid min-h-0 grid-rows-3 gap-3 rounded-3xl bg-zinc-900 p-4 ring-1 ring-zinc-800";

/** Pick a time: one tap on a preset, or type it on the number pad. */
export function TimerSetup() {
  const { start } = useTimer();
  const [digits, setDigits] = useState("");
  const durationMs = digitsToMs(digits);

  // Leading zeros are dropped, so "0" does nothing until another digit is typed.
  const press = (key: string) =>
    setDigits((d) => {
      const next = (d + key).replace(/^0+/, "");
      return next.length > MAX_DIGITS ? d : next;
    });

  return (
    <div className="grid h-full grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-5 p-5">
      <section aria-label="Quick start" className={clsx(CARD, "grid-cols-3")}>
        {PRESET_MINUTES.map((min) => (
          <Button key={min} size="lg" onClick={() => start(min * MINUTE_MS)}>
            <span>
              <span className="block text-[4.5rem] font-bold leading-none">{min === 60 ? 1 : min}</span>
              <span className="text-zinc-400">{min === 60 ? "hour" : "min"}</span>
            </span>
          </Button>
        ))}
      </section>

      <section aria-label="Custom time" className={CARD}>
        <div
          className={clsx(
            "flex items-center justify-center text-[min(8vw,14vh)] font-bold leading-none tabular-nums",
            !digits && "text-zinc-600"
          )}
        >
          {formatDigits(digits)}
        </div>
        <div className="row-span-2 flex min-h-0 flex-col gap-3">
          <div className="grid min-h-0 flex-1 grid-cols-3 grid-rows-4 gap-3">
            {KEYS.map((k) => (
              <Button key={k} size="lg" onClick={() => press(k)}>
                <span className="text-kiosk-2xl">{k}</span>
              </Button>
            ))}
            <Button size="lg" aria-label="Delete" onClick={() => setDigits((d) => d.slice(0, -1))}>
              <Delete size={44} />
            </Button>
          </div>
          <Button size="lg" variant="primary" disabled={durationMs === 0} onClick={() => start(durationMs)}>
            <Play size={32} /> Start
          </Button>
        </div>
      </section>
    </div>
  );
}
