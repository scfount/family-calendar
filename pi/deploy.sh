#!/usr/bin/env bash
# Deploy family-calendar to a Raspberry Pi over SSH. Run this on your
# computer, not on the Pi.
#
#   First time:  pi/deploy.sh pi@familycal.local --kiosk --reboot
#   Updates:     pi/deploy.sh
#
# The Pi's address is remembered in pi/.target after the first run.
set -euo pipefail

usage() {
  cat <<'USAGE'
Usage: pi/deploy.sh [user@host] [options]

  user@host      The Pi to deploy to (remembered after the first run)
  --kiosk        Also set up the kiosk: auto-login, Chromium full screen,
                 screen schedule (run once, or again to change the schedule)
  --off HH:MM    Screen-off time for --kiosk (default 22:00)
  --on HH:MM     Screen-on time for --kiosk (default 06:00)
  --with-data    Overwrite the Pi's data/store.json with this computer's copy
  --reboot       Reboot the Pi when done
USAGE
}

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET_FILE="$REPO/pi/.target"
REMOTE_DIR="family-calendar" # relative to the Pi user's home directory

target=""
kiosk=0
with_data=0
reboot=0
kiosk_args=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --kiosk) kiosk=1 ;;
    --with-data) with_data=1 ;;
    --reboot) reboot=1 ;;
    --off | --on)
      [[ $# -ge 2 ]] || { usage; exit 1; }
      kiosk_args+=("$1" "$2")
      shift
      ;;
    -h | --help) usage; exit 0 ;;
    -*) echo "Unknown option: $1" >&2; usage; exit 1 ;;
    *) target="$1" ;;
  esac
  shift
done

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33mWarning:\033[0m %s\n' "$*" >&2; }
die() { printf '\033[1;31mError:\033[0m %s\n' "$*" >&2; exit 1; }

if [[ -z $target && -f $TARGET_FILE ]]; then target="$(<"$TARGET_FILE")"; fi
[[ -n $target ]] || { usage; exit 1; }

SSH_OPTS=(-o ConnectTimeout=10)
# Commands are deliberately expanded here, on this computer, before sending.
# shellcheck disable=SC2029
r() { ssh "${SSH_OPTS[@]}" "$target" "$@"; }       # run a command on the Pi
rt() { ssh -t "${SSH_OPTS[@]}" "$target" "$@"; }   # same, with a terminal (sudo prompts)

[[ -f $REPO/.env ]] || die "$REPO/.env is missing. Copy .env.example and fill in the Google keys."
command -v rsync >/dev/null || die "rsync is not installed on this computer."

step "Connecting to $target"
ssh -o BatchMode=yes "${SSH_OPTS[@]}" "$target" true 2>/dev/null ||
  die "Can't log in to $target without a password. Run this once, then try again:
    ssh-copy-id $target"
echo "$target" >"$TARGET_FILE"
arch="$(r uname -m)"
[[ $arch == aarch64 ]] || die "The Pi needs 64-bit Raspberry Pi OS (found $arch)."
r 'command -v rsync >/dev/null' || rt 'sudo apt-get update && sudo apt-get install -y rsync'

step "Docker"
if r 'command -v docker >/dev/null'; then
  echo "Already installed."
else
  scp -q "${SSH_OPTS[@]}" "$REPO/pi/install-docker.sh" "$target:/tmp/fc-install-docker.sh"
  rt 'bash /tmp/fc-install-docker.sh && rm -f /tmp/fc-install-docker.sh'
fi
# Right after installing, the docker group may not apply yet; fall back to sudo.
DOCKER="docker"
r 'docker info >/dev/null 2>&1' || DOCKER="sudo docker"

step "Copying the app"
# Only what the Pi needs to build and run. Anything else in the app folder
# there is deleted, except data/ (its settings and logins).
needed=(
  /src /public /.env
  /package.json /package-lock.json /.npmrc
  /next.config.ts /next-env.d.ts /tsconfig.json
  /tailwind.config.ts /postcss.config.mjs /eslint.config.mjs
  /Dockerfile /.dockerignore /docker-compose.yml
  /pi /pi/kiosk.sh /pi/screen.sh /pi/setup-kiosk.sh
)
rsync -az --delete --delete-excluded --filter 'protect /data/' \
  "${needed[@]/#/--include=}" --exclude '/pi/*' --exclude '/*' \
  "$REPO/" "$target:$REMOTE_DIR/"
# The container runs as the Pi user so the files it writes stay theirs.
r "cd $REMOTE_DIR && sed -i '/^APP_UID=/d;/^APP_GID=/d' .env &&
   printf 'APP_UID=%s\nAPP_GID=%s\n' \"\$(id -u)\" \"\$(id -g)\" >> .env &&
   mkdir -p data"
echo "Done."

step "Settings and Google connection (data/store.json)"
if [[ $with_data -eq 1 ]] || ! r "test -f $REMOTE_DIR/data/store.json"; then
  if [[ -r $REPO/data/store.json ]]; then
    scp -q "${SSH_OPTS[@]}" "$REPO/data/store.json" "$target:$REMOTE_DIR/data/store.json"
    r "chmod 600 $REMOTE_DIR/data/store.json"
    echo "Copied from this computer."
  else
    warn "No readable data/store.json here. Connect Google in Setup on the Pi's screen."
  fi
else
  echo "Keeping the Pi's existing settings (use --with-data to overwrite)."
fi

step "Building and starting (the first build takes a few minutes)"
r "cd $REMOTE_DIR && $DOCKER compose up -d --build --remove-orphans && $DOCKER image prune -f >/dev/null"

printf 'Waiting for the app'
state=""
for _ in $(seq 1 60); do
  if state="$(r 'curl -sf http://localhost:3000/api/state' 2>/dev/null)"; then break; fi
  printf '.'
  sleep 2
done
echo
if [[ -z $state ]]; then
  die "The app didn't answer. Check the logs: ssh $target 'cd $REMOTE_DIR && docker compose logs --tail 50'"
elif [[ $state == *'"connected":true'* ]]; then
  echo "Running, and connected to Google."
else
  warn "Running, but not connected to Google yet. Open Setup on the Pi's screen."
fi

if [[ $kiosk -eq 1 ]]; then
  step "Kiosk setup"
  rt "bash $REMOTE_DIR/pi/setup-kiosk.sh ${kiosk_args[*]:-}"
elif r 'pgrep -f "family-calendar/pi/[k]iosk.sh" >/dev/null'; then
  step "Reloading the kiosk browser"
  # The kiosk loop relaunches Chromium right away, now on the new version.
  r 'pkill -x chromium || pkill -f "chromium.*--kiosk" || true'
  echo "Done."
fi

if [[ $reboot -eq 1 ]]; then
  step "Rebooting the Pi"
  rt 'sudo reboot' || true
fi

printf '\n\033[1;32mDeployed to %s.\033[0m Next update: pi/deploy.sh\n' "$target"
