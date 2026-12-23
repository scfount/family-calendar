import { NextResponse } from "next/server";
import { handle, jsonError, readJson } from "@/lib/http";
import { readStore } from "@/lib/store";
import { activeProvider } from "@/lib/tasks";

type Body = { personId: string; title: string; notes?: string; due?: string | null };

export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson<Body>(req);
    if (!body.title?.trim()) return jsonError("Add a title", 400);
    const person = readStore().people.find((p) => p.id === body.personId);
    if (!person) return jsonError("Unknown person", 400);
    const task = await activeProvider().create(person, {
      title: body.title.trim(),
      notes: body.notes?.trim() || null,
      due: body.due ?? null,
    });
    return NextResponse.json(task, { status: 201 });
  });
}
