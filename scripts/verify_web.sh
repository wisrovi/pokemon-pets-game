#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

echo "[1/5] Checking JavaScript syntax..."
node --check docs/app.js
node --check docs/sw.js

echo "[2/5] Validating manifest.json, sitemap.xml & local assets..."
node -e '
const fs = require("fs");
JSON.parse(fs.readFileSync("docs/manifest.json", "utf8"));
if (!fs.existsSync("docs/sitemap.xml")) throw new Error("Missing sitemap.xml");
const html = fs.readFileSync("docs/index.html", "utf8");
for (const m of html.matchAll(/(?:src|href)="(assets\/[^"]+|media\/[^"]+|offline\.html)"/g)) {
  if (!fs.existsSync("docs/" + m[1])) {
    console.error("Missing local asset:", m[1]);
    process.exit(1);
  }
}
console.log("All local assets, manifest.json & sitemap.xml valid.");
'

echo "[3/5] Checking Cloudflare R2 download endpoint (HEAD 200)..."
curl -fsSI "https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev/download/version.json" >/dev/null
echo "R2 version.json reachable (HTTP 200)."

echo "[4/5] Running headless Chrome DOM & console error audit..."
python3 -m http.server 18931 --directory docs >/tmp/verify_http.log 2>&1 &
SRV_PID=$!
trap 'kill $SRV_PID 2>/dev/null || true' EXIT
sleep 0.6

DOM_COUNT=$(google-chrome --headless --disable-gpu --no-sandbox --enable-logging=stderr --v=0 \
  --virtual-time-budget=2500 --dump-dom "http://127.0.0.1:18931/" 2>/tmp/verify_chrome.log \
  | grep -cE "scrollProgress|pokedexSort|randomTeamBtn|privacyModal|offlineBanner|wcPingBtn|heroTrailerBtn|mobileBottomBar")

if [ "$DOM_COUNT" -lt 8 ]; then
  echo "DOM check failed: expected >=8 matches, got $DOM_COUNT"
  exit 1
fi

if grep -qiE "Uncaught|SyntaxError|ReferenceError|TypeError" /tmp/verify_chrome.log; then
  echo "JS console errors detected:"
  grep -iE "Uncaught|SyntaxError|ReferenceError|TypeError" /tmp/verify_chrome.log
  exit 1
fi

echo "[5/5] Verification PASSED (DOM_COUNT=$DOM_COUNT, 0 JS errors)."
