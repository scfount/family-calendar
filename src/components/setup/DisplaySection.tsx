import { FieldLabel, Segmented } from "@/components/ui/Field";
import { TimeSelect } from "@/components/ui/TimeSelect";
import type { Prefs, ScreenSchedule } from "@/lib/types";
import { Section, type SectionProps } from "./parts";

export function DisplaySection({ form, update }: SectionProps) {
  const patch = (change: Partial<Prefs>) => update({ prefs: { ...form.prefs, ...change } });
  const { screen } = form.prefs;
  const patchScreen = (change: Partial<ScreenSchedule>) => patch({ screen: { ...screen, ...change } });
  return (
    <Section title="Display">
      <div className="space-y-6">
        <div>
          <FieldLabel>Theme</FieldLabel>
          <Segmented
            value={form.prefs.theme}
            onChange={(theme) => patch({ theme })}
            options={[
              { value: "dark", label: "Dark" },
              { value: "light", label: "Light" },
            ]}
          />
        </div>
        <div>
          <FieldLabel>On-screen keyboard</FieldLabel>
          <Segmented
            value={form.prefs.onScreenKeyboard ? "on" : "off"}
            onChange={(v) => patch({ onScreenKeyboard: v === "on" })}
            options={[
              { value: "on", label: "On (touchscreen)" },
              { value: "off", label: "Off" },
            ]}
          />
        </div>
        <div>
          <FieldLabel>Screen schedule</FieldLabel>
          {/* Same color as Segmented, so the buttons and times read as one panel. */}
          <div className="rounded-2xl bg-zinc-800">
            <Segmented
              value={screen.scheduled ? "scheduled" : "always"}
              onChange={(v) => patchScreen({ scheduled: v === "scheduled" })}
              options={[
                { value: "scheduled", label: "On a schedule" },
                { value: "always", label: "Always on" },
              ]}
            />
            {screen.scheduled && (
              <div className="grid grid-cols-2 gap-4 px-5 pb-5 pt-3">
                <TimeSelect inset label="Turns on at" value={screen.on} onChange={(on) => patchScreen({ on })} />
                <TimeSelect inset label="Turns off at" value={screen.off} onChange={(off) => patchScreen({ off })} />
              </div>
            )}
          </div>
        </div>
      </div>
    </Section>
  );
}
