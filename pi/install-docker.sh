#!/usr/bin/env bash
# Installs Docker Engine + the compose plugin on Raspberry Pi OS (64-bit),
# from Docker's own apt repository. Called by deploy.sh; safe to re-run.
set -euo pipefail

if command -v docker >/dev/null; then
  echo "Docker is already installed."
  exit 0
fi

# shellcheck source=/dev/null
. /etc/os-release
echo "Installing Docker for Debian ${VERSION_CODENAME}..."
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/debian/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/debian ${VERSION_CODENAME} stable" |
  sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"
echo "Docker installed. $USER can use it without sudo from the next login."
