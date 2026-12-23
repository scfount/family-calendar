"use client";

import { SelectField } from "@/components/ui/Field";

const SLOTS = Array.from({ length: 96 }, (_, i) => {
  const h = Math.floor(i / 4);
  const m = (i % 4) * 15;
  const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  const label = new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return { value, label };
});

/** 15-minute time slots in a big native select (touch-friendly on Chromium). */
export function TimeSelect({
  label,
  value,
  onChange,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
}) {
  // Keep an off-grid time (e.g. 9:10 from Google) selectable as-is.
  const options = SLOTS.some((s) => s.value === value)
    ? SLOTS
    : [
        {
          value,
          label: new Date(2000, 0, 1, Number(value.slice(0, 2)), Number(value.slice(3, 5))).toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          }),
        },
        ...SLOTS,
      ];
  return <SelectField label={label} value={value} onChange={onChange} options={options} />;
}
