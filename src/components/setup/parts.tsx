import clsx from "clsx";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmModal } from "@/components/ui/Modal";
import type { SetupData, SetupForm } from "@/lib/types";

/** What every section of the Setup form gets. */
export type SectionProps = {
  /** What the server last reported. */
  data: SetupData;
  /** The unsaved edits. */
  form: SetupForm;
  update: (patch: Partial<SetupForm>) => void;
};

/**
 * Runs an immediate action (connect, disconnect...), then reloads Setup.
 * A failure is shown as a toast.
 */
export type RunAction = (action: () => Promise<unknown>, successMessage?: string) => Promise<void>;

/** Copy of `list` with the item `id` changed. */
export function patchById<T extends { id: string }>(list: T[], id: string, patch: Partial<T>): T[] {
  return list.map((x) => (x.id === id ? { ...x, ...patch } : x));
}

export function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <section className="rounded-3xl bg-zinc-900 p-6 ring-1 ring-zinc-800">
      <h2 className="text-kiosk-xl font-bold">{title}</h2>
      {hint && <p className="mt-1 text-kiosk-base text-zinc-400">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** Red button that asks before it acts. */
export function ConfirmButton({
  label,
  title,
  message,
  confirmLabel,
  onConfirm,
}: {
  label: string;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant="danger" onClick={() => setAsking(true)}>
        {label}
      </Button>
      {asking && (
        <ConfirmModal
          title={title}
          message={message}
          confirmLabel={confirmLabel}
          onConfirm={() => {
            setAsking(false);
            onConfirm();
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}

/** Amber text: something needs attention. */
export function Notice({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={clsx("text-kiosk-lg text-amber-300 light:text-amber-800", className)}>{children}</p>;
}
