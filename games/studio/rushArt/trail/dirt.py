from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter

np.random.seed(736)
rand = np.random.rand
W, H = 1024, 2048
y, x = np.mgrid[0:H, 0:W].astype("f")


def n(w, h):
    return map_coordinates(
        np.random.randn(h, w).astype("f"),
        [y * h / H, x * w / W],
        order=3,
        mode="grid-wrap",
    )


soil = sum(n(2**j, 2 ** (j + 1)) * (4 + j * 0.32) for j in range(2, 10))
wear = n(95, 10) * 5 + n(200, 25) * 4 + n(400, 60) * 3
a = abs(x - 512 + n(9, 24) * 5) / 512
soil += wear - 45 * a**4 + 8 * np.cos(a * 3)
for i in range(16):
    dx = x - (
        125
        + rand() * 760
        + np.sin(y * np.pi * 2 / H + rand() * 6) * 50
        + np.sin(y * np.pi * 4 / H + rand() * 6) * 15
    )
    f = rand() * 10 + 3
    depth = rand() * 23 + 8
    soil += depth * (
        np.exp(-(((dx + f) / f) ** 2)) * 0.53
        - np.exp(-((dx / f) ** 2))
        + np.exp(-(((dx - f) / f) ** 2)) * 0.28
    )
    if i % 3 == 0:
        soil -= np.where((np.abs(dx) < 3) & ((y + np.abs(dx)) % 7 < 3), 22, 0)
soil += np.random.randn(H, W) * 12
img = Image.fromarray(
    np.uint8(np.clip(soil[:, :, None] * [1, 0.98, 0.84] + [196, 137, 88], 0, 255))
)
d = ImageDraw.Draw(img, "RGBA")
for i in range(25000):
    a = rand() ** 0.55
    u = 512 + (1 if rand() < 0.5 else -1) * 512 * a
    v = H * rand()
    r = (0.8 + rand() ** 4 * 4) * (1 + a**6 * 2)
    g = rand() * 125 + 85
    points = [
        (
            u + r * np.cos(j * 1.26) * (0.4 + rand()),
            v + r * np.sin(j * 1.26) * (0.5 + rand()),
        )
        for j in range(5)
    ]
    d.polygon([(p + r * 0.35, q + r * 0.5) for p, q in points], (49, 28, 22, 140))
    d.polygon(points, (int(g), int(g * 0.8), int(g * 0.64), 190))
    d.polygon(points[2:] + [(u, v)], (255, 232, 195, 92))
img.save(Path(__file__).with_name("scree.webp"), quality=90)
