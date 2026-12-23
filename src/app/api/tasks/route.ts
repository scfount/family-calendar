import { NextResponse } from "next/server";
import { handle, jsonError, readJson } from "@/lib/http";
import { activeProvider, requirePerson } from "@/lib/tasks";

type Body = { personId: string; title: string; due?: string | null };

export async function POST(req: Request) {
  return handle(async () => {
    const body = await readJson<Body>(req);
    if (!body.title?.trim()) return jsonError("Add a title", 400);
    const task = await activeProvider().create(requirePerson(body.personId), {
      title: body.title.trim(),
      due: body.due || null,
    });
    return NextResponse.json(task, { status: 201 });
  });
}
