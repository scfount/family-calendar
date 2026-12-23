import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { handle, jsonError, readJson } from "@/lib/http";
import { updateStore } from "@/lib/store";
import { resetTasks, syncTasks } from "@/lib/tasks";
import { verifyTodoistToken } from "@/lib/tasks/todoist";

/** Save a Todoist API token after checking it works. It is never sent back to the browser. */
export async function PUT(req: Request) {
  return handle(async () => {
    if (!(await isAdmin())) return jsonError("Enter the admin PIN first", 403);
    const { token } = await readJson<{ token?: string }>(req);
    const clean = token?.trim();
    if (!clean) return jsonError("Paste the API token", 400);
    const user = await verifyTodoistToken(clean);
    updateStore((s) => {
      s.todoist.token = clean;
    });
    resetTasks();
    void syncTasks();
    return NextResponse.json({ ok: true, user });
  });
}

/** Forget the saved token. */
export async function DELETE() {
  if (!(await isAdmin())) return jsonError("Enter the admin PIN first", 403);
  updateStore((s) => {
    s.todoist.token = null;
  });
  resetTasks();
  return NextResponse.json({ ok: true });
}
