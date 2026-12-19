#!/usr/bin/env python3
"""Generate ES/EN TTS narration + arcade chiptune BGM and mux into media/promo_*.mp4."""

import asyncio
import math
import subprocess
import wave
from pathlib import Path

import edge_tts
import numpy as np

ROOT = Path("/work")
MEDIA = ROOT / "media"
TMP = ROOT / "media" / "_audio_tmp"
TMP.mkdir(parents=True, exist_ok=True)

SCRIPTS = {
    ("01_controller", "es"): (
        "es-ES-AlvaroNeural",
        "¡Tu móvil es el mando, tu pantalla la arena! "
        "Elige tu Pokémon favorito, toca un botón gigante y ¡a pelear! "
        "Hasta diez niños jugando a la vez por Wi-Fi o Hotspot, sin cables ni registros. "
        "Descárgalo gratis ahora.",
    ),
    ("01_controller", "en"): (
        "en-US-GuyNeural",
        "Your phone is the controller, your screen is the arena! "
        "Pick your favorite Pokémon, tap one giant button, and jump right into battle! "
        "Up to ten kids playing together over Wi-Fi or Hotspot. "
        "Download it free today!",
    ),
    ("02_minicasa", "es"): (
        "es-ES-AlvaroNeural",
        "¡Cuidado! No despiertes al Guardián de la Minicasa. "
        "Mientras duerme tranquilo, excava en los montículos verde, marrón y rojo para curarte o evolucionar. "
        "Si haces ruido, ¡el Guardián saldrá a por ti! Cuando acaba la batalla, vuelve a dormir.",
    ),
    ("02_minicasa", "en"): (
        "en-US-GuyNeural",
        "Careful! Don't wake up the Minicasa Guardian! "
        "While it sleeps, dig the green, brown, and red mounds to heal or evolve. "
        "Make too much noise and the Boss wakes up! When the battle ends, it goes right back to sleep.",
    ),
    ("03_boss_powerups", "es"): (
        "es-ES-AlvaroNeural",
        "¡El Guardián excava el Hongo Rojo y se vuelve gigante! "
        "Y con la Flor de Fuego desata un poder épico en toda la arena. "
        "Trabaja en equipo, esquiva sus ataques y carga tu súper poder para ganar las tres estrellas.",
    ),
    ("03_boss_powerups", "en"): (
        "en-US-GuyNeural",
        "The Guardian digs up a Giant Red Mushroom and grows huge! "
        "With the Fire Flower, it unleashes epic Boss power across the arena. "
        "Team up, dodge attacks, and charge your Super move to win three golden stars!",
    ),
    ("04_showcase", "es"): (
        "es-ES-AlvaroNeural",
        "Bienvenido a wPokemon Kids Arena. "
        "Convierte el ordenador del salón, o un tercer móvil con Hotspot, en una arena de batalla en tiempo real. "
        "Los niños usan sus móviles como mandos con botones fáciles, montículos de tesoros y un Boss interactivo. "
        "Instálalo en un clic desde nuestra web.",
    ),
    ("04_showcase", "en"): (
        "en-US-GuyNeural",
        "Welcome to wPokemon Kids Arena! "
        "Turn your living room computer, or a third phone on Hotspot, into a real-time battle arena. "
        "Kids use their phones as simple controllers with treasure mounds and an interactive Boss. "
        "Install in one click from our website!",
    ),
}

FILE_MAP = {
    "01_controller": "promo_01_controller",
    "02_minicasa": "promo_02_minicasa",
    "03_boss_powerups": "promo_03_boss_powerups",
    "04_showcase": "promo_04_showcase",
}


def make_arcade_bgm(wav_path: Path, duration_s: float = 20.0, sr: int = 44100):
    n = int(duration_s * sr)
    t = np.linspace(0, duration_s, n, endpoint=False)
    # Energetic kid-friendly C-major arpeggio + bassline
    notes = [261.63, 329.63, 392.00, 523.25, 392.00, 329.63, 349.23, 440.00]
    step_len = 0.25
    idx = (t / step_len).astype(int) % len(notes)
    freq = np.array([notes[i] for i in idx])
    phase = np.cumsum(2 * np.pi * freq / sr)
    lead = np.sign(np.sin(phase)) * 0.14  # soft square chiptune

    bass_notes = [130.81, 130.81, 174.61, 196.00]
    b_idx = (t / 0.5).astype(int) % len(bass_notes)
    b_freq = np.array([bass_notes[i] for i in b_idx])
    bass = np.sin(np.cumsum(2 * np.pi * b_freq / sr)) * 0.18

    env = 0.85 + 0.15 * np.sin(2 * np.pi * 2.0 * t)
    mix = np.clip((lead + bass) * env, -0.9, 0.9)
    pcm = (mix * 32767).astype(np.int16)
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


async def gen_tts(voice: str, text: str, out_mp3: Path):
    comm = edge_tts.Communicate(text, voice, rate="+6%")
    await comm.save(str(out_mp3))


async def main():
    bgm_wav = TMP / "arcade_bgm.wav"
    make_arcade_bgm(bgm_wav, duration_s=22.0)

    for (key, lang), (voice, text) in SCRIPTS.items():
        stem = f"{FILE_MAP[key]}_{lang}"
        mp4_in = MEDIA / f"{stem}.mp4"
        tts_mp3 = TMP / f"{stem}.mp3"
        mp4_out = TMP / f"{stem}_mux.mp4"

        print(f"Generating TTS for {stem} ({voice})...")
        await gen_tts(voice, text, tts_mp3)

        cmd = [
            "ffmpeg", "-y",
            "-i", str(mp4_in),
            "-i", str(tts_mp3),
            "-i", str(bgm_wav),
            "-filter_complex",
            "[1:a]adelay=700|700,volume=1.35[v];"
            "[2:a]volume=0.22[m];"
            "[v][m]amix=inputs=2:duration=longest:dropout_transition=2[aout]",
            "-map", "0:v:0",
            "-map", "[aout]",
            "-c:v", "libx264",
            "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-b:a", "160k",
            "-shortest",
            str(mp4_out),
        ]
        subprocess.run(cmd, check=True)
        mp4_out.replace(mp4_in)
        print(f"Muxed audio + H.264 into {mp4_in.name}")


if __name__ == "__main__":
    asyncio.run(main())
