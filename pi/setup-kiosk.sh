#!/usr/bin/env bash
# One-time kiosk setup on the Pi, run by `deploy.sh --kiosk` (safe to re-run):
#  - boot straight into the desktop, logged in, with screen blanking off
#  - Chromium full screen on the app, restarted if it ever exits
#  - display off/on on a schedule
set -euo pipefail

OFF="23:00"
ON="06:00"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --off) OFF="$2"; shift ;;
    --on) ON="$2"; shift ;;
    *) echo "Unknown option: $1" >&2; exit 1 ;;
  esac
  shift
done
for t in "$OFF" "$ON"; do
  [[ $t =~ ^([01][0-9]|2[0-3]):[0-5][0-9]$ ]] || { echo "Times must be HH:MM (got $t)" >&2; exit 1; }
done

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
chmod +x "$APP_DIR/pi/kiosk.sh" "$APP_DIR/pi/screen.sh"

echo "==> Desktop auto-login, no screen blanking"
sudo raspi-config nonint do_boot_behaviour B4
sudo raspi-config nonint do_blanking 1

echo "==> Packages"
sudo apt-get update
if apt-cache show chromium >/dev/null 2>&1; then browser=chromium; else browser=chromium-browser; fi
sudo apt-get install -y "$browser" wlopm curl
sudo apt-get install -y wlrctl || echo "(wlrctl unavailable: the mouse pointer will stay visible)"

echo "==> US English locale (12-hour times in the kiosk browser)"
if ! grep -qi '^en_US\.utf-\?8$' <<<"$(locale -a)"; then
  sudo sed -i 's/^# *\(en_US\.UTF-8 UTF-8\)/\1/' /etc/locale.gen
  sudo locale-gen
fi

echo "==> Kiosk autostart"
# labwc runs the system autostart (/etc/xdg/labwc/autostart: taskbar,
# desktop, kanshi screen layout) and then this one, so only the kiosk goes
# here. Chromium's full-screen window covers the desktop underneath.
mkdir -p "$HOME/.config/labwc"
{
  echo "# Written by family-calendar/pi/setup-kiosk.sh"
  echo "$APP_DIR/pi/kiosk.sh &"
} >"$HOME/.config/labwc/autostart"

echo "==> Touchscreen: real touch events (no mouse emulation)"
# Raspberry Pi OS maps touchscreens with mouseEmulation="yes", which turns a
# swipe into a mouse drag -- Chromium then won't scroll lists by swiping.
# Switch every touchscreen entry (user and system config) to native touch.
python3 - "$HOME/.config/labwc/rc.xml" <<'PY'
import re, sys
from pathlib import Path

user = Path(sys.argv[1])
system = Path("/etc/xdg/labwc/rc.xml")
devices = Path("/proc/bus/input/devices").read_text()
text = user.read_text() if user.exists() else (
    '<?xml version="1.0"?>\n<openbox_config xmlns="http://openbox.org/3.4/rc">\n</openbox_config>\n'
)

def name_of(tag):
    m = re.search(r'deviceName="([^"]*)"', tag)
    return m.group(1) if m else ""

# 1. Existing user entries: emulation off.
text = re.sub(r'(<touch\b[^>]*?)mouseEmulation="yes"', r'\1mouseEmulation="no"', text)
# 2. System entries for a connected device and not overridden: copy with emulation off.
present = {name_of(t) for t in re.findall(r"<touch\b[^>]*>", text)}
if system.exists():
    for tag in re.findall(r"<touch\b[^>]*/>", system.read_text()):
        name = name_of(tag)
        base = re.sub(r"\s*\([^)]*\)$", "", name)  # "X (79)" -> "X"
        if name and name not in present and f'Name="{base}"' in devices:
            new = tag.replace('mouseEmulation="yes"', 'mouseEmulation="no"')
            text = text.replace("</openbox_config>", f"\t{new}\n</openbox_config>")
user.parent.mkdir(parents=True, exist_ok=True)
user.write_text(text)
PY

echo "==> Screen schedule: off at $OFF, on at $ON"
cron_line() { echo "${2#*:} ${2%%:*} * * * $APP_DIR/pi/screen.sh $1 # family-calendar-screen"; }
{
  crontab -l 2>/dev/null | grep -v 'family-calendar-screen' || true
  cron_line off "$OFF"
  cron_line on "$ON"
} | crontab -

echo "Kiosk set up. It takes effect after a reboot."
