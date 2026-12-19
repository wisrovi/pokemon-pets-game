#!/usr/bin/env python3
"""Generate modern, high-impact, attention-grabbing marketing GIFs for wPokemon Kids Arena."""

import math
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / "media"
SPRITES = ROOT / "assets" / "sprites" / "pokemons"
MEDIA.mkdir(parents=True, exist_ok=True)


def load_font(size: int) -> ImageFont.FreeTypeFont:
    for p in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ):
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


F_XL = load_font(34)
F_LG = load_font(26)
F_MD = load_font(20)
F_SM = load_font(15)

CACHE: dict[tuple[str, int, int], Image.Image] = {}


def sprite(name: str, size: int = 96, frame: int = 0) -> Image.Image:
    key = (name, size, frame % 4)
    if key in CACHE:
        return CACHE[key]
    p = SPRITES / f"{name}.png"
    if not p.exists():
        p = SPRITES / "pikachu.png"
    sheet = Image.open(p).convert("RGBA")
    c = sheet.width // 4
    col = frame % 4
    im = sheet.crop((col * c, 0, (col + 1) * c, c)).resize((size, size), Image.Resampling.NEAREST)
    CACHE[key] = im
    return im


def bg_grid(w: int, h: int, t: float) -> Image.Image:
    arr = np.zeros((h, w, 3), dtype=np.uint8)
    y = np.linspace(10, 28, h, dtype=np.uint8)[:, None]
    arr[:, :, 0] = y
    arr[:, :, 1] = np.clip(y + 12, 0, 255)
    arr[:, :, 2] = np.clip(y * 2 + 22, 0, 255)
    img = Image.fromarray(arr, "RGB").convert("RGBA")
    draw = ImageDraw.Draw(img, "RGBA")
    off = int((t * 36) % 40)
    for gx in range(-40 + off, w, 40):
        draw.line([(gx, 0), (gx, h)], fill=(56, 189, 248, 22), width=1)
    for gy in range(-40 + off, h, 40):
        draw.line([(0, gy), (w, gy)], fill=(56, 189, 248, 22), width=1)
    return img


