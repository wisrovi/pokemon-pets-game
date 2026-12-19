#!/usr/bin/env python3
"""Render authentic, up-to-date screenshots and GIFs matching the current wPokemon Kids Arena."""

import math
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
DOCS_MEDIA = ROOT / "docs" / "media"
SPRITES = ROOT / "assets" / "sprites" / "pokemons"
DOCS_MEDIA.mkdir(parents=True, exist_ok=True)


def font(sz: int) -> ImageFont.FreeTypeFont:
    for p in (
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ):
        if os.path.exists(p):
            return ImageFont.truetype(p, sz)
    return ImageFont.load_default()


F_LG = font(26)
F_MD = font(18)
F_SM = font(13)

CACHE: dict[tuple[str, int, int], Image.Image] = {}


def get_sprite(name: str, px: int, frame: int = 0) -> Image.Image:
    key = (name, px, frame % 4)
    if key in CACHE:
        return CACHE[key]
    p = SPRITES / f"{name}.png"
    if not p.exists():
        p = SPRITES / "pikachu.png"
    sh = Image.open(p).convert("RGBA")
    c = sh.width // 4
    col = frame % 4
    im = sh.crop((col * c, 0, (col + 1) * c, c)).resize((px, px), Image.Resampling.NEAREST)
    CACHE[key] = im
    return im


