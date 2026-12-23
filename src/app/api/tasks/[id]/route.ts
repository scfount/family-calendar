import { NextResponse } from "next/server";
import { handle, jsonError, readJson } from "@/lib/http";
import { readStore } from "@/lib/store";
import { activeProvider } from "@/lib/tasks";
import type { TaskPatch } from "@/lib/tasks/provider";

type Ctx = { params: Promise<{ id: string }> };
type Body = TaskPatch & { personId: string };

function findPerson(personId: string | null) {
  return readStore().people.find((p) => p.id === personId) ?? null;
}

export async function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const body = await readJson<Body>(req);
    const person = findPerson(body.personId);
    if (!person) return jsonError("Unknown person", 400);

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
    const person = findPerson(new URL(req.url).searchParams.get("personId"));
    if (!person) return jsonError("Unknown person", 400);
    await activeProvider().remove(person, id);
    return NextResponse.json({ ok: true });
  });
}
