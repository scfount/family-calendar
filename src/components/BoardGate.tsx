"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useBoard } from "@/components/BoardProvider";
import { buttonClass } from "@/components/ui/Button";

/** Shown instead of a page's content until there is something to display. */
export function BoardGate({ children, needPeople }: { children: ReactNode; needPeople?: boolean }) {
  const { state } = useBoard();
  if (!state) {
    return <div className="flex h-full items-center justify-center text-kiosk-xl text-zinc-500">Loading…</div>;
  }
  let message: string | null = null;
  if (!state.connected) message = "Connect the household Google account to get started.";
  else if (state.calendars.length === 0 && state.people.length === 0)
    message = "Choose which calendars to show and add family members.";
  else if (needPeople && state.people.length === 0) message = "Add family members to give each a task list.";
  if (!message) return <>{children}</>;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-8 p-10 text-center">
      <p className="max-w-2xl text-kiosk-xl text-zinc-300">{message}</p>
      <Link href="/setup" className={buttonClass({ variant: "primary", size: "lg" })}>
        Open Setup
      </Link>
    </div>
  );
}
