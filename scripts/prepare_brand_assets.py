#!/usr/bin/env python3
"""Extract the hand-drawn በመረጃ logo and generate icon.png and og-image.png."""

from __future__ import annotations

import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
SRC_LOGO = Path(
    "/home/yehonatal/.gemini/antigravity/brain/d428fc11-300e-4df0-a589-5ab11c6c3b8c/.user_uploaded/media_1796629334218_3dbe93e0.png"
)
OUT_LOGO = ROOT / "public" / "brand" / "bemereja-logo.png"
OUT_ICON = ROOT / "public" / "icon.png"
OUT_OG = ROOT / "public" / "og-image.png"

BG_REF = (223, 242, 254)  # #dff2fe
FG_INK = (20, 75, 110)  # #144b6e
MIST = (244, 249, 253)  # #f4f9fd
WHITE = (255, 255, 255)  # #ffffff
ICE_SKY = (223, 242, 254)  # #dff2fe
CERULEAN = (45, 127, 184)  # #2d7fb8
MIDNIGHT = (12, 38, 56)  # #0c2638
MUTED = (78, 106, 126)  # #4e6a7e
RULE = (212, 228, 240)  # #d4e4f0


def load_font(candidates: list[str], size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def extract_logo(src_path: Path, out_path: Path, padding: int = 8) -> Image.Image:
    im = Image.open(src_path).convert("RGBA")
    w, h = im.size
    pixels = im.load()

    max_dist = math.dist(BG_REF, FG_INK)
    for y in range(h):
        for x in range(w):
            r, g, b, _ = pixels[x, y]
            d_bg = math.dist((r, g, b), BG_REF)
            t = d_bg / max_dist
            if t <= 0.08:
                alpha = 0
            elif t >= 0.72:
                alpha = 255
            else:
                alpha = int(round(((t - 0.08) / (0.72 - 0.08)) * 255))
            pixels[x, y] = (FG_INK[0], FG_INK[1], FG_INK[2], alpha)

    bbox = im.getbbox()
    if not bbox:
        raise RuntimeError("No foreground pixels found in logo image")

    left, top, right, bottom = bbox
    cropped = im.crop((left, top, right, bottom))
    cw, ch = cropped.size

    padded = Image.new("RGBA", (cw + padding * 2, ch + padding * 2), (0, 0, 0, 0))
    padded.paste(cropped, (padding, padding), cropped)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    padded.save(out_path, format="PNG", optimize=True)
    return padded


def generate_icon(logo: Image.Image, out_path: Path) -> None:
    size = 512
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)

    radius = 96
    draw.rounded_rectangle([(0, 0), (size - 1, size - 1)], radius=radius, fill=ICE_SKY, outline=RULE, width=4)

    bar_mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(bar_mask).rounded_rectangle([(0, 0), (size - 1, size - 1)], radius=radius, fill=255)
    bar_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(bar_layer).rectangle([(0, 0), (size, 26)], fill=FG_INK)
    bar_layer.putalpha(Image.composite(bar_layer.getchannel("A"), Image.new("L", (size, size), 0), bar_mask))
    canvas = Image.alpha_composite(canvas, bar_layer)

    target_w = int(size * 0.78)
    scale = target_w / logo.width
    new_h = int(round(logo.height * scale))
    resized = logo.resize((target_w, new_h), Image.Resampling.LANCZOS)

    lx = (size - target_w) // 2
    ly = (size - new_h) // 2 + 8
    canvas.paste(resized, (lx, ly), resized)

    canvas.save(out_path, format="PNG", optimize=True)


def generate_og_image(logo: Image.Image, out_path: Path) -> None:
    w, h = 1200, 630
    canvas = Image.new("RGBA", (w, h), MIST)
    draw = ImageDraw.Draw(canvas)

    margin = 44
    draw.rounded_rectangle(
        [(margin, margin), (w - margin, h - margin)],
        radius=24,
        fill=WHITE,
        outline=RULE,
        width=2,
    )

    draw.rectangle([(0, 0), (w, 10)], fill=FG_INK)

    target_w = 420
    scale = target_w / logo.width
    new_h = int(round(logo.height * scale))
    resized_logo = logo.resize((target_w, new_h), Image.Resampling.LANCZOS)
    lx = 104
    ly = 122
    canvas.paste(resized_logo, (lx, ly), resized_logo)

    serif_font = load_font(
        [
            "/usr/share/fonts/truetype/noto/NotoSerif-SemiBold.ttf",
            "/usr/share/fonts/truetype/noto/NotoSerif-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
        ],
        52,
    )
    sans_font = load_font(
        [
            "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        ],
        28,
    )
    meta_font = load_font(
        [
            "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf",
            "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        ],
        20,
    )

    sub_y = ly + new_h + 26
    draw.text((lx, sub_y), "Ethiopia in Data", font=serif_font, fill=MIDNIGHT)

    draw.text(
        (lx, sub_y + 74),
        "Public datasets on Ethiopia & East Africa",
        font=sans_font,
        fill=MUTED,
    )

    pts = [
        (680, 410),
        (745, 398),
        (810, 365),
        (875, 320),
        (940, 275),
        (1005, 225),
        (1070, 165),
    ]
    for gy in (210, 310, 410):
        draw.line([(665, gy), (1095, gy)], fill=RULE, width=2)
    draw.line(pts, fill=FG_INK, width=7, joint="curve")
    ex, ey = pts[-1]
    draw.ellipse([(ex - 14, ey - 14), (ex + 14, ey + 14)], fill=CERULEAN)
    draw.ellipse([(ex - 9, ey - 9), (ex + 9, ey + 9)], fill=FG_INK, outline=WHITE, width=3)

    draw.text((lx, h - 102), "WORLD BANK OPEN DATA · FIDEL TOOLS", font=meta_font, fill=FG_INK)

    canvas.convert("RGB").save(out_path, format="PNG", optimize=True)


def main() -> int:
    if not SRC_LOGO.exists():
        raise FileNotFoundError(f"Source logo not found: {SRC_LOGO}")
    logo = extract_logo(SRC_LOGO, OUT_LOGO)
    generate_icon(logo, OUT_ICON)
    generate_og_image(logo, OUT_OG)
    print(f"Generated {OUT_LOGO} ({logo.size})")
    print(f"Generated {OUT_ICON}")
    print(f"Generated {OUT_OG}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
