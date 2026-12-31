# Procedural equirectangular sky, ridgelines and sea. Direct synthesis from noise.
import numpy as np
from scipy.ndimage import map_coordinates
from PIL import Image
from pathlib import Path
import argparse

parser = argparse.ArgumentParser(description="Generate a Sunset Lines sky texture.")
parser.add_argument("sky", choices=["bay", "ember"])
name = parser.parse_args().sky
dusk = name == "ember"
rng = np.random.default_rng(824 if dusk else 137)
H, W = 1536, 4096
y, x = np.mgrid[0:H, 0:W].astype("f")


def noise(w, h, x=x, y=y):
    a = rng.normal(size=(int(H / h) + 5, int(W / w) + 5)).astype("f")
    return map_coordinates(a, [y / h + 2, x / w + 2], order=1, mode="wrap")


def mix(a, b, weight):
    return a + (b - a) * np.clip(weight, 0, 1)[..., None]


def rgb(*a):
    return np.array(a, dtype="f")


def fb(n, X, Y, scale=1):
    return sum(noise(n / 2**i, n * scale / 2**i, X, Y) * 0.56**i for i in range(7))


atmo = np.clip((y - 450) / 425, 0, 1)
pix = mix(
    (rgb(35, 45, 116) if dusk else rgb(15, 87, 177)),
    (rgb(190, 108, 166) if dusk else rgb(65, 173, 241)),
    atmo,
)
pix = mix(pix, (rgb(255, 177, 113) if dusk else rgb(212, 246, 248)), atmo**4)
a = slice(280, 900)
X, Y = x[a], y[a]
veil = fb(95, X, Y, 0.23)
pix[a] = mix(
    pix[a],
    (rgb(255, 211, 150) if dusk else rgb(253, 252, 255)),
    np.maximum(0, veil - 0.72) * 0.18,
)
for k, base in enumerate([790, 825, 856]):
    X, Y = x[450:890], y[450:890]
    # broad cumulus towers with small eroded rims and a shaded core
    h = X * 0 + 25
    for i in range(38):
        loc = rng.uniform(0, W)
        if 1690 < loc < 2740:
            continue
        h += rng.uniform(12, 155) * np.exp(-(((X - loc) / rng.uniform(35, 125)) ** 2))
    for loc, high, sigma in [
        [1720, 115, 81],
        [1915, 150, 100],
        [2110, 42, 54],
        [2280, 135, 65],
        [2350, 112, 39],
        [2530, 190, 75],
        [2680, 137, 43],
    ]:
        h += high * np.exp(-(((X - (loc + 40 * k)) / (sigma + 0.1 * k)) ** 2))
    h *= 0.76 - 0.22 * k if dusk else 0.87 - 0.24 * k
    f = fb(29, X, Y)
    body = np.minimum(Y - base + h, base + 26 - Y) + f * 16
    fill = np.clip(body / 1.35, 0, 1)
    tone = np.maximum(0, np.minimum(body, 70) / 65)
    shade = (
        (Y - base + 50) / 125
        + 0.38 * tone
        - 0.24 * f
        + 0.2 * np.roll(f, (-7, -9), (0, 1))
        + 0.16 * np.roll(f, (11, 3), (0, 1))
    )
    light = mix(
        (rgb(255, 212, 154) if dusk else rgb(255, 254, 250)),
        (rgb(133, 68, 130) if dusk else rgb(130, 157, 210)),
        shade,
    )
    light = mix(
        light,
        (rgb(255, 151, 93) if dusk else rgb(255, 223, 204)),
        0.43 * np.exp(-np.abs(body - 8) / 16),
    )
    pix[450:890] = mix(pix[450:890], light, fill)
if dusk:
    d = ((x - 2135) ** 2 + (y - 804) ** 2) ** 0.5
    pix = mix(pix, rgb(255, 155, 76), 0.73 * np.exp(-d / 156))
    pix = mix(pix, rgb(255, 225, 127), np.exp(-((d / 85) ** 2)))
    pix = mix(pix, rgb(255, 255, 217), np.clip(35.0 - d, 0, 1))

for j in range(4):
    X, Y = x[710:910], y[710:910]
    base = 884 + 4 * j
    a = fb(80, X, X * 0)
    amp = 0.25 + 0.75 * np.cos((X + j * 66) / 129) ** 2
    height = (48 - 10 * j if dusk else 71 - 15 * j) * amp * (1 + 0.26 * a) + 3 * fb(
        14, X, X * 0
    )
    edge = Y - base + height
    face = fb(18, X + Y * 0.44, Y, 2.7)
    col = (
        rgb(210 - 43 * j, 106 - 18 * j, 127 - 8 * j)
        if dusk
        else rgb(146 - 23 * j, 201 - 18 * j, 230 - 16 * j)
    ) + face[..., None] * rgb(5, 8, 6)
    col = mix(
        col,
        (rgb(222, 128, 126) if dusk else rgb(156, 215, 233)),
        np.clip(edge / 104, 0, 0.78),
    )
    pix[710:910] = mix(pix[710:910], col, np.minimum(edge, base - Y) / (4 - j * 0.8))
Y, X = y[896:], x[896:]
d = Y - 896
ripples = fb(40, X, Y, 0.091)
ocean = mix(
    (rgb(231, 130, 117) if dusk else rgb(90, 185, 220)),
    (rgb(41, 50, 113) if dusk else rgb(8, 86, 157)),
    d / 163,
)
ocean = mix(
    ocean,
    (rgb(117, 59, 112) if dusk else rgb(33, 201, 198)),
    0.55 * np.cos(X / 118 + d / 29 + 0.14 * ripples) ** 4,
)
ocean += ripples[..., None] * rgb(20, 23, 21)
ocean = mix(
    ocean,
    (rgb(255, 215, 140) if dusk else rgb(247, 255, 255)),
    np.maximum(0, ripples - 1.15) * 0.74,
)
if dusk:
    ocean = mix(
        ocean,
        rgb(255, 209, 102),
        np.exp(-(((X - 2135) / (42 + d * 0.26)) ** 2)) * (0.88 + ripples * 0.36),
    )
pix[896:] = ocean
Image.fromarray(np.uint8(np.clip(pix, 0, 255))).save(
    Path(__file__).with_name(name + ".webp"), quality=92
)
