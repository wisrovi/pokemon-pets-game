#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

IMG="wpokemon-kids-arena-builder:go1.22"
docker build -f Dockerfile.builder -t "$IMG" .

docker run --rm -v "$(pwd):/src" -w /src "$IMG" bash -c '
  set -euo pipefail
  touch embed_overlay.bin
  go mod tidy
  go test -v . ./engine ./types
  xvfb-run -a go test -v ./cmd/overlay

  # Build Linux overlay + host
  GOOS=linux GOARCH=amd64 go build -o embed_overlay.bin ./cmd/overlay
  GOOS=linux GOARCH=amd64 go build -o wpokemon-kids-arena-linux-x64 .

  # Build Windows overlay + host
  GOOS=windows GOARCH=amd64 go build -ldflags="-H windowsgui" -o embed_overlay.bin ./cmd/overlay
  GOOS=windows GOARCH=amd64 go build -o wpokemon-kids-arena-win-x64.exe .

  rm -f embed_overlay.bin
  touch embed_overlay.bin
'
ls -lh wpokemon-kids-arena-linux-x64 wpokemon-kids-arena-win-x64.exe
