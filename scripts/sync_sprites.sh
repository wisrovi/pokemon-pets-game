#!/usr/bin/env bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT_DIR/assets/sprites/pokemons"
DST_HOST="$ROOT_DIR/arena-host/cmd/overlay/assets/sprites/pokemons"
DST_ANDROID="$ROOT_DIR/android-controller/app/src/main/assets/sprites/pokemons"
mkdir -p "$DST_HOST" "$DST_ANDROID"
cp -r "$SRC/"* "$DST_HOST/"
cp -r "$SRC/"* "$DST_ANDROID/"
echo "Synced $(ls -1 "$SRC" | wc -l) sprites to arena-host and android-controller."
