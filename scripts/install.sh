#!/usr/bin/env bash
set -euo pipefail

CDN_BASE="https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev/download"
BIN_DIR="$HOME/.local/bin"
ICON_DIR="$HOME/.local/share/icons"
APP_DIR="$HOME/.local/share/applications"
AUTOSTART_DIR="$HOME/.config/autostart"

echo "⚡ Installing wPokemon Kids Arena..."
mkdir -p "$BIN_DIR" "$ICON_DIR" "$APP_DIR" "$AUTOSTART_DIR"

curl -fsSL "$CDN_BASE/wpokemon-kids-arena-linux-x64" -o "$BIN_DIR/wpokemon-kids-arena"
chmod +x "$BIN_DIR/wpokemon-kids-arena"

curl -fsSL "$CDN_BASE/icon_wpokemon_kids.jpg" -o "$ICON_DIR/wpokemon-kids-arena.jpg" || true

cat > "$APP_DIR/wpokemon-kids-arena.desktop" <<DESKTOP
[Desktop Entry]
Name=wPokemon Kids Arena
Comment=Interactive LAN Pokemon Arena for Kids
Exec=$BIN_DIR/wpokemon-kids-arena
Icon=$ICON_DIR/wpokemon-kids-arena.jpg
Terminal=false
Type=Application
Categories=Game;ArcadeGame;
StartupNotify=false
DESKTOP

cp "$APP_DIR/wpokemon-kids-arena.desktop" "$AUTOSTART_DIR/wpokemon-kids-arena.desktop"

echo "✅ Installed!"
echo "   Binary:    $BIN_DIR/wpokemon-kids-arena"
echo "   Autostart: $AUTOSTART_DIR/wpokemon-kids-arena.desktop"
echo "🚀 Run now with: $BIN_DIR/wpokemon-kids-arena &"
