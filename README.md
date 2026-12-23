# family-calendar

A wall-mounted touchscreen calendar + to-do board for a Raspberry Pi.
**Google is the source of truth**: events come from the Google Calendar API
and to-dos from the Google Tasks API, or from a shared **Todoist** project
(chosen in Setup), so everything you change on the wall shows up on
everyone's phones and vice versa.

Three tabs:

- **Home**: the next 7 days of events next to one to-do list for everyone, soonest due first
- **Calendar**: month / week (today and the next 6 days) / agenda, tap to add, edit or delete events
- **Tasks**: one column per family member, tap the circle to complete

It runs as a single Docker container with no database. The only state is
`./data/store.json` (the Google refresh token and your settings); events and
tasks are cached in memory and refreshed from Google (calendars every 2 min,
tasks every 45 s from Google or 20 s from Todoist, the screen every 30 s).

## 1. Google Cloud setup (one time)

In the [Google Cloud console](https://console.cloud.google.com/), in the
project that owns your OAuth client:

1. **APIs & Services → Library**: enable **Google Calendar API** and
   **Google Tasks API**.
2. **OAuth consent screen**: add the scopes `.../auth/calendar.events`,
   `.../auth/calendar.calendarlist.readonly` and `.../auth/tasks`.
3. Set **Publishing status** to **In production**. In "Testing", Google
   expires the refresh token after 7 days and the wall goes blank weekly.
   (An unverified app shows a one-time warning screen; click through it.)
4. **Credentials → your OAuth client (Web application)**: add the
   authorized redirect URI `http://localhost:3000/api/google/callback`.

## 2. Run it

```sh
cp .env.example .env    # fill in GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
docker compose up -d --build
```

Open <http://localhost:3000/setup>:

1. **Connect Google** with the household account. Google only accepts
   `localhost` (or an https domain) as a redirect, so do this in a browser
   on the machine running the container, or tunnel from your laptop:
   `ssh -L 3000:localhost:3000 pi@your-pi` and open localhost:3000 there.
2. Tick the calendars to show and pick colors.
3. Under **Tasks**, choose Google Tasks or Todoist (see below), then add
   family members. With Google Tasks each person gets a list in the
   household account: pick an existing list or let Setup create one.
4. Pick a dark or light theme under **Display**.

## Using it

- Google Tasks has no time of day, only a due date; anything that happens
  at a specific time belongs on the calendar.
- Editing or deleting a repeating event changes only that occurrence.
- Personal Google accounts can't share or assign task lists, which is why
  each person gets a list in the one household account. Family members can
  see their list on their phone by adding the household account to the
  Google Tasks app.
- The refresh button in the header pulls from Google (and Todoist) immediately.

## Tasks from Todoist (optional)

Todoist can share one project with the whole family and assign each task to
a person, which Google Tasks can't. The board then shows one column per
person with the tasks assigned to them.

1. In Todoist, create a project (e.g. "Family") and **share** it with
   everyone. Until it is shared, Todoist can't assign tasks and they all
   land in the unassigned column.
2. Copy an API token from **Settings → Integrations → Developer**. Use the
   account of whoever owns the project, or a dedicated family account that
   has joined it. Tasks added on the wall show that account as the creator.
3. In **Setup → Tasks**, choose **Todoist**, paste the token and tap
   **Connect**. It is stored only in that install's settings (never in
   `.env`), so each household uses its own.
4. Pick the project, and give each family
   member their Todoist member. Pick **Anyone (unassigned tasks)** for one
   person (e.g. an "Any" column) to show tasks nobody is assigned to.
   Save. The switch is live; switching back to Google Tasks keeps both
   setups.

Todoist tasks can have a time of day and can repeat. The board shows the
time, and a ↻ on repeating tasks. Completing a repeating task moves it to
its next date (so it has no Undo). Subtasks are not shown.

Todoist's own Google Calendar integration isn't needed. If you turn on its
"sync tasks to calendar" option, leave the resulting "Todoist" calendar
unticked under **Calendars**, or dated tasks will show up twice.

## Put it on a Raspberry Pi

Everything except flashing the SD card is done **from your computer over
SSH**; you never need a keyboard on the Pi. The app is built on the Pi
itself (a few minutes on a Pi 5) and starts automatically on every boot.

### First time

1. **Flash the SD card** with Raspberry Pi Imager: *Raspberry Pi OS (64-bit)*
   with desktop. In Imager's settings set a hostname (e.g. `familycal`), a
   username, your Wi-Fi, and **enable SSH**. Boot the Pi with the
   touchscreen attached.
2. **Let your computer log in without a password** (once):

   ```sh
   ssh-copy-id pi@familycal.local
   ```

3. **Deploy**, from this repo on your computer:

   ```sh
   pi/deploy.sh pi@familycal.local --kiosk --reboot
   ```

   This installs Docker on the Pi, copies the app plus your `.env` and
   `data/store.json` (so Google stays connected and your settings come
   along), builds and starts it, sets up the kiosk, and reboots. The Pi
   comes back up showing the Home tab full screen.

`--kiosk` sets up: desktop auto-login, no screen blanking, Chromium full
screen on <http://localhost:3000> (restarted if it ever closes), and the
display turning **off at 22:00 and on at 06:00**. Change the times with
`--off HH:MM --on HH:MM` (re-run `pi/deploy.sh --kiosk --off 21:30 --on 06:00`).

### Updates

```sh
pi/deploy.sh
```

That's it: the Pi's address is remembered (`pi/.target`). It copies the
changed code, rebuilds, cleans up old images, and reloads the kiosk browser
onto the new version. Settings you changed on the Pi are kept; add
`--with-data` to push this computer's `data/store.json` over them instead.

### Remote control over SSH

```sh
ssh pi@familycal.local 'cd family-calendar && docker compose logs --tail 50'  # app logs
ssh pi@familycal.local 'cd family-calendar && docker compose restart'          # restart app
ssh pi@familycal.local 'family-calendar/pi/screen.sh off'                      # display off/on
ssh pi@familycal.local 'pkill -x chromium'                                     # reload browser
scp pi@familycal.local:family-calendar/data/store.json backup-store.json       # back up settings
```

### Notes

- Needs **64-bit** Raspberry Pi OS (Bookworm or Trixie, with the default
  labwc desktop). `deploy.sh` checks.
- The container runs as the Pi user (`APP_UID`/`APP_GID`, written into the
  Pi's `.env` by `deploy.sh`), so `data/` stays readable without sudo.
- Kiosk mode replaces the desktop taskbar. The mouse pointer is parked in a
  corner (labwc can't hide it); verify on your screen.
- A display turned off by the schedule comes back at the "on" time or with
  `pi/screen.sh on`; tapping it doesn't wake it.
- The on-screen keyboard is built into the app because the Pi's own
  (Squeekboard) doesn't reliably appear in Chromium kiosk mode.
- On a 2 GB Pi the first build can run out of memory; add ~2 GB of swap
  first, or use a 4 GB+ Pi.
- Hold off on OS upgrades until you can test them; they're the most common
  thing to break auto-start or touch input.

## Development

```sh
npm install
npm run dev        # http://localhost:3000
npm run typecheck
npm run lint
```

`DATA_DIR` (default `./data`) controls where `store.json` lives.
