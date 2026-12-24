"use client";

import { SelectField } from "@/components/ui/Field";
import { combine, formatTime, timeValue } from "@/lib/dates";

const slot = (d: Date) => ({ value: timeValue(d), label: formatTime(d) });
const SLOTS = Array.from({ length: 96 }, (_, i) => slot(new Date(2000, 0, 1, 0, i * 15)));

/** 15-minute time slots in a big native select (touch-friendly on Chromium). */
export function TimeSelect({
  label,
  value,
  onChange,
  inset,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  inset?: boolean;
}) {
  // Keep an off-grid time (e.g. 9:10 from Google) selectable as-is.
  const options = SLOTS.some((s) => s.value === value) ? SLOTS : [slot(combine("2000-01-01", value)), ...SLOTS];
  return <SelectField label={label} value={value} onChange={onChange} options={options} inset={inset} />;
}
