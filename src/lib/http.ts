import { NextResponse } from "next/server";
import { errorMessage, errorStatus, httpError } from "@/lib/errors";
import { GOOGLE_EXPIRED, isAuthError } from "@/lib/google";
import { TodoistError, todoistTasks } from "@/lib/tasks/todoist";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** Runs a route body, turning Google/Todoist/API failures into JSON errors. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    console.error("[api]", errorMessage(err));
    const code = errorStatus(err);
    const status = code && code >= 400 && code < 600 ? code : 500;
    // Checked before isAuthError: a Todoist 401 is not a dead Google grant.
    if (err instanceof TodoistError) return jsonError(todoistTasks.describeError(err), status);
    if (isAuthError(err)) return jsonError(GOOGLE_EXPIRED, 401);
    return jsonError(errorMessage(err), status);
  }
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw httpError("Invalid JSON body", 400);
  }
}
