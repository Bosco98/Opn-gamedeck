"""Grow overlapping whorls, spraying needles on the downward-facing twigs."""

from PIL import Image, ImageDraw
from random import Random
from math import sin, cos, pi
from pathlib import Path

r = Random(9691)
u = r.uniform
im = Image.new("RGBA", (1024, 1536))
d = ImageDraw.Draw(im)
for tree in range(2):
    cx = 256 + 512 * tree
    d.polygon(
        [(cx - 18, 1536), (cx - 5, 280), (cx, 54), (cx + 5, 280), (cx + 18, 1536)],
        fill="#503522",
    )
    d.polygon([(cx + 5, 1536), (cx, 54), (cx + 18, 1536)], fill="#967557")
    for j in range(20):
        q = j / 20
        y = 1220 - 1200 * q + u(-11, 11)
        phase = u(0, 6)
        for k in range(5):
            a = phase + 2 * pi * k / 5
            side = 1 if sin(a) > 0 else -1
            width = 204 * (1 - q) ** 0.66 * u(0.84, 1.12)
            span = width * sin(a)
            drop = width * (u(0.18, 0.52) - 0.54 * q) + cos(a) * width * 0.18
            light = u(0.58, 1.25) + 0.15 * cos(a) + q * 0.33

            def node(t):
                return cx + t * span, y + drop * t - 25 * t**5

            d.line([node(i / 20) for i in range(21)], fill="#392f21", width=3)
            for i in range(int(width / 5.3)):
                t = u(0.04, 1)
                x, z = node(t)
                size = width * u(0.09, 0.3) * (1.18 - 0.83 * t) + 6
                dx = size * u(-0.58, 0.85) * side
                dy = size * u(0.32, 1.3)
                tone = light * u(0.58, 1.34) * (0.4 + 0.77 * t)

                def leaf(f):
                    h = tone * f
                    return (
                        int(19 + 44 * h + 26 * h * h),
                        int(32 + 65 * h + 10 * h * h),
                        int(24 + 27 * h),
                    )

                d.line((x, z, x + dx, z + dy), fill=leaf(0.57), width=2)
                for n in range(int(size * 1.4)):
                    v = r.random()
                    px = x + dx * v
                    py = z + dy * v
                    d.line(
                        (px, py, px + u(-9, 9), py + u(-6, 12)),
                        fill=leaf(u(0.39, 1.32) * (1 - v * 0.5)),
                        width=2,
                    )
im.save(Path(__file__).with_name("spruce.webp"), quality=92)
