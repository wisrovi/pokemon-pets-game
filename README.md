# ⚡ wPokemon Kids Arena

> **ES:** *¡Tu móvil es el mando, tu pantalla la arena!*
> **EN:** *Your phone is the controller, your screen is the arena!*

<p align="center">
  <img src="media/logo_wpokemon_kids.jpg" alt="wPokemon Kids Arena Logo" width="680" />
</p>

<p align="center">
  <a href="https://wpokemon-kids.wisrovi.dev/#install"><b>🌐 Web Oficial & Descargas (Cloudflare)</b></a> •
  <a href="https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev/download/wpokemon-kids-controller.apk"><b>📱 Descargar APK</b></a> •
  <a href="https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev/download/wpokemon-kids-arena-linux-x64"><b>🐧 Linux Binary</b></a> •
  <a href="https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev/download/wpokemon-kids-arena-win-x64.exe"><b>🪟 Windows .EXE</b></a>
</p>

**wPokemon Kids Arena** is an interactive, kid-friendly (ages 5–6+) real-time LAN battle arena. Up to `N` players (`2, 3, 4, 10...`) connect from Android phones as remote controllers while the desktop renders a transparent, always-on-top, click-through, non-focus-stealing 60 FPS Ebitengine overlay — or **any 3rd Android phone** acts as a portable **Mobile Arena** over Wi-Fi Hotspot when away from home!

---

## Architecture

```mermaid
flowchart LR
  A1["Android Player 1<br/>(Joystick + Attack + Super)"] -->|WebSocket :47851| H["Arena Host (Go / Mobile)<br/>Authoritative Engine"]
  A2["Android Player 2..N"] -->|WebSocket :47851| H
  H -->|UDP Beacon :47850| A1
  H -->|WS 60Hz Snapshot| O["Ebitengine Overlay<br/>or Mobile Arena Screen"]
```

---

## Highlights
- **Kid-Friendly UX (Ages 5–6+):** Animated arcade splash, zero-reading element emoji cards, `🎲` random name generator, contextual `⚔ ATACAR` ↔ `⛏ CURAR / EVOL. / FURIA` button, pulsing `⚡ ¡SÚPER!`, and 3-star victory celebration.
- **Minicasa, Random Evolving Boss & 4 Color Mounds:** A random unique Boss (never duplicating connected players) rests inside its `wPokemon-Kids` Minicasa. Waking it starts the fight **in-place** without teleporting players, scaling Boss HP (`550 + 320 * players`) for 4+ kids. Players dig green (heal), brown (fury), or red (evolution) mounds, while the Boss digs its exclusive **4th purple/gold mound (`boss_evo`)** to evolve mid-fight — and returns home to sleep once the battle ends!
- **3-Phone Hotspot Mode (No PC Required):** Share Wi-Fi Hotspot from a 3rd phone and tap **`📱 USAR ESTE MÓVIL COMO ARENA`** to host the live arena directly on mobile.
- **Cloudflare CDN + Marketing Portal:** Static marketing site on Cloudflare Workers/Pages (`web/`) + R2 binary distribution (`cloudflare-cdn/`).

---

## Demos & Promotional Media

<p align="center">
  <img src="media/hook_1_tap_to_battle.gif" width="49%" alt="1 Tap to Battle" />
  <img src="media/hook_2_boss_evolution.gif" width="49%" alt="Boss & Evolution" />
</p>
<p align="center">
  <img src="media/demo_4p_brawl.gif" width="38%" alt="4 Player Brawl" />
  <img src="media/demo_minicasa_mounds.gif" width="20%" alt="Minicasa & Mounds" />
  <img src="media/demo_boss_powerups.gif" width="20%" alt="Boss Powerups" />
  <img src="media/demo_android_controller.gif" width="18%" alt="Android Controller" />
</p>

| Promo Video | Español | English |
|---|---|---|
| 1. Mobile Controller (9:16) | [`promo_01_controller_es.mp4`](media/promo_01_controller_es.mp4) | [`promo_01_controller_en.mp4`](media/promo_01_controller_en.mp4) |
| 2. Minicasa Guardian (9:16) | [`promo_02_minicasa_es.mp4`](media/promo_02_minicasa_es.mp4) | [`promo_02_minicasa_en.mp4`](media/promo_02_minicasa_en.mp4) |
| 3. Boss Powerups (9:16) | [`promo_03_boss_powerups_es.mp4`](media/promo_03_boss_powerups_es.mp4) | [`promo_03_boss_powerups_en.mp4`](media/promo_03_boss_powerups_en.mp4) |
| 4. Full Showcase (16:9) | [`promo_04_showcase_es.mp4`](media/promo_04_showcase_es.mp4) | [`promo_04_showcase_en.mp4`](media/promo_04_showcase_en.mp4) |

---

## Quick Start & 1-Line Install
- **Web Installer:** Visit **[wpokemon-kids.wisrovi-rodriguez.workers.dev/#install](https://wpokemon-kids.wisrovi.dev/#install)**
- **Linux 1-line:** `curl -fsSL https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev/download/install.sh | bash`
- **Windows 1-line (PowerShell):** `irm https://wpokemon-kids-cdn.wisrovi-rodriguez.workers.dev/download/install.ps1 | iex`
- **Android APK:** [`android-controller/wpokemon-kids-controller.apk`](android-controller/wpokemon-kids-controller.apk)

### Running the Desktop Binary (`wpokemon-kids-arena`)
After running the 1-line installer, launch the Arena host directly from your terminal (or desktop shortcut):
```bash
~/.local/bin/wpokemon-kids-arena --mode boss --name "LivingRoom" --port 47851
```
| Flag | Default | Description |
| --- | --- | --- |
| `--mode` | `pvp` | Start in `boss` (Co-op Boss Raid) or `pvp` (Arena Brawl) |
| `--name` | `Kids Arena` | Custom Arena name shown in phone discovery |
| `--port` | `47851` | HTTP & WebSocket port (`47850/udp` is used for LAN discovery) |
| `--headless` | `false` | Run without opening the desktop window (for servers/CI) |

### Chromecast Google TV & Mobile Arena Mode
You can also turn any **Chromecast with Google TV** (`LEANBACK_LAUNCHER` + D-Pad remote) or spare Android phone into a standalone Arena host (`USAR COMO ARENA (TV / MÓVIL)`), powered by `ArenaHostService` (`PARTIAL_WAKE_LOCK` + `WIFI_MODE_FULL_LOW_LATENCY` + `FLAG_KEEP_SCREEN_ON`) so long Boss battles never drop:

| 1080p Chromecast TV Arena (3 Players + Mounds) | Galaxy S10 (3040×1440) Co-op Boss Raid |
| --- | --- |
| ![Chromecast TV 1080p Arena](media/android_arena_tv_1080p_qa.png) | ![Galaxy S10 Boss Raid](media/android_arena_s10_boss_qa.png) |
