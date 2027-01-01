"""Bake original alpine panorama and seamless meadow texture from noise."""

from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import map_coordinates

out = Path(__file__).parent
rng = np.random.default_rng(416)


def rgb(*c):
    return np.array(c, dtype="f")


def mix(a, b, w):
    return a + (b - a) * np.clip(w, 0, 1)[..., None]


def noise(x, y, w, h):
    return map_coordinates(
        rng.normal(size=(int(y.max() / h) + 5, int(x.max() / w) + 5)).astype("f"),
        [y / h, x / w],
        mode="grid-wrap",
        order=1,
    )


def fb(x, y, w, h):
    return sum(noise(x, y, w / 2**i, h / 2**i) * 0.58**i for i in range(7))


W, H = 4096, 1536
y, x = np.mgrid[:H, :W].astype("f")
sky = mix(rgb(11, 85, 174), rgb(75, 179, 236), (y - 365) / 395)
sky = mix(sky, rgb(255, 252, 219), ((y / 786) ** 6) * 0.76)
X, Y = x[270:820], y[270:820]
plume = fb(X, Y, 111, 28)
sky[270:820] = mix(sky[270:820], rgb(255, 253, 244), 0.22 * (plume - 0.8))
X, Y = x[430:790], y[430:790]
a = fb(X, Y, 99, 58)
v = fb(X, Y, 22, 19)
cloud = 1.3 * a + 0.55 * v - 0.76 - ((Y - 630) / 87) ** 2
tone = (
    0.4
    - 0.32 * (a - np.roll(a, (-10, 9), (0, 1)))
    + 0.17 * np.roll(v, (-8, 3), (0, 1))
    - 0.19 * v
    + 0.0018 * (Y - 640)
)
sky[430:790] = mix(
    sky[430:790], mix(rgb(255, 254, 236), rgb(157, 194, 232), tone), cloud * 3.1
)
sky = mix(
    sky, rgb(255, 227, 162), 0.74 * np.exp(-np.hypot(X.min() + x - 2650, y - 369) / 230)
)

# Project a ridged height field front to back, shading with directional
# derivatives and accumulating a terrain shadow from frame right.
for layer in range(4):
    Y, X = np.mgrid[:430, :W].astype("f")
    centre = (1780, 2210, 1560, 2490)[layer]
    rise = (154, 144, 121, 114)[layer]
    base = (810, 852, 880, 920)[layer]
    scale = (1, 0.9, 0.62, 0.42)[layer]
    body = fb(X, Y, 173, 128)
    warp = fb(X, Y, 62, 44)
    fold = abs(fb(X + warp * 4, Y, 69, 113))
    z = rise * (1 - 0.0028 * abs(Y - 224)) * (0.75 + 0.35 * np.cos((X - centre) / 128))
    z += scale * (31 * body - 13 * fold + 3 * warp)
    z -= 0.0037 * (Y - 234) ** 2
    z[:, 0] = -350
    dy, dx = np.gradient(z)
    shade = (0.78 - 0.91 * dx - 0.25 * dy) / np.sqrt(1 + dx * dx + dy * dy)
    shadow = np.maximum.accumulate((z - X * 0.96)[:, ::-1], axis=1)[:, ::-1] - (
        z - X * 0.96
    )
    light = np.clip(shade * 1.4 + 0.17, 0, 1) * np.exp(-shadow * 0.55)
    stone = mix(rgb(41, 59, 92), rgb(203, 184, 156), light)
    snow = mix(rgb(138, 177, 223), rgb(255, 255, 245), light)
    trees = mix(rgb(22, 65, 79), rgb(118, 154, 70), light)
    face = mix(stone, snow, (z - 107 + warp * 19 - 12 * np.hypot(dx, dy)) / 10)
    face = mix(face, trees, (85 + 9 * warp - z) / 29)
    face = mix(
        face,
        rgb(159, 186, 220),
        0.29 - layer * 0.08 + 0.43 * np.clip((base - z - 668) / 248, 0, 1),
    )
    haze = np.clip((base - z + 5 * warp - 682 - 38 * layer) / 58, 0, 1)
    face = mix(face, rgb(251, 241, 222), haze * 0.75)
    # Close holes between successive elevation samples.
    last = np.full(W, H)
    for row in range(430):
        line = (base - z[row]).astype(int)
        for i in range(max(0, (last - line).max())):
            sel = line + i < last
            sky[line[sel] + i, np.where(sel)[0]] = face[row, sel]
        last = np.minimum(last, line)
    sky[:, 0] = sky[:, 1]
sky = mix(sky, rgb(193, 206, 219), (y - 737) / 134)
Image.fromarray(sky.clip(0, 255).astype("uint8")).save(out / "pass.webp", quality=93)
y, x = np.mgrid[:512, :512].astype("f")
n = sum(
    map_coordinates(
        rng.normal(size=(2**i, 2**i)).astype("f"),
        [y * 2**i / 512, x * 2**i / 512],
        mode="grid-wrap",
        order=1,
    )
    for i in range(2, 10)
)
grain = np.clip(200 + 14 * n + 15 * rng.normal(size=x.shape), 0, 255)
Image.fromarray(grain.astype("uint8")).save(out / "grain.webp", quality=89)
