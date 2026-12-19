#!/usr/bin/env bash
set -euo pipefail

export DISPLAY=:1
rm -f /tmp/.X1-lock

# Start virtual X11 display (1280x720x24)
Xvfb :1 -screen 0 1280x720x24 -ac +extension GLX +render -noreset &
sleep 2

# Start XFCE desktop + picom compositor (required for transparent Ebitengine overlay)
dbus-launch xfce4-session >/tmp/xfce.log 2>&1 &
sleep 3
picom --backend xrender -b >/tmp/picom.log 2>&1 || true

# Open a mock developer editor window in background to verify non-focus-stealing overlay
mousepad /opt/wpokemon/start.sh >/dev/null 2>&1 &

# Start VNC + noVNC web interface on :6085
x11vnc -display :1 -nopw -listen 0.0.0.0 -rfbport 5900 -forever -shared >/tmp/x11vnc.log 2>&1 &
websockify --web=/usr/share/novnc 6085 localhost:5900 >/tmp/novnc.log 2>&1 &

# Launch wPokemon Kids Arena Host binary
if [ -x /opt/wpokemon/wpokemon-kids-arena-linux-x64 ]; then
  /opt/wpokemon/wpokemon-kids-arena-linux-x64 --name "Ubuntu-Kids-Arena" >/tmp/arena-host.log 2>&1 &
fi

tail -f /tmp/arena-host.log /tmp/novnc.log 2>/dev/null || sleep infinity
