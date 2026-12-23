"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { addMonths, dayKey, monthGrid, parseDayKey } from "@/lib/dates";
import { FieldLabel } from "@/components/ui/Field";
import { IconButton } from "@/components/ui/Button";

/**
 * Touch date picker: a button showing the date that expands into a month
 * grid. (Chromium's native date input expects typing into segments.)
 */
export function DatePicker({
  label,
  value,
  onChange,
}: {
  label?: string;
  value: string;
  onChange: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => parseDayKey(value));
  const selected = parseDayKey(value);
  const today = dayKey(new Date());
  const days = monthGrid(month);
  const weekdays = days.slice(0, 7).map((d) => d.toLocaleDateString([], { weekday: "narrow" }));

  return (
    <div>
      {label && <FieldLabel>{label}</FieldLabel>}
      <button
        type="button"
        onClick={() => {
          setMonth(parseDayKey(value));
          setOpen((o) => !o);
        }}
        className={clsx(
          "flex h-24 w-full items-center rounded-2xl bg-zinc-800 px-5 text-left text-kiosk-xl",
          open && "ring-4 ring-blue-500"
        )}
      >
        {selected.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
      </button>
      {open && (
        <div className="mt-3 rounded-2xl bg-zinc-800 p-4">
          <div className="mb-2 flex items-center justify-between">
            <IconButton label="Previous month" onClick={() => setMonth(addMonths(month, -1))}>
              <ChevronLeft size={32} />
            </IconButton>
            <div className="text-kiosk-lg font-semibold">
              {month.toLocaleDateString([], { month: "long", year: "numeric" })}
            </div>
            <IconButton label="Next month" onClick={() => setMonth(addMonths(month, 1))}>
              <ChevronRight size={32} />
            </IconButton>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {weekdays.map((w, i) => (
              <div key={i} className="py-1 text-kiosk-sm text-zinc-400">
                {w}
              </div>
            ))}
            {days.map((d) => {
              const key = dayKey(d);
              const inMonth = d.getMonth() === month.getMonth();
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    onChange(key);
                    setOpen(false);
                  }}
                  className={clsx(
                    "h-16 rounded-xl text-kiosk-lg",
                    key === value
                      ? "bg-blue-600 font-bold text-white"
                      : key === today
                        ? "text-blue-400 ring-2 ring-blue-500/60 light:text-blue-700"
                        : inMonth
                          ? "text-zinc-100 active:bg-zinc-700"
                          : "text-zinc-600"
                  )}
                >
                  {d.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