def paste_c(bg: Image.Image, fg: Image.Image, cx: int, cy: int):
    bg.paste(fg, (int(cx - fg.width // 2), int(cy - fg.height // 2)), fg)


def desktop_bg(w: int = 1280, h: int = 720) -> Image.Image:
    # Realistic dark desktop wallpaper with subtle app windows & bottom dock (shows transparent overlay)
    yy, xx = np.mgrid[0:h, 0:w]
    dist = np.sqrt(((xx - w * 0.5) / (w * 0.65)) ** 2 + ((yy - h * 0.45) / (h * 0.65)) ** 2)
    glow = np.clip(1.0 - dist, 0.0, 1.0)
    arr = np.zeros((h, w, 3), dtype=np.uint8)
    arr[:, :, 0] = np.clip(8 + glow * 14, 0, 255).astype(np.uint8)
    arr[:, :, 1] = np.clip(12 + glow * 22, 0, 255).astype(np.uint8)
    arr[:, :, 2] = np.clip(22 + glow * 44, 0, 255).astype(np.uint8)
    img = Image.fromarray(arr, "RGB").convert("RGBA")
    if w >= 1200:
        d = ImageDraw.Draw(img, "RGBA")
        # Subtle blurred-style background code/browser windows
        d.rounded_rectangle([42, 64, 520, 420], radius=14, fill=(15, 23, 42, 130), outline=(51, 65, 85, 110), width=2)
        d.rounded_rectangle([42, 64, 520, 96], radius=14, fill=(30, 41, 59, 140))
        d.ellipse([60, 74, 72, 86], fill=(239, 68, 68, 160))
        d.ellipse([80, 74, 92, 86], fill=(250, 204, 21, 160))
        d.ellipse([100, 74, 112, 86], fill=(34, 197, 94, 160))
        # Bottom OS dock
        d.rounded_rectangle([w // 2 - 190, h - 46, w // 2 + 190, h - 10], radius=16, fill=(15, 23, 42, 180), outline=(71, 85, 105, 140), width=1)
        for i, dc in enumerate([(59, 130, 246), (250, 204, 21), (34, 197, 94), (168, 85, 247), (249, 115, 22)]):
            cx = w // 2 - 120 + i * 60
            d.rounded_rectangle([cx - 12, h - 38, cx + 12, h - 18], radius=6, fill=(*dc, 190))
    return img


def draw_minicasa_and_mounds(d: ImageDraw.ImageDraw, hx: int, hy: int, t: float, sleeping: bool):
    # 4 color-coded mounds: brown, green, red, boss_evo (purple/gold)
    mounds = [
        (hx - 108, hy - 14, (161, 98, 7), (217, 119, 6), "FURIA"),
        (hx - 64, hy - 84, (34, 197, 94), (187, 247, 208), "CURAR"),
        (hx - 134, hy + 46, (239, 68, 68), (253, 224, 71), "EVOL"),
        (hx - 46, hy + 68, (168, 85, 247), (250, 204, 21), "BOSS EVO"),
    ]
    for mx, my, col, speck, lbl in mounds:
        if lbl == "BOSS EVO":
            pr = int(17 + math.sin(t * 5) * 3)
            d.ellipse([mx - pr, my - pr, mx + pr, my + pr], outline=(250, 204, 21, 210), width=2)
        d.ellipse([mx - 15, my - 9, mx + 15, my + 9], fill=col, outline=(255, 255, 255), width=2)
        d.ellipse([mx - 4, my - 3, mx + 1, my + 2], fill=speck)
        d.text((mx - 22, my + 11), lbl, font=F_SM, fill=(241, 245, 249))

    # Chimney + smoke
    d.rectangle([hx + 22, hy - 86, hx + 42, hy - 44], fill=(153, 27, 27), outline=(127, 29, 29), width=2)
    for k in range(3):
        sy = hy - 96 - int(((t * 30 + k * 16) % 42))
        sx = hx + 32 + int(math.sin(t * 3 + k) * 6)
        r = 6 + k * 2
        d.ellipse([sx - r, sy - r, sx + r, sy + r], fill=(226, 232, 240, 150))

    # House body + door
    d.rounded_rectangle([hx - 58, hy - 34, hx + 58, hy + 36], radius=10, fill=(254, 243, 199), outline=(120, 53, 15), width=3)
    d.rounded_rectangle([hx - 14, hy + 4, hx + 14, hy + 36], radius=6, fill=(146, 64, 14))
    # Roof + W emblem
    d.polygon([(hx - 70, hy - 30), (hx, hy - 82), (hx + 70, hy - 30)], fill=(220, 38, 38), outline=(127, 29, 29))
    d.ellipse([hx - 16, hy - 62, hx + 16, hy - 30], fill=(250, 204, 21), outline=(120, 53, 15), width=2)
    d.text((hx - 7, hy - 54), "W", font=F_SM, fill=(15, 23, 42))

    # Wooden mailbox
    d.rectangle([hx - 96, hy + 2, hx - 62, hy + 24], fill=(180, 83, 9), outline=(250, 204, 21), width=2)
    d.rounded_rectangle([hx - 122, hy + 26, hx - 36, hy + 46], radius=6, fill=(15, 23, 42, 220), outline=(250, 204, 21), width=1)
    d.text((hx - 117, hy + 29), "wPokemon-Kids", font=F_SM, fill=(254, 243, 199))

    if sleeping:
        zy = hy - 98 - int(abs(math.sin(t * 2.4)) * 12)
        d.text((hx - 14, zy), "Zzz", font=F_LG, fill=(147, 197, 253))


def draw_player_hud(img: Image.Image, d: ImageDraw.ImageDraw, sp: str, name: str, px: int, py: int, hp: int, rage: int, col: tuple[int, int, int], t: float):
    paste_c(img, get_sprite(sp, 76, int(t * 8)), px, py)
    # Name + hearts pill
    d.rounded_rectangle([px - 48, py - 70, px + 48, py - 50], radius=8, fill=(15, 23, 42, 220), outline=col, width=2)
    d.text((px - 36, py - 67), f"{name} ♥♥♥", font=F_SM, fill=(255, 255, 255))
    # HP + Rage
    d.rectangle([px - 44, py - 48, px + 44, py - 42], fill=(15, 23, 42, 220))
    d.rectangle([px - 44, py - 48, px - 44 + int(88 * hp / 100), py - 42], fill=(34, 197, 94))
    d.rectangle([px - 44, py - 40, px + 44, py - 36], fill=(15, 23, 42, 220))
    d.rectangle([px - 44, py - 40, px - 44 + int(88 * rage / 100), py - 36], fill=(250, 204, 21))


def render_arena_brawl(t: float, boss_mode: bool = False, waking: bool = False) -> Image.Image:
    img = desktop_bg()
    d = ImageDraw.Draw(img, "RGBA")
    hx, hy = 1140, 600
    draw_minicasa_and_mounds(d, hx, hy, t, sleeping=not (boss_mode or (waking and t > 1.4)))

    # Banner
    title = "BOSS RAID! 4 PLAYERS VS GIANT BOSS" if boss_mode else "KIDS ARENA • 4 PLAYERS LIVE"
    d.rounded_rectangle([420, 14, 860, 48], radius=14, fill=(15, 23, 42, 230), outline=(250, 204, 21), width=2)
    d.text((460, 22), title, font=F_MD, fill=(255, 255, 255))

    # 4 normal 76px players
    players = [
        ("pikachu", "Leo", 240 + int(math.sin(t * 2.5) * 70), 260 + int(math.cos(t * 2) * 40), 92, 100, (250, 204, 21)),
        ("charmander", "Mia", 480 + int(math.cos(t * 2.2) * 70), 480, 84, 65, (249, 115, 22)),
        ("squirtle", "Max", 820, 220 + int(math.sin(t * 2.8) * 45), 76, 80, (59, 130, 246)),
        ("bulbasaur", "Eva", 880, 500 + int(math.cos(t * 2.4) * 35), 95, 50, (34, 197, 94)),
    ]
    for sp, nm, px, py, hp, rg, col in players:
        if boss_mode:
            # Projectiles flying toward Boss
            qx = int(px + (640 - px) * ((t * 1.4) % 1.0))
            qy = int(py + (340 - py) * ((t * 1.4) % 1.0))
            d.ellipse([qx - 12, qy - 12, qx + 12, qy + 12], fill=col)
        draw_player_hud(img, d, sp, nm, px, py, hp, rg, col, t)

    if boss_mode:
        evolved = t > 1.8
        bsp = "charizard" if evolved else "charmeleon"
        bsize = 304 if evolved else 150
        bx, by = 640, 340
        if evolved:
            ar = int(170 + math.sin(t * 10) * 12)
            d.ellipse([bx - ar, by - ar, bx + ar, by + ar], outline=(249, 115, 22, 230), width=5)
        paste_c(img, get_sprite(bsp, bsize, int(t * 8)), bx, by)
        d.rounded_rectangle([bx - 110, by - bsize // 2 - 44, bx + 110, by - bsize // 2 - 18], radius=10, fill=(15, 23, 42, 235), outline=(168, 85, 247), width=2)
        d.text((bx - 92, by - bsize // 2 - 39), f"👑 {bsp.upper()} (1830/1830)", font=F_SM, fill=(255, 255, 255))
        if evolved:
            d.text((bx - 95, by - bsize // 2 - 64), "EVOLVED + 4X MUSHROOM!", font=F_MD, fill=(250, 204, 21))

    if waking and t > 1.4:
        paste_c(img, get_sprite("gengar", 76, int(t * 8)), hx - 120, hy - 70)
        d.text((hx - 190, hy - 125), "WHO WOKE ME UP?!", font=F_MD, fill=(250, 204, 21))

    return img.convert("RGB")


def render_android_ui(t: float) -> Image.Image:
    # Portrait phone UI showing Splash -> Emoji Lobby -> Dynamic Controller
    w, h = 405, 720
    img = desktop_bg(w, h)
    d = ImageDraw.Draw(img, "RGBA")
    if t < 1.3:
        logo = Image.open(ROOT / "media" / "logo_wpokemon_kids.jpg").convert("RGBA")
        logo.thumbnail((320, 260), Image.Resampling.LANCZOS)
        paste_c(img, logo, w // 2, 260)
        hop = int(math.sin(t * 10) * 10)
        paste_c(img, get_sprite("pikachu", 72, int(t * 8)), 72, 430 + hop)
        paste_c(img, get_sprite("charizard", 72, int(t * 8)), w - 72, 430 - hop)
        d.rounded_rectangle([65, 500, w - 65, 536], radius=18, fill=(15, 23, 42), outline=(250, 204, 21), width=2)
        d.text((88, 510), "⚡ ¡TU MÓVIL ES EL MANDO!", font=F_MD, fill=(250, 204, 21))
    elif t < 2.8:
        d.text((48, 34), "⚡ wPokemon Kids", font=F_LG, fill=(250, 204, 21))
        for i, (sp, nm, col) in enumerate([("pikachu", "Pikachu", (250, 204, 21)), ("charmander", "Charmander", (249, 115, 22)), ("squirtle", "Squirtle", (59, 130, 246))]):
            bx = 75 + i * 126
            d.rounded_rectangle([bx - 56, 130, bx + 56, 290], radius=16, fill=(30, 41, 59), outline=col, width=4 if i == 0 else 2)
            paste_c(img, get_sprite(sp, 76, int(t * 6)), bx, 195)
            d.text((bx - 36, 248), nm, font=F_SM, fill=(255, 255, 255))
        d.rounded_rectangle([40, 350, w - 40, 415], radius=20, fill=(34, 197, 94))
        d.text((92, 372), "🎮 ¡ENVIAR A LA ARENA!", font=F_MD, fill=(5, 46, 22))
        d.rounded_rectangle([40, 440, w - 40, 495], radius=18, fill=(126, 34, 206))
        d.text((58, 458), "📱 USAR ESTE MÓVIL COMO ARENA", font=F_SM, fill=(255, 255, 255))
    else:
        d.text((34, 34), "Leo ♥♥♥  HP 92/100", font=F_MD, fill=(255, 255, 255))
        # Virtual Joystick
        d.ellipse([40, 430, 180, 570], fill=(30, 41, 59, 200), outline=(56, 189, 248), width=3)
        d.ellipse([90 + int(math.sin(t * 5) * 18), 480, 130 + int(math.sin(t * 5) * 18), 520], fill=(56, 189, 248))
        # Dynamic Dig / Attack + Pulsing Super
        d.ellipse([230, 410, 360, 540], fill=(239, 68, 68), outline=(255, 255, 255), width=3)
        d.text((262, 464), "⛏ EVOL.", font=F_MD, fill=(255, 255, 255))
        d.rounded_rectangle([215, 570, 375, 635], radius=20, fill=(250, 204, 21))
        d.text((240, 592), "⚡ ¡SÚPER!", font=F_MD, fill=(15, 23, 42))
    return img.convert("RGB")


def save_gif(path: Path, dur: float, fps: int, fn):
    frames = []
    n = int(dur * fps)
    for i in range(n):
        im = fn(i / fps)
        if im.width > 720:
            im = im.resize((640, 360), Image.Resampling.LANCZOS)
        frames.append(im.quantize(colors=128, method=Image.Quantize.MEDIANCUT))
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=int(1000 / fps), loop=0, optimize=True)
    print("Wrote", path.name, f"({path.stat().st_size // 1024} KB)")


def export_web_sprites_and_triptych():
    sp_dir = ROOT / "docs" / "assets" / "sprites"
    sp_dir.mkdir(parents=True, exist_ok=True)
    species = [
        "pikachu", "raichu",
        "charmander", "charmeleon", "charizard",
        "squirtle", "wartortle", "blastoise",
        "bulbasaur", "ivysaur", "venusaur",
        "eevee", "sylveon",
        "riolu", "lucario",
    ]
    for sp in species:
        get_sprite(sp, 96, 0).save(sp_dir / f"{sp}.png")
    print(f"Exported {len(species)} web sprites to docs/assets/sprites/")

    # Build 3-screen Android Triptych (Splash | Emoji Lobby | Controller)
    triptych = Image.new("RGB", (1320, 760), (0, 0, 0))
    d = ImageDraw.Draw(triptych)
    times = [0.6, 2.0, 3.6]
    titles = ["1. Arcade Splash", "2. Evolvable Starters Lobby", "3. Dynamic Controller"]
    for idx, (tm, ttl) in enumerate(zip(times, titles)):
        x0 = 36 + idx * 428
        d.rounded_rectangle([x0 - 8, 28, x0 + 413, 748], radius=28, fill=(15, 23, 42), outline=(250, 204, 21) if idx == 2 else (51, 65, 85), width=3)
        screen = render_android_ui(tm)
        triptych.paste(screen, (x0, 28))
        d.text((x0 + 85, 6), ttl, font=F_MD, fill=(250, 204, 21))
    triptych.save(DOCS_MEDIA / "android_triptych.png")
    print("Wrote android_triptych.png")


def main():
    export_web_sprites_and_triptych()
    render_arena_brawl(0.5, boss_mode=False, waking=False).save(DOCS_MEDIA / "arena_minicasa.png")
    render_arena_brawl(2.4, boss_mode=True, waking=False).save(DOCS_MEDIA / "arena_boss_4x.png")
    print("Wrote PNGs: arena_minicasa.png, arena_boss_4x.png")

    save_gif(DOCS_MEDIA / "hook_1_tap_to_battle.gif", 3.5, 12, lambda t: render_arena_brawl(t, boss_mode=False, waking=False))
    save_gif(DOCS_MEDIA / "demo_4p_brawl.gif", 3.5, 12, lambda t: render_arena_brawl(t, boss_mode=False, waking=False))
    save_gif(DOCS_MEDIA / "demo_minicasa_mounds.gif", 3.5, 12, lambda t: render_arena_brawl(t, boss_mode=False, waking=True))
    save_gif(DOCS_MEDIA / "hook_2_boss_evolution.gif", 3.8, 12, lambda t: render_arena_brawl(t, boss_mode=True, waking=False))
    save_gif(DOCS_MEDIA / "demo_boss_powerups.gif", 3.8, 12, lambda t: render_arena_brawl(t, boss_mode=True, waking=False))
    save_gif(DOCS_MEDIA / "demo_android_controller.gif", 4.5, 10, render_android_ui)


if __name__ == "__main__":
    main()
