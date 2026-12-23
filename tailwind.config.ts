import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

// Theme colors come from CSS variables so globals.css can swap them.
const themed = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
const ZINC = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((n) => [n, themed(`zinc-${n}`)])
);

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { zinc: ZINC, highlight: { DEFAULT: themed("highlight"), fg: themed("highlight-fg") } },
      // The timer's "Time's up" screen: a slow pulse, well below strobe speed.
      keyframes: { alert: { "50%": { backgroundColor: "#FDE68A" } } },
      animation: { alert: "alert 2s ease-in-out infinite" },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "Noto Sans",
          "Apple Color Emoji",
          "Segoe UI Emoji",
          "Noto Color Emoji",
          "sans-serif",
        ],
      },
      fontSize: {
        // Kiosk type scale -- a wall display read from a few feet away.
        // Always write text-kiosk-* in new code (see CLAUDE.md).
        "kiosk-sm": ["1rem", { lineHeight: "1.5rem" }], // 16px captions, metadata
        "kiosk-base": ["1.125rem", { lineHeight: "1.75rem" }], // 18px body, buttons
        "kiosk-lg": ["1.5rem", { lineHeight: "2rem" }], // 24px row emphasis, card titles
        "kiosk-xl": ["2rem", { lineHeight: "2.5rem" }], // 32px headers, input values
        "kiosk-2xl": ["2.5rem", { lineHeight: "3rem" }], // 40px modal titles, clock
        // Safety net: plain sizes never fall back to tiny web defaults.
        xs: ["1rem", { lineHeight: "1.5rem" }],
        sm: ["1rem", { lineHeight: "1.5rem" }],
        base: ["1.125rem", { lineHeight: "1.75rem" }],
      },
    },
  },
  // `light:` styles apply only in the light theme (the base classes are tuned for dark).
  plugins: [plugin(({ addVariant }) => addVariant("light", ".light &"))],
};

export default config;
