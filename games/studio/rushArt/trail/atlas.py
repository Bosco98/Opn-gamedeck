from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np

np.random.seed(3)
ink = "#13243c"
red = "#fa451c"
gold = "#ffcd23"
a = Image.new("RGB", (1024, 2048), ink)
d = ImageDraw.Draw(a)
for i, (label, bg, fg) in enumerate(
    [
        ("COPPER RUSH", ink, "white"),
        ("START", red, "white"),
        ("FINISH", gold, ink),
        ("RUSH", ink, gold),
        ("RUSH", red, "white"),
    ]
):
    y = i * 192
    d.rectangle((0, y, 1024, y + 191), bg)
    for k in range(3):
        for x in (k * 48 - 34, 1024 - k * 48 - 59):
            d.polygon(
                [(x, y + 191), (x + 58, y), (x + 88, y), (x + 30, y + 191)],
                gold if i == 0 else fg,
            )
    f = ImageFont.truetype(
        "/usr/share/fonts/truetype/liberation/LiberationSans-BoldItalic.ttf",
        98 if i == 0 else 167,
    )
    d.text((509, y + 87), label, font=f, fill=fg, anchor="mm")
for i in range(16):
    d.rectangle((64 * i, 960, 64 * i + 63, 1023), "white" if i % 2 else red)
r = np.random.randn
q = Image.fromarray(
    np.uint8(
        np.clip(
            (r(1024, 68) * 9 + r(32, 1).repeat(32, axis=0) * 15)[:, :, None]
            + [193, 132, 82],
            0,
            255,
        )
    )
).resize((1024, 1024))
a.paste(q, (0, 1024))
d = ImageDraw.Draw(a, "RGBA")
for y in range(1180, 1960, 360):
    p = [(310, y), (512, y - 72), (714, y)]
    d.polygon(p + [(x, z + 45) for x, z in reversed(p)], (255, 252, 224, 225))
for x in [0, 965]:
    d.rectangle((x, 1024, x + 58, 2047), gold)
    for y in range(1024, 2048, 128):
        d.polygon([(x, y + 45), (x + 58, y), (x + 58, y + 57), (x, y + 102)], ink)
for y in range(1024, 2048, 32):
    d.rectangle((0, y, 1023, y + 2), (40, 23, 15, 220))
    d.line((0, y + 3, 1023, y + 3), (255, 221, 175, 130))
    for x in [81, 942]:
        d.ellipse((x, y + 13, x + 6, y + 19), ink)
a.save(Path(__file__).with_name("course.webp"), quality=90)
