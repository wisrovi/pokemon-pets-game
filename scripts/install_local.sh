#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN_SRC="$ROOT_DIR/arena-host/wpokemon-kids-arena-linux-x64"
ICON_SRC="$ROOT_DIR/media/icon_wpokemon_kids.jpg"

BIN_DST="$HOME/.local/bin/wpokemon-kids-arena"
ICON_DST="$HOME/.local/share/icons/wpokemon-kids-arena.png"
APP_DESKTOP="$HOME/.local/share/applications/wpokemon-kids-arena.desktop"
AUTOSTART_DESKTOP="$HOME/.config/autostart/wpokemon-kids-arena.desktop"

mkdir -p "$HOME/.local/bin" "$HOME/.local/share/icons" "$HOME/.local/share/applications" "$HOME/.config/autostart"

install -m 755 "$BIN_SRC" "$BIN_DST"
python3 -c "from PIL import Image; Image.open('$ICON_SRC').resize((128,128)).save('$ICON_DST')" 2>/dev/null || cp "$ICON_SRC" "$ICON_DST"

cat > "$APP_DESKTOP" <<EOF
[Desktop Entry]
Type=Application
Name=wPokemon Kids Arena
Comment=Interactive LAN Kids Battle Arena Overlay
Exec=$BIN_DST
Icon=$ICON_DST
Terminal=false
Categories=Game;
EOF

cp "$APP_DESKTOP" "$AUTOSTART_DESKTOP"
chmod +x "$APP_DESKTOP" "$AUTOSTART_DESKTOP"

echo "Installed:"
echo "  Binary:    $BIN_DST"
echo "  Icon:      $ICON_DST"
echo "  Menu App:  $APP_DESKTOP"
echo "  Autostart: $AUTOSTART_DESKTOP"
