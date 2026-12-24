# Operating notes for Claude Code in this repo

Wall-mounted touchscreen kiosk (Raspberry Pi + Chromium kiosk). Google
Calendar is the source of truth for events, and Google Tasks or Todoist
(chosen in Setup) for to-dos; there is no database. Independent of the older `skylight-clone` repo -- don't import
from or depend on it.

## Architecture

- `src/lib/store.ts` -- the only persistent state (`$DATA_DIR/store.json`):
  Google refresh token, Todoist token, chosen calendars, people <-> task
  lists/members, prefs. Always write through `updateStore`
  (atomic rename).
- `src/lib/sync.ts` -- in-memory calendar cache + poller (2 min, syncToken).
- `src/lib/tasks/` -- to-dos: one `TaskProvider` per source (`google.ts`
  45 s, `todoist.ts` 20 s); `index.ts` polls the active one.
- API writes go to Google/Todoist first, then patch the cache.
- API routes run inside `handle` from `lib/http.ts`; throw
  `httpError(message, status)` to fail.
- Module state shared between route handlers and `instrumentation.ts` must
  live on `globalThis` (Next bundles them separately).
- The client gets everything from `GET /api/state` (polled every 30 s) via
  `BoardProvider`; mutations go through its helpers (optimistic updates).
  Shapes shared by server and client live in `src/lib/types.ts`.
- Home (`AllTasks`) and the Tasks tab (`TaskColumn`) both render `TaskCard`;
  sorting and "done today" are in `src/lib/taskView.ts`.
- The kitchen timer is client-only: `TimerProvider` keeps it in
  `localStorage`, `src/lib/timer.ts` has the time math, and `TimerAlert`
  covers every page when it ends.
- Setup is one component per section in `src/components/setup/`, all editing
  one `SetupForm` that is saved as a whole.
- The display's on/off times are `prefs.screen`, set in Setup. On the Pi, cron
  runs `pi/screen.sh schedule` every minute; it reads `store.json` itself, so
  it works with the app stopped. Its default times repeat `DEFAULT_PREFS`.
- All-day dates are `YYYY-MM-DD` strings; parse with `parseDayKey`, never
  `new Date("YYYY-MM-DD")` (that's UTC midnight -- the wrong day).

## Theme

- Dark and light come from CSS variables in `src/app/globals.css` (`:root`
  and `.light`), exposed in `tailwind.config.ts`. `zinc-*` flips with the
  theme, so use it for all neutrals.
- `bg-highlight text-highlight-fg` is the selected/active color; change it
  only in `globals.css`.
- Use the `light:` variant only for accents (blue, amber, red text).
- Check both themes when changing UI.

## Touch UI rules

- Use the kiosk type scale only: `text-kiosk-sm/base/lg/xl/2xl`
  (16/18/24/32/40px). Exception: the timer's numbers, which are larger so
  they can be read across the room.
- Tap targets >= 64px (`min-h-16`/`h-16`); form fields and modal action
  buttons 96px (`h-24`, `Button size="lg"`).
- Text inputs go through `TextField` (`src/components/ui/Field.tsx`) so they
  drive the built-in on-screen keyboard (`inputMode="none"`). Never a bare
  `<input>`; never rely on the system keyboard.
- No native date/time inputs (they expect typing): use `DatePicker` and
  `TimeSelect`.
- Modals go through `src/components/ui/Modal.tsx`; buttons through `Button`,
  and links that look like buttons use `buttonClass`.

## Checks

Node isn't installed on the dev host; run tools in Docker:

    docker run --rm -u $(id -u):$(id -g) -e HOME=/tmp -v "$PWD":/app -w /app \
      node:20-bookworm-slim sh -c 'npx tsc --noEmit && npx eslint .'

Rebuild the running app after changes: `docker compose up -d --build`.
