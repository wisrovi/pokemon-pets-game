#!/usr/bin/env python3
"""Generate wPokemon Kids Arena marketing GIFs and ES/EN promotional videos."""

import math
import os
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / "media"
SPRITES = ROOT / "assets" / "sprites" / "pokemons"
MEDIA.mkdir(parents=True, exist_ok=True)


def load_font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


FONT_XL = load_font(46)
FONT_LG = load_font(34)
FONT_MD = load_font(24)
FONT_SM = load_font(18, bold=False)

SPRITE_CACHE: dict[tuple[str, int, int], Image.Image] = {}


def get_sprite(specie: str, size: int = 96, frame: int = 0) -> Image.Image:
    key = (specie, size, frame % 4)
    if key in SPRITE_CACHE:
        return SPRITE_CACHE[key]
    p = SPRITES / f"{specie}.png"
    if not p.exists():
        p = SPRITES / "pikachu.png"
    sheet = Image.open(p).convert("RGBA")
    cell = sheet.width // 4
    col = frame % 4
    crop = sheet.crop((col * cell, 0, (col + 1) * cell, cell))
    crop = crop.resize((size, size), Image.Resampling.NEAREST)
    SPRITE_CACHE[key] = crop
    return crop


def load_brand() -> tuple[Image.Image, Image.Image]:
    icon = Image.open(MEDIA / "icon_wpokemon_kids.jpg").convert("RGBA")
    logo = Image.open(MEDIA / "logo_wpokemon_kids.jpg").convert("RGBA")
    return icon, logo


ICON_IMG, LOGO_IMG = load_brand()


