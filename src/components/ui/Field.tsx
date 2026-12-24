"use client";

import clsx from "clsx";
import { useEffect, useRef, type ReactNode } from "react";
import { useKeyboard } from "@/components/KeyboardProvider";
import { PALETTE } from "@/lib/types";

export function FieldLabel({ children }: { children: ReactNode }) {
  return <div className="mb-2 text-kiosk-base font-medium text-zinc-400">{children}</div>;
}

const FIELD = "w-full rounded-2xl px-5 text-kiosk-xl text-zinc-50 outline-none ring-blue-500 focus:ring-4";

/**
 * Text field wired to the on-screen keyboard. With the keyboard enabled the
 * browser's own keyboard is suppressed (inputMode="none"); a physical
 * keyboard still works either way.
 */
export function TextField({
  label,
  value,
  onChange,
  onEnter,
  multiline,
  autoFocus,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  onEnter?: () => void;
  multiline?: boolean;
  autoFocus?: boolean;
}) {
  const kb = useKeyboard();
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const openKeyboard = () => {
    if (!kb.enabled || !ref.current) return;
    kb.open({
      el: ref.current,
      getValue: () => valueRef.current,
      setValue: (v) => onChangeRef.current(v),
      onEnter,
      multiline,
    });
  };

  useEffect(() => {
    if (autoFocus) ref.current?.focus();
    const el = ref.current;
    return () => {
      if (el) kb.close(el);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const common = {
    ref,
    value,
    inputMode: kb.enabled ? ("none" as const) : undefined,
    onFocus: openKeyboard,
    onPointerDown: () => {
      // Re-open if it was hidden while this field kept focus.
      if (document.activeElement === ref.current) openKeyboard();
    },
    autoComplete: "off",
    spellCheck: false,
  };

  return (
    <label className="block">
      {label && <FieldLabel>{label}</FieldLabel>}
      {multiline ? (
        <textarea
          {...common}
          rows={3}
          className={clsx(FIELD, "bg-zinc-800 py-4")}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          {...common}
          className={clsx(FIELD, "h-24 bg-zinc-800")}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onEnter?.();
          }}
        />
      )}
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  inset,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  /** Set when it sits on a zinc-800 panel, where the usual color wouldn't show. */
  inset?: boolean;
}) {
  return (
    <label className="block">
      {label && <FieldLabel>{label}</FieldLabel>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={clsx(FIELD, "h-24 appearance-none", inset ? "bg-zinc-900" : "bg-zinc-800")}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Row of toggle buttons, one selected. `md` matches a md Button's 64px height (toolbars); `lg` is for forms. */
export function Segmented<T extends string | number>({
  value,
  onChange,
  options,
  size = "lg",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  size?: "md" | "lg";
}) {
  return (
    <div className="flex gap-1.5 rounded-2xl bg-zinc-800 p-1.5">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={clsx(
            "flex-1 rounded-xl px-5 text-kiosk-lg font-semibold",
            size === "md" ? "min-h-[52px]" : "min-h-[72px]",
            o.value === value ? "bg-highlight text-highlight-fg" : "text-zinc-300 active:bg-zinc-700"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Swatches of the app's palette. */
export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-nowrap gap-3">
      {PALETTE.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Color ${c}`}
          onClick={() => onChange(c)}
          className={clsx(
            "h-16 w-16 rounded-full ring-offset-4 ring-offset-zinc-900",
            c.toLowerCase() === value.toLowerCase() && "ring-4 ring-highlight"
          )}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  );
}
