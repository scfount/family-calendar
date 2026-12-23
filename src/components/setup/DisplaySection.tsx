import { FieldLabel, Segmented } from "@/components/ui/Field";
import type { Prefs } from "@/lib/types";
import { Section, type SectionProps } from "./parts";

export function DisplaySection({ form, update }: SectionProps) {
  const patch = (change: Partial<Prefs>) => update({ prefs: { ...form.prefs, ...change } });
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
      </div>
    </Section>
  );
}
