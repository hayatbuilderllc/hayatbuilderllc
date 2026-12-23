#!/usr/bin/env python3
"""Makes the small, fast versions of every photo (AVIF + WebP at several widths).
Run after adding or replacing a .jpg in assets/img:  python3 _build/images.py   (needs Pillow 11.3+)
pic() in build.py picks up whatever sizes exist."""
import glob, os
from PIL import Image

IMG = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "img")
WIDTHS = (400, 800, 1200)
SKIP = {"logo", "og-image"}

for src in sorted(glob.glob(os.path.join(IMG, "*.jpg"))):
    base = os.path.splitext(os.path.basename(src))[0]
    if base in SKIP:
        continue
    im = Image.open(src).convert("RGB")
    for w in WIDTHS:
        if w >= im.width and w != 400:
            w = im.width            # largest version, never upscaled
        out = os.path.join(IMG, f"{base}-{w}")
        small = im if w >= im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        small.save(out + ".avif", quality=52, speed=4)
        small.save(out + ".webp", quality=70, method=6)
        if w == im.width:
            break
