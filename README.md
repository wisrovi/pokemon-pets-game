# ⚡ wPokemon Kids Arena

> **ES:** *¡Tu móvil es el mando, tu pantalla la arena!*
> **EN:** *Your phone is the controller, your screen is the arena!*

<p align="center">
  <img src="media/logo_wpokemon_kids.jpg" alt="wPokemon Kids Arena Logo" width="680" />
</p>

**wPokemon Kids Arena** is an interactive, kid-friendly real-time LAN battle arena. Up to `N` players (`2, 3, 4, 10...`) connect from Android phones as remote controllers while the desktop renders a transparent, always-on-top, click-through, non-focus-stealing 60 FPS Ebitengine overlay.

## Architecture

```mermaid
flowchart LR
  A1["Android Player 1<br/>(Joystick + Attack + Fury)"] -->|WebSocket :47851| H["Arena Host (Go)<br/>60 FPS Authoritative Engine"]
  A2["Android Player 2..N"] -->|WebSocket :47851| H
  H -->|UDP Beacon :47850| A1
  H -->|WS 60Hz Snapshot| O["Ebitengine Overlay<br/>(Transparent / No-Focus)"]
```

## Components
- **`arena-host/`**: Standalone Go + Ebitengine host (`wpokemon-kids-arena-linux-x64`, `wpokemon-kids-arena-win-x64.exe`).
- **`android-controller/`**: Kotlin + Jetpack Compose kids remote controller (`wpokemon-kids-controller.apk`, `com.wpipe.wpokemon.kids`).
- **`docker/`**: Full visual QA lab (`ubuntu-desktop-host` with XFCE + `picom` + noVNC on `:6085`, plus 4 `budtmo/docker-android` emulators on `:6081–:6084`).
- **`scripts/qa_arena_suite.py`**: 32-test automated multi-player QA suite.

## Quick Start
1. **Desktop Host**: Run `wpokemon-kids-arena` (installed at `~/.local/bin/wpokemon-kids-arena`).
2. **Android Phones**: Install `android-controller/wpokemon-kids-controller.apk` on phones connected to the same Wi-Fi LAN, pick a Pokémon, and tap **¡ENVIAR A LA ARENA!**.
