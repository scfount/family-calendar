import { NextResponse } from "next/server";
import { handle, jsonError, readJson } from "@/lib/http";
import { updateStore } from "@/lib/store";
import { resetTasks, syncTasks } from "@/lib/tasks";
import { verifyTodoistToken } from "@/lib/tasks/todoist";

function saveToken(token: string | null) {
  updateStore((s) => {
    s.todoist.token = token;
  });
  resetTasks();
}

/** Save a Todoist API token after checking it works. It is never sent back to the browser. */
export async function PUT(req: Request) {
  return handle(async () => {
    const { token } = await readJson<{ token?: string }>(req);
    const clean = token?.trim();
    if (!clean) return jsonError("Paste the API token", 400);
    await verifyTodoistToken(clean);
    saveToken(clean);
    void syncTasks();
    return NextResponse.json({ ok: true });
  });
}

/** Forget the saved token. */
export async function DELETE() {
  return handle(async () => {
    saveToken(null);
    return NextResponse.json({ ok: true });
  });
}
