import clsx from "clsx";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "ghost";
type Size = "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-blue-600 text-white active:bg-blue-700",
  secondary: "bg-zinc-800 text-zinc-100 active:bg-zinc-700",
  danger: "bg-red-600/90 text-white active:bg-red-700",
  ghost: "bg-transparent text-zinc-200 active:bg-zinc-800",
};

// Touch-first sizes: md is 64px, lg (modal actions) is 96px.
const SIZES: Record<Size, string> = {
  md: "min-h-16 px-6 text-kiosk-lg",
  lg: "min-h-24 px-8 text-kiosk-xl",
};

type Look = { variant?: Variant; size?: Size; className?: string };

/** The Button look as a class string, for links that should look like buttons. */
export function buttonClass({ variant = "secondary", size = "md", className }: Look) {
  return clsx(
    "inline-flex items-center justify-center gap-3 rounded-2xl font-semibold transition-colors disabled:opacity-40",
    VARIANTS[variant],
    SIZES[size],
    className
  );
}

export function Button({ variant, size, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & Look) {
  return <button type="button" className={buttonClass({ variant, size, className })} {...rest} />;
}

export function IconButton({
  className,
  label,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={clsx(
        "inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-zinc-200 active:bg-zinc-800",
        className
      )}
      {...rest}
    />
  );
}
