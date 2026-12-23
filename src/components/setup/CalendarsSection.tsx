import clsx from "clsx";
import { Check } from "lucide-react";
import { ColorPicker } from "@/components/ui/Field";
import type { CalendarConfig } from "@/lib/types";
import { patchById, Section, type SectionProps } from "./parts";

export function CalendarsSection({ form, update }: SectionProps) {
  const patch = (id: string, change: Partial<CalendarConfig>) =>
    update({ calendars: patchById(form.calendars, id, change) });

  return (
    <Section title="Calendars" hint="Choose which calendars to show and their colors.">
      <div className="space-y-4">
        {form.calendars.length === 0 && <p className="text-kiosk-lg text-zinc-500">No calendars found.</p>}
        {form.calendars.map((c) => (
          <div key={c.id} className="rounded-2xl bg-zinc-800/60 p-4">
            <button
              type="button"
              onClick={() => patch(c.id, { enabled: !c.enabled })}
              className="flex min-h-16 w-full items-center gap-4 text-left"
            >
              <span
                className={clsx(
                  "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[3px]",
                  c.enabled ? "border-transparent" : "border-zinc-500"
                )}
                style={c.enabled ? { backgroundColor: c.color } : undefined}
              >
                {c.enabled && <Check size={30} strokeWidth={3} className="text-white" />}
              </span>
              <span className="min-w-0 flex-1 truncate text-kiosk-lg">{c.name}</span>
              {!c.writable && <span className="text-kiosk-sm text-zinc-400">read-only</span>}
            </button>
            {c.enabled && (
              <div className="mt-3 pl-16">
                <ColorPicker value={c.color} onChange={(color) => patch(c.id, { color })} />
              </div>
            )}
          </div>
        ))}
      </div>
    </Section>
  );
}
