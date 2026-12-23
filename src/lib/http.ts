import { NextResponse } from "next/server";
import { errorMessage, errorStatus, isAuthError, NotConnectedError } from "@/lib/google";
import { TodoistError, todoistTasks } from "@/lib/tasks/todoist";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** Runs a route body, turning Google/Todoist/API failures into JSON errors. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof NotConnectedError) return jsonError(err.message, 409);
    // Checked before isAuthError: a Todoist 401 is not a dead Google grant.
    if (err instanceof TodoistError) {
      console.error("[api]", err.message);
      const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 502;
      return jsonError(todoistTasks.describeError(err), status);
    }
    if (isAuthError(err)) {
      return jsonError("Google access expired. Reconnect Google in Setup.", 401);
    }
    const status = errorStatus(err);
    console.error("[api]", errorMessage(err));
    return jsonError(errorMessage(err), status && status >= 400 && status < 600 ? status : 500);
  }
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw Object.assign(new Error("Invalid JSON body"), { status: 400 });
  }
}
