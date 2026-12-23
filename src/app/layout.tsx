import type { Metadata, Viewport } from "next";
import "react-simple-keyboard/build/css/index.css";
import "./globals.css";
import { BoardProvider } from "@/components/BoardProvider";
import { KeyboardProvider } from "@/components/KeyboardProvider";
import { AppShell } from "@/components/AppShell";
import { TimerProvider } from "@/components/timer/TimerProvider";
import { readStore } from "@/lib/store";

// Read the saved theme per request so the first paint is already in the right theme.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Family Calendar",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={readStore().prefs.theme}>
      <body>
        <BoardProvider>
          <KeyboardProvider>
            <TimerProvider>
              <AppShell>{children}</AppShell>
            </TimerProvider>
          </KeyboardProvider>
        </BoardProvider>
      </body>
    </html>
  );
}
