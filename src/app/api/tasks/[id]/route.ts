import { NextResponse } from "next/server";
import { handle, jsonError, readJson } from "@/lib/http";
import { activeProvider, requirePerson } from "@/lib/tasks";
import type { TaskPatch } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };
type Body = TaskPatch & { personId: string };

export async function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const body = await readJson<Body>(req);
    const person = requirePerson(body.personId);

    const patch: TaskPatch = {};
    if (body.title !== undefined) {
      if (!body.title.trim()) return jsonError("Add a title", 400);
      patch.title = body.title.trim();
    }
    if (body.notes !== undefined) patch.notes = body.notes?.trim() || null;
    if (body.due !== undefined) patch.due = body.due || null;
    if (body.completed !== undefined) patch.completed = Boolean(body.completed);

    const task = await activeProvider().update(person, id, patch);
    return NextResponse.json(task);
  });
}

export async function DELETE(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const person = requirePerson(new URL(req.url).searchParams.get("personId"));
    await activeProvider().remove(person, id);
    return NextResponse.json({ ok: true });
  });
}
