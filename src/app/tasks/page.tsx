"use client";

import { useBoard } from "@/components/BoardProvider";
import { BoardGate } from "@/components/ConnectPrompt";
import { TaskColumn } from "@/components/tasks/TaskColumn";

/** One full-height column per family member. */
export default function TasksPage() {
  const { state } = useBoard();
  return (
    <BoardGate needPeople>
      {state && (
        <div className="no-scrollbar flex h-full gap-4 overflow-x-auto p-5">
          {state.people.map((p) => (
            <div key={p.id} className="flex min-w-[340px] flex-1 flex-col">
              <TaskColumn person={p} />
            </div>
          ))}
        </div>
      )}
    </BoardGate>
  );
}
