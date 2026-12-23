"use client";

import { Plus } from "lucide-react";
import { useBoard } from "@/components/BoardProvider";
import { BoardGate } from "@/components/ConnectPrompt";
import { AgendaList } from "@/components/calendar/AgendaList";
import { useEventDialogs } from "@/components/calendar/useEventDialogs";
import { AllTasks } from "@/components/tasks/AllTasks";
import { Button } from "@/components/ui/Button";

const HOME_DAYS = 7;

/** Home: the next few days on the left, everyone's to-dos in one list on the right. */
export default function HomePage() {
  const { state } = useBoard();
  const { openDetail, openNew, openDay, dialogs } = useEventDialogs();

  return (
    <BoardGate>
      {state && (
        <div className="grid h-full grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-5 p-5">
          <section className="flex min-h-0 flex-col rounded-3xl bg-zinc-900 ring-1 ring-zinc-800">
            <header className="flex items-center justify-between border-b border-zinc-800 py-2 pl-6 pr-2">
              <h2 className="text-kiosk-xl font-bold">Coming up</h2>
              <Button variant="ghost" onClick={() => openNew()}>
                <Plus size={30} /> Event
              </Button>
            </header>
            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto p-5">
              <AgendaList
                events={state.events}
                calendars={state.calendars}
                from={new Date()}
                days={HOME_DAYS}
                onEvent={openDetail}
                onDay={openDay}
                large
              />
            </div>
          </section>
          {state.people.length === 0 ? (
            <p className="p-6 text-kiosk-lg text-zinc-500">Add family members in Setup to see task lists.</p>
          ) : (
            <AllTasks />
          )}
          {dialogs}
        </div>
      )}
    </BoardGate>
  );
}