def paste_center(bg: Image.Image, fg: Image.Image, cx: int, cy: int):
    bg.paste(fg, (int(cx - fg.width // 2), int(cy - fg.height // 2)), fg)


def glow_circle(draw: ImageDraw.ImageDraw, cx: int, cy: int, r: int, color: tuple[int, int, int]):
    for mul, alpha in ((1.9, 35), (1.4, 80), (1.0, 220)):
        rr = int(r * mul)
        draw.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=(*color, alpha))


def pill(draw: ImageDraw.ImageDraw, cx: int, cy: int, text: str, font, fill=(15, 23, 42, 230), border=(250, 204, 21), txt=(255, 255, 255)):
    b = draw.textbbox((0, 0), text, font=font)
    tw, th = b[2] - b[0], b[3] - b[1]
    draw.rounded_rectangle([cx - tw // 2 - 18, cy - th // 2 - 8, cx + tw // 2 + 18, cy + th // 2 + 8], radius=16, fill=fill, outline=border, width=3)
    draw.text((cx - tw // 2, cy - th // 2 - 2), text, font=font, fill=txt)


def save_gif(path: Path, w: int, h: int, dur: float, fps: int, fn):
    frames = []
    n = int(dur * fps)
    for i in range(n):
        t = i / fps
        im = fn(w, h, t).convert("RGB").quantize(colors=128, method=Image.Quantize.MEDIANCUT)
        frames.append(im)
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=int(1000 / fps), loop=0, optimize=True)
    print(f"Wrote modern GIF: {path.name} ({path.stat().st_size // 1024} KB)")


def frame_hook_tap_to_battle(w: int, h: int, t: float) -> Image.Image:
    shake_x = int(math.sin(t * 55) * 6) if 1.6 < t < 2.2 or 3.1 < t < 3.6 else 0
    img = bg_grid(w, h, t)
    draw = ImageDraw.Draw(img, "RGBA")
    cx = w // 2 + shake_x

    pill(draw, cx, 36, "⚡ 1 TOQUE = ¡ARENA EN VIVO!", F_LG, border=(250, 204, 21))

    # 4 fighters clashing with neon trails + hit sparks
    fighters = [
        ("pikachu", 140 + int(math.sin(t * 4.5) * 55), 145, (250, 204, 21), "Leo"),
        ("charizard", 500 - int(math.sin(t * 4.5) * 55), 145, (249, 115, 22), "Mia"),
        ("greninja", 160 + int(math.cos(t * 4.0) * 55), 275, (59, 130, 246), "Max"),
        ("lucario", 480 - int(math.cos(t * 4.0) * 55), 275, (168, 85, 247), "Eva"),
    ]
    for idx, (sp, fx, fy, col, name) in enumerate(fighters):
        # Projectile orb
        px = int(fx + (cx - fx) * ((t * 1.4 + idx * 0.25) % 1.0))
        py = int(fy + (210 - fy) * ((t * 1.4 + idx * 0.25) % 1.0))
        glow_circle(draw, px, py, 10, col)
        paste_center(img, sprite(sp, 92, int(t * 10) + idx), fx, fy)
        draw.text((fx - 16, fy - 62), f"{name} ♥♥♥", font=F_SM, fill=(255, 255, 255))

    # Center shockwave + floating damage popups
    ring_r = int(((t * 140) % 110) + 18)
    draw.ellipse([cx - ring_r, 210 - ring_r, cx + ring_r, 210 + ring_r], outline=(250, 204, 21, 200), width=4)
    pop_y = 195 - int(((t * 50) % 35))
    draw.text((cx - 42, pop_y), "-38 ¡CRIT!", font=F_MD, fill=(250, 204, 21))

    # Super charge bar at bottom
    pct = min(1.0, (t % 3.5) / 2.8)
    draw.rounded_rectangle([90, h - 46, w - 90, h - 22], radius=12, fill=(30, 41, 59), outline=(250, 204, 21), width=2)
    draw.rounded_rectangle([94, h - 42, 94 + int((w - 188) * pct), h - 26], radius=9, fill=(250, 204, 21) if pct > 0.9 else (34, 197, 94))
    label = "⚡ ¡SÚPER LISTO!" if pct > 0.9 else "🔥 CARGANDO FURIA..."
    draw.text((cx - 85, h - 44), label, font=F_SM, fill=(15, 23, 42) if pct > 0.9 else (255, 255, 255))
    return img


def frame_hook_boss_evolution(w: int, h: int, t: float) -> Image.Image:
    img = bg_grid(w, h, t)
    draw = ImageDraw.Draw(img, "RGBA")
    cx = w // 2
    pill(draw, cx, 36, "🍄 BOSS + EVOLUCIÓN + ⭐⭐⭐", F_LG, border=(249, 115, 22))

    # Left: Pikachu digs red mound and evolves to Raichu!
    evolved = t > 2.2
    sp = "raichu" if evolved else "pikachu"
    glow_circle(draw, 150, 215, 36 if evolved else 20, (250, 204, 21) if evolved else (239, 68, 68))
    paste_center(img, sprite(sp, 112 if evolved else 88, int(t * 9)), 150, 215)
    draw.ellipse([120, 265, 180, 283], fill=(239, 68, 68), outline=(255, 255, 255), width=2)
    draw.text((88, 125), "¡EVOLUCIONÓ!" if evolved else "⛏ EXCAVANDO...", font=F_SM, fill=(250, 204, 21))

    # Right: Giant Charizard Boss with fire aura
    b_size = 152 if t > 1.6 else 96
    glow_circle(draw, 465, 195, 58 if t > 1.6 else 26, (249, 115, 22))
    paste_center(img, sprite("charizard", b_size, int(t * 9)), 465, 195)
    draw.text((405, 92), "👹 MEGA BOSS", font=F_SM, fill=(254, 202, 202))

    # Confetti / stars at top on victory burst
    if t > 3.0:
        pill(draw, cx, h - 42, "⭐⭐⭐ ¡VICTORIA EN EQUIPO!", F_MD, fill=(22, 163, 74, 240), border=(250, 204, 21))
    else:
        pill(draw, cx, h - 42, "🏠 NO DESPIERTES AL GUARDIÁN", F_MD, fill=(15, 23, 42, 230), border=(56, 189, 248))
    return img


def main():
    save_gif(MEDIA / "hook_1_tap_to_battle.gif", 640, 360, 4.0, 15, frame_hook_tap_to_battle)
    save_gif(MEDIA / "hook_2_boss_evolution.gif", 640, 360, 4.5, 15, frame_hook_boss_evolution)
    # Refresh demo_4p_brawl.gif with the high-impact modern battle loop
    save_gif(MEDIA / "demo_4p_brawl.gif", 640, 360, 4.0, 15, frame_hook_tap_to_battle)


if __name__ == "__main__":
    main()
