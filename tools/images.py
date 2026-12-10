#!/usr/bin/env python3
"""Re-encodes source photos into the site's 16:9 WebP covers.

Sources live in raw/ and are not committed; the output in assets/img/ is.
Run from the repo root:  python3 tools/images.py
"""
from pathlib import Path
from PIL import Image, ImageFilter

OUT = Path("assets/img")
W, H = 1600, 900

# (source, output name, vertical anchor 0.0 = top ... 1.0 = bottom)
COVERS = [
    ("raw/hydra.png",         "hydracoaster",      0.5),
    ("raw/tunnel.jpg",        "wind-tunnel",       0.5),
    ("raw/cosmic1.png",       "cosmic-playground", 0.5),
    ("raw/flipsmith.png",     "flipsmith",         0.0),
    ("raw/sideline.png",      "sideline",          0.0),
    ("raw/dailyorbit.jpg",    "daily-orbit",       0.0),
    ("raw/img2/bonfire.jpg",  "ftc-bonfire",       0.0),
    ("raw/img2/jsbsim.jpg",   "jsbsim-wasm",       0.0),
    ("raw/img2/bumble2.jpg",  "bumble",            0.0),
    ("raw/img2/easyread.jpg", "easyread",          0.5),
    ("raw/img2/fig1.png",     "alzheimers",        0.0),
    ("raw/img2/schoolpool-live.jpg", "schoolpool", 0.5),
    ("raw/robots/batman4.jpg",       "batman",            0.5),
    ("raw/robots/batboy2.jpg",       "batboy",            0.5),
    ("raw/robots/upload/deep1.jpg",  "itd-sprint",        0.62),
    ("raw/robots/upload/deep2.webp", "carnage",           0.62, 0.42),
    ("raw/robots/upload/decode1.webp","decode",           0.45),
    ("raw/gloves-pair.jpg",          "gloves",            0.5),
]

# Images kept at their own aspect ratio, used inside project pages.
DETAILS = [
    ("raw/hydra-hw.png",     "hydracoaster-hw", 1200),
    ("raw/img2/bumble1.jpg",     "bumble-device",   1000),
    ("raw/robots/batboy2.jpg",   "team-x-batboy",    900),
    ("raw/robots/batman2.jpg",   "team-x-batman",    900),
    ("raw/robots/upload/deep1.jpg", "team-x-deep1",      820),
    ("raw/robots/upload/deep2.webp","team-x-deep",       820),
    ("raw/robots/upload/decode1.webp","team-x-decode",   820),
    ("raw/robots/upload/decode2.webp","team-x-decode-side", 760),
    ("raw/rocket-detail.jpg",     "big-bertha-detail", 820),
    ("raw/gloves.webp",           "gloves-rig",        820),
]


def cover(src: str, name: str, anchor: float, hanchor: float = 0.5) -> None:
    """Scale to cover 16:9, then crop. anchor/hanchor are 0.0-1.0 positions in the
    scaled image: a portrait source needs both to land on the subject."""
    im = Image.open(src).convert("RGB")
    scale = max(W / im.width, H / im.height)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    left = round((im.width - W) * hanchor)
    top = round((im.height - H) * anchor)
    im.crop((left, top, left + W, top + H)).save(OUT / f"{name}.webp", "WEBP", quality=82, method=6)
    print(f"{name}.webp  {W}x{H}")


def contain(src: str, name: str, keep: tuple) -> None:
    """A portrait photo as a 16:9 cover: the subject upright and whole, over a blurred
    blow-up of the same photo. Nothing is invented; the frame is the picture itself."""
    im = Image.open(src).convert("RGB")
    w, h = im.size
    fg = im.crop((round(w * keep[0]), round(h * keep[1]), round(w * keep[2]), round(h * keep[3])))
    s = max(W / w, H / h) * 1.3
    bg = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
    bg = bg.crop(((bg.width - W) // 2, (bg.height - H) // 2,
                  (bg.width - W) // 2 + W, (bg.height - H) // 2 + H))
    bg = bg.filter(ImageFilter.GaussianBlur(30))
    fs = (H * 0.96) / fg.height
    fg = fg.resize((round(fg.width * fs), round(fg.height * fs)), Image.LANCZOS)
    bg.paste(fg, ((W - fg.width) // 2, (H - fg.height) // 2))
    bg.save(OUT / f"{name}.webp", "WEBP", quality=82, method=6)
    print(f"{name}.webp  {W}x{H}  (contained)")


def detail(src: str, name: str, max_h: int) -> None:
    im = Image.open(src).convert("RGB")
    if im.height > max_h:
        im = im.resize((round(im.width * max_h / im.height), max_h), Image.LANCZOS)
    im.save(OUT / f"{name}.webp", "WEBP", quality=82, method=6)
    print(f"{name}.webp  {im.width}x{im.height}")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for args in COVERS:
        cover(*args)
    contain("raw/rocket.webp", "big-bertha", (0.22, 0.11, 0.66, 0.90))
    for args in DETAILS:
        detail(*args)
