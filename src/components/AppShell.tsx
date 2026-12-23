"use client";

import clsx from "clsx";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, CheckSquare, Home, Pause, RefreshCw, Settings, Timer } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useBoard } from "@/components/BoardProvider";
import { TimerAlert } from "@/components/timer/TimerAlert";
import { useTimer } from "@/components/timer/TimerProvider";
import { formatTime } from "@/lib/dates";
import { formatSeconds, isPaused } from "@/lib/timer";

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/timer", label: "Timer", icon: Timer },
];

/** The Timer tab shows the time left while a timer is on. */
function useTabs() {
  const { timer, secondsLeft } = useTimer();
  if (!timer) return TABS;
  const live = { label: formatSeconds(Math.max(0, secondsLeft)), icon: isPaused(timer) ? Pause : Timer };
  return TABS.map((t) => (t.href === "/timer" ? { ...t, ...live } : t));
}

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  return (
    <div className="text-right leading-tight">
      <div className="text-kiosk-2xl font-bold tabular-nums">{formatTime(now)}</div>
      <div className="text-kiosk-base text-zinc-400">
        {now.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const tabs = useTabs();
  const { state, refresh, refreshing, loadError } = useBoard();
  const onSetup = pathname.startsWith("/setup");
  const theme = state?.prefs.theme;

  // Follow the theme when it changes in Setup (the server sets it on first load).
  useEffect(() => {
    if (theme) document.documentElement.className = theme;
  }, [theme]);

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header className="flex items-center gap-4 border-b border-zinc-800 bg-zinc-900 px-5 py-3">
        <nav className="flex gap-2">
          {tabs.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={clsx(
                  "flex min-h-[72px] items-center gap-3 rounded-2xl px-7 text-kiosk-lg font-semibold tabular-nums",
                  active ? "bg-highlight text-highlight-fg" : "text-zinc-300 active:bg-zinc-800"
                )}
              >
                <Icon size={30} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="flex-1" />
        <button
          type="button"
          aria-label="Refresh from Google"
          onClick={() => void refresh(true)}
          className="flex h-[72px] w-[72px] items-center justify-center rounded-2xl text-zinc-400 active:bg-zinc-800"
        >
          <RefreshCw size={30} className={clsx(refreshing && "animate-spin")} />
        </button>
        <Link
          href="/setup"
          aria-label="Setup"
          className={clsx(
            "flex h-[72px] w-[72px] items-center justify-center rounded-2xl active:bg-zinc-800",
            onSetup ? "bg-highlight text-highlight-fg" : "text-zinc-400"
          )}
        >
          <Settings size={30} />
        </Link>
        <Clock />
      </header>

      {!onSetup && (state?.authError || state?.tasksError) && (
        <Link href="/setup" className="bg-amber-600 px-6 py-4 text-kiosk-lg font-semibold text-black">
          {state.authError ?? state.tasksError} Tap here.
        </Link>
      )}
      {!onSetup && loadError && !state && (
        <div className="bg-red-700 px-6 py-4 text-kiosk-lg text-white">Can&apos;t reach the server: {loadError}</div>
      )}

      <main className="min-h-0 flex-1">{children}</main>
      <TimerAlert />
    </div>
  );
}