def paste_rgba(bg: Image.Image, fg: Image.Image, cx: int, cy: int) -> None:
    x = int(cx - fg.width // 2)
    y = int(cy - fg.height // 2)
    bg.paste(fg, (x, y), fg)


def draw_pill(draw: ImageDraw.ImageDraw, cx: int, cy: int, text: str, font, fill=(15, 23, 42, 220), outline=(250, 204, 21), text_fill=(255, 255, 255), pad_x=22, pad_y=10):
    bbox = draw.textbbox((0, 0), text, font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    x0, y0 = cx - tw // 2 - pad_x, cy - th // 2 - pad_y
    x1, y1 = cx + tw // 2 + pad_x, cy + th // 2 + pad_y
    draw.rounded_rectangle([x0, y0, x1, y1], radius=18, fill=fill, outline=outline, width=3)
    draw.text((cx - tw // 2, cy - th // 2 - 2), text, font=font, fill=text_fill)


def draw_minicasa(draw: ImageDraw.ImageDraw, hx: int, hy: int, t: float, sleeping: bool = True):
    # House body
    draw.rounded_rectangle([hx - 48, hy - 26, hx + 48, hy + 28], radius=8, fill=(254, 243, 199), outline=(120, 53, 15), width=3)
    # Chimney + smoke
    draw.rectangle([hx + 18, hy - 66, hx + 34, hy - 36], fill=(153, 27, 27))
    for k in range(3):
        sy = hy - 74 - int(((t * 25 + k * 14) % 36))
        sx = hx + 26 + int(math.sin(t * 3 + k) * 5)
        r = 5 + k * 2
        draw.ellipse([sx - r, sy - r, sx + r, sy + r], fill=(226, 232, 240, 150))
    # Roof
    draw.polygon([(hx - 58, hy - 24), (hx, hy - 64), (hx + 58, hy - 24)], fill=(220, 38, 38), outline=(127, 29, 29))
    # W emblem on roof
    draw.ellipse([hx - 14, hy - 50, hx + 14, hy - 22], fill=(250, 204, 21), outline=(120, 53, 15), width=2)
    draw.text((hx - 8, hy - 46), "W", font=FONT_SM, fill=(15, 23, 42))
    # Wooden mailbox
    draw.rectangle([hx - 84, hy + 2, hx - 54, hy + 22], fill=(180, 83, 9), outline=(250, 204, 21), width=2)
    draw.text((hx - 102, hy + 24), "wPokemon-Kids", font=FONT_SM, fill=(254, 243, 199))
    if sleeping:
        zy = hy - 80 - int(abs(math.sin(t * 2.5)) * 12)
        draw.text((hx - 10, zy), "Zzz", font=FONT_MD, fill=(147, 197, 253))


def draw_mounds(draw: ImageDraw.ImageDraw, mx: int, my: int):
    mounds = [
        (mx - 65, my, (34, 197, 94), "CURAR"),
        (mx, my - 38, (180, 83, 9), "EVOL"),
        (mx + 58, my + 12, (239, 68, 68), "FURIA"),
    ]
    for x, y, col, _ in mounds:
        draw.ellipse([x - 16, y - 9, x + 16, y + 9], fill=col, outline=(255, 255, 255), width=2)


def base_canvas(w: int, h: int) -> Image.Image:
    arr = np.zeros((h, w, 3), dtype=np.uint8)
    y_grad = np.linspace(12, 26, h, dtype=np.uint8)[:, None]
    arr[:, :, 0] = y_grad
    arr[:, :, 1] = np.clip(y_grad + 10, 0, 255)
    arr[:, :, 2] = np.clip(y_grad * 2 + 12, 0, 255)
    img = Image.fromarray(arr, mode="RGB").convert("RGBA")
    return img


def render_controller_frame(w: int, h: int, t: float, lang: str) -> Image.Image:
    img = base_canvas(w, h)
    draw = ImageDraw.Draw(img, "RGBA")
    cx, cy = w // 2, h // 2
    # Phone frame in top/left, Arena in bottom/right
    if w < h:
        # 9:16 portrait
        draw_pill(draw, cx, 78, "wPokemon Kids Arena", FONT_LG)
        # Phone mockup
        draw.rounded_rectangle([60, 140, w - 60, 560], radius=34, fill=(15, 23, 42, 240), outline=(56, 189, 248), width=4)
        p_label = "¡ENVIAR A LA ARENA!" if lang == "es" else "SEND TO ARENA!"
        # Hero cards inside phone
        for i, (sp, col) in enumerate([("pikachu", (250, 204, 21)), ("charizard", (249, 115, 22)), ("greninja", (59, 130, 246))]):
            bx = 160 + i * 200
            draw.rounded_rectangle([bx - 75, 200, bx + 75, 390], radius=20, fill=(30, 41, 59), outline=col, width=4 if i == 0 else 2)
            paste_rgba(img, get_sprite(sp, 108, int(t * 6) + i), bx, 280)
        draw_pill(draw, cx, 480, p_label, FONT_MD, fill=(34, 197, 94, 255), outline=(255, 255, 255), text_fill=(5, 46, 22))

        # Arena below
        draw.rounded_rectangle([40, 600, w - 40, h - 140], radius=24, fill=(10, 18, 36, 230), outline=(250, 204, 21), width=3)
        fighters = [
            ("pikachu", 180 + int(math.sin(t * 3) * 60), 820, (250, 204, 21)),
            ("charizard", 520 + int(math.cos(t * 2.5) * 60), 770, (249, 115, 22)),
            ("greninja", 360 + int(math.sin(t * 2.8 + 1) * 70), 960, (59, 130, 246)),
        ]
        for idx, (sp, fx, fy, col) in enumerate(fighters):
            px = fx + int((t * 260 + idx * 90) % 240) - 120
            draw.ellipse([px - 12, fy - 12, px + 12, fy + 12], fill=col)
            paste_rgba(img, get_sprite(sp, 112, int(t * 8) + idx), fx, fy)
        cta = "1 Toque = Mando Wi-Fi / Hotspot" if lang == "es" else "1 Tap = Wi-Fi / Hotspot Controller"
        draw_pill(draw, cx, h - 75, cta, FONT_MD)
    else:
        # 16:9 showcase
        draw_pill(draw, cx, 58, "wPokemon Kids Arena — LAN / Hotspot", FONT_LG)
        draw_minicasa(draw, w - 140, h - 110, t, sleeping=True)
        draw_mounds(draw, w - 260, h - 110)
        for idx, (sp, bx, by, col) in enumerate([
            ("pikachu", 260, 320, (250, 204, 21)),
            ("charizard", 640, 270, (249, 115, 22)),
            ("greninja", 480, 480, (59, 130, 246)),
            ("lucario", 840, 420, (168, 85, 247)),
        ]):
            fx = bx + int(math.sin(t * 2.4 + idx) * 65)
            fy = by + int(math.cos(t * 2.0 + idx) * 40)
            draw.ellipse([fx + 60, fy - 10, fx + 84, fy + 14], fill=col)
            paste_rgba(img, get_sprite(sp, 116, int(t * 8) + idx), fx, fy)
        cta = "¡Tu móvil es el mando, tu pantalla la arena!" if lang == "es" else "Your phone is the controller, your screen is the arena!"
        draw_pill(draw, cx, h - 55, cta, FONT_MD)
    return img.convert("RGB")


def render_minicasa_frame(w: int, h: int, t: float, lang: str) -> Image.Image:
    img = base_canvas(w, h)
    draw = ImageDraw.Draw(img, "RGBA")
    cx = w // 2
    title = "¡NO DESPIERTES AL GUARDIÁN!" if lang == "es" else "DON'T WAKE THE GUARDIAN!"
    draw_pill(draw, cx, 84, title, FONT_LG)

    hx, hy = w - 170, h - 250
    awake = t > 4.0
    draw_minicasa(draw, hx, hy, t, sleeping=not awake)
    draw_mounds(draw, hx - 160, hy + 20)

    # Player digging + waking boss
    px = int(200 + min(1.0, t / 3.8) * (hx - 370))
    py = hy + 20
    paste_rgba(img, get_sprite("pikachu", 104, int(t * 8)), px, py)

    if awake:
        bx = hx - 90 - int((t - 4.0) * 70)
        paste_rgba(img, get_sprite("charizard", 132, int(t * 8)), max(190, bx), hy - 80)
        msg = "🏠 ¡RUIDO EN LA MINICASA!" if lang == "es" else "🏠 NOISE AT MINICASA!"
        draw_pill(draw, cx, 210, msg, FONT_MD, fill=(220, 38, 38, 230))
    else:
        paste_rgba(img, get_sprite("eevee", 64, int(t * 6)), hx - 110, hy + 60)
        msg = "⛏ Montículos: Verde / Marrón / Rojo" if lang == "es" else "⛏ Mounds: Green / Brown / Red"
        draw_pill(draw, cx, 210, msg, FONT_MD)

    cta = "Al acabar la pelea, vuelve a dormir" if lang == "es" else "After battle ends, Boss goes back to sleep"
    draw_pill(draw, cx, h - 80, cta, FONT_MD)
    return img.convert("RGB")


def render_boss_powerups_frame(w: int, h: int, t: float, lang: str) -> Image.Image:
    img = base_canvas(w, h)
    draw = ImageDraw.Draw(img, "RGBA")
    cx = w // 2
    title = "🍄 HONGO GIGANTE & 🔥 FLOR" if lang == "es" else "🍄 GIANT MUSHROOM & 🔥 FLOWER"
    draw_pill(draw, cx, 84, title, FONT_LG)

    scale = 120 if t < 3.0 else 210
    paste_rgba(img, get_sprite("charizard", scale, int(t * 8)), cx, h // 2 - 40)
    if t >= 3.0:
        # Fire aura ring
        r = 125 + int(math.sin(t * 10) * 14)
        draw.ellipse([cx - r, h // 2 - 40 - r, cx + r, h // 2 - 40 + r], outline=(249, 115, 22), width=6)
        badge = "🔥 ¡PODER DE BOSS ACTIVADO!" if lang == "es" else "🔥 BOSS POWER ACTIVATED!"
        draw_pill(draw, cx, h // 2 + 160, badge, FONT_MD, fill=(234, 88, 12, 235))
    else:
        badge = "⛏ Excavando Hongo Rojo..." if lang == "es" else "⛏ Digging Red Mushroom..."
        draw_pill(draw, cx, h // 2 + 160, badge, FONT_MD)

    paste_rgba(img, get_sprite("pikachu", 96, int(t * 8)), 160, h // 2 + 280)
    paste_rgba(img, get_sprite("lucario", 96, int(t * 8)), w - 160, h // 2 + 280)
    draw_pill(draw, cx, h - 75, "wPokemon Kids Arena", FONT_MD)
    return img.convert("RGB")


def render_intro_outro(w: int, h: int, text: str) -> Image.Image:
    img = base_canvas(w, h)
    logo = LOGO_IMG.copy()
    logo.thumbnail((int(w * 0.84), int(h * 0.45)), Image.Resampling.LANCZOS)
    paste_rgba(img, logo, w // 2, int(h * 0.38))
    draw = ImageDraw.Draw(img, "RGBA")
    draw_pill(draw, w // 2, int(h * 0.74), text, FONT_MD)
    return img.convert("RGB")


def write_mp4(path: Path, w: int, h: int, duration_s: float, fps: int, frame_fn):
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(path), fourcc, fps, (w, h))
    total = int(duration_s * fps)
    for i in range(total):
        t = i / fps
        pil_rgb = frame_fn(w, h, t)
        bgr = cv2.cvtColor(np.array(pil_rgb), cv2.COLOR_RGB2BGR)
        writer.write(bgr)
    writer.release()
    print(f"Wrote video: {path.name} ({path.stat().st_size // 1024} KB)")


def write_gif(path: Path, w: int, h: int, duration_s: float, fps: int, frame_fn):
    frames = []
    total = int(duration_s * fps)
    for i in range(total):
        t = i / fps
        frames.append(frame_fn(w, h, t).quantize(colors=128))
    frames[0].save(
        path,
        save_all=True,
        append_images=frames[1:],
        duration=int(1000 / fps),
        loop=0,
        optimize=True,
    )
    print(f"Wrote GIF: {path.name} ({path.stat().st_size // 1024} KB)")


def main():
    # 1. Generate 4 Animated GIFs
    write_gif(MEDIA / "demo_4p_brawl.gif", 640, 360, 4.0, 12, lambda w, h, t: render_controller_frame(w, h, t, "es"))
    write_gif(MEDIA / "demo_minicasa_mounds.gif", 480, 640, 6.0, 10, lambda w, h, t: render_minicasa_frame(w, h, t, "es"))
    write_gif(MEDIA / "demo_boss_powerups.gif", 480, 640, 5.0, 10, lambda w, h, t: render_boss_powerups_frame(w, h, t, "es"))
    write_gif(
        MEDIA / "demo_android_controller.gif",
        720,
        1280,
        4.0,
        10,
        lambda w, h, t: render_controller_frame(w, h, t, "es").resize((360, 640), Image.Resampling.LANCZOS),
    )

    # 2. Generate 8 Promo Videos (4 ES + 4 EN)
    for lang in ("es", "en"):
        intro_txt = "¡Tu móvil es el mando, tu pantalla la arena!" if lang == "es" else "Your phone is the controller, your screen is the arena!"
        cta_txt = "Descarga gratis en wpokemon-kids.wisrovi-rodriguez.workers.dev" if lang == "es" else "Free download at wpokemon-kids.wisrovi-rodriguez.workers.dev"

        def make_seq(body_fn):
            def seq(w, h, t):
                if t < 2.0:
                    return render_intro_outro(w, h, intro_txt)
                if t > 14.0:
                    return render_intro_outro(w, h, cta_txt)
                return body_fn(w, h, t - 2.0, lang)
            return seq

        write_mp4(MEDIA / f"promo_01_controller_{lang}.mp4", 720, 1280, 16.0, 20, make_seq(render_controller_frame))
        write_mp4(MEDIA / f"promo_02_minicasa_{lang}.mp4", 720, 1280, 16.0, 20, make_seq(render_minicasa_frame))
        write_mp4(MEDIA / f"promo_03_boss_powerups_{lang}.mp4", 720, 1280, 16.0, 20, make_seq(render_boss_powerups_frame))
        write_mp4(MEDIA / f"promo_04_showcase_{lang}.mp4", 1280, 720, 18.0, 20, make_seq(render_controller_frame))


if __name__ == "__main__":
    main()
