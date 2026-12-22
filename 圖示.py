# 畫 APP 圖示：玻璃口袋裡的三本書，輸出到 src/icons
# 用法：py 圖示.py          需要 numpy、opencv-python、Pillow
#      py 圖示.py --draft  先看小張草稿（存成 圖示草稿.png，不會動到 src/icons）
#
# 形狀用距離場算，所以邊緣可以做折射、霜面和反光。想換顏色，改下面的「顏色和位置」就好。
import os
import sys

import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DRAFT = '--draft' in sys.argv
N = 1024 if DRAFT else 2048  # 先畫大張再縮小

# ---------- 顏色和位置（以 1024 見方計算） ----------
BG = ('#22B48A', '#065349')   # 底色：上、下
GLOW = '#7DEBC3'              # 左上角的光
SHADE = '#002721'             # 影子
PAPER = '#FFFDF6'
BOOKS = [
    dict(x=338, y=508, w=148, h=572, c=('#FF9A80', '#E4573A'), bands=[(62, 28, '#FFF6EC', .92), (102, 10, '#FFF6EC', .92)]),
    dict(x=686, y=524, w=140, h=576, r=9, c=('#FFDB85', '#EFA32B'), bands=[(66, 11, '#8A4A00', .5), (98, 11, '#8A4A00', .5)]),
    dict(x=512, y=464, w=168, h=650, c=('#B3A3FF', '#6A4DE6'),
         label=[(112, 100, 92, PAPER), (98, 60, 8, '#8E7BE8'), (118, 60, 8, '#8E7BE8'), (138, 38, 8, '#8E7BE8')]),
]
POCKET = dict(top=490, bottom=868, w=716, rt=44, rb=146, bevel=60, bend=54, frost=16, tint=(.34, .22), white='#F2FFF9')
STITCH = dict(inset=44, start=40, dashes=33, width=7)


class Canvas:
    """zoom 小於 1 時四周多留一圈底色，給 Android 裁成圓形用"""

    def __init__(self, zoom=1.0):
        win = 1024 / zoom
        self.off = (win - 1024) / 2
        self.s = N / win
        yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
        self.x, self.y = (xx + .5) / self.s - self.off, (yy + .5) / self.s - self.off
        self.bx, self.by = (xx + .5) * 1024 / N, (yy + .5) * 1024 / N  # 底色永遠鋪滿

    def blur(self, a, r):
        return cv2.GaussianBlur(a, (0, 0), r * self.s, borderType=cv2.BORDER_REPLICATE)

    def cover(self, d):
        return np.clip(.5 - d * self.s, 0, 1)

    def shift(self, a, dx, dy):
        return cv2.warpAffine(a, np.float32([[1, 0, dx * self.s], [0, 1, dy * self.s]]), (N, N))

    def turned(self, cx, cy, deg):
        a = np.deg2rad(deg)
        dx, dy = self.x - cx, self.y - cy
        return dx * np.cos(a) + dy * np.sin(a), -dx * np.sin(a) + dy * np.cos(a)


def lin(h):
    c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32)[None, None]


def srgb(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)


def step(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return (t * t * (3 - 2 * t)).astype(np.float32)


def mix(a, b, t):
    t = t[..., None] if isinstance(t, np.ndarray) and t.ndim == 2 else t
    return a * (1 - t) + b * t


def rbox(u, v, hw, hh, rt, rb=None, p=2.5):  # p 比 2 大一點，圓角會像 iOS 那樣順
    r = np.where(v < 0, rt, rt if rb is None else rb)
    qx, qy = np.abs(u) - hw + r, np.abs(v) - hh + r
    ax, ay = np.maximum(qx, 0), np.maximum(qy, 0)
    return np.minimum(np.maximum(qx, qy), 0) + (ax ** p + ay ** p) ** (1 / p) - r


def normal(d):
    gy, gx = np.gradient(d)
    n = np.hypot(gx, gy) + 1e-6
    return gx / n, gy / n


def background(c):
    img = mix(lin(BG[0]), lin(BG[1]), step(0, 1, c.by / 1024))
    glow = np.exp(-(((c.bx - 290) / 520) ** 2 + ((c.by - 90) / 430) ** 2)).astype(np.float32)
    return mix(img, lin(GLOW), glow * .5)


def book(c, img, b):
    u, v = c.turned(b['x'], b['y'], b.get('r', 0))
    hw, hh = b['w'] / 2, b['h'] / 2
    d = rbox(u, v, hw, hh, 20, 10)
    img = mix(img, lin(SHADE), c.shift(c.blur(c.cover(d), 20), 8, 16) * .34)
    base = mix(lin(b['c'][0]), lin(b['c'][1]), step(-hh, hh * .5, v))
    for y, h, col, a in b.get('bands', []):
        base = mix(base, lin(col), c.cover(np.maximum(np.abs(v - (y - hh)) - h / 2, np.abs(u) - hw - 9)) * a)
    for y, w, h, col in b.get('label', []):
        base = mix(base, lin(col), c.cover(rbox(u, v - (y - hh), w / 2, h / 2, 9)))
    # 書背是微微的圓弧：左邊受光、右邊背光
    k = u / hw
    light = .20 * np.exp(-((k + .46) / .26) ** 2) - .20 * step(.35, 1.05, k) - .10 * step(-.72, -1.05, k)
    base = np.where(light[..., None] > 0, mix(base, 1.0, np.maximum(light, 0)), base * (1 + 1.6 * np.minimum(light, 0))[..., None])
    gx, gy = normal(d)
    edge = np.exp(-np.maximum(-d, 0) / 2.6) * np.clip(-(gx * .45 + gy * .9), 0, 1) ** 1.4
    return mix(img, base + (edge * .55)[..., None], c.cover(d))


def stitches():
    """沿著口袋邊緣往內縮的虛線，切成一小段一小段"""
    p, s = POCKET, STITCH
    w, r = p['w'] / 2 - s['inset'], p['rb'] - s['inset'] * .72
    x0, x1, y0, y1 = 512 - w, 512 + w, p['top'] + s['start'], p['bottom'] - s['inset']
    a, e = np.linspace(0, np.pi / 2, 400), 2 / 2.5
    path = [(x0, y) for y in np.arange(y0, y1 - r, 1.)]
    path += [(x0 + r - r * np.cos(t) ** e, y1 - r + r * np.sin(t) ** e) for t in a]
    path += [(x, y1) for x in np.arange(x0 + r, x1 - r, 1.)]
    path += [(x1 - r + r * np.sin(t) ** e, y1 - r + r * np.cos(t) ** e) for t in a]
    path += [(x1, y) for y in np.arange(y1 - r, y0, -1.)]
    path = np.array(path)
    far = np.r_[0, np.cumsum(np.hypot(*np.diff(path, axis=0).T))]
    size = far[-1] / (s['dashes'] - .42)
    for i in range(s['dashes']):
        k = np.linspace(i * size, i * size + size * .58, 5)
        pts = np.c_[np.interp(k, far, path[:, 0]), np.interp(k, far, path[:, 1])]
        yield from zip(pts[:-1], pts[1:])


def pocket(c, img):
    p = POCKET
    d = rbox(c.x - 512, c.y - (p['top'] + p['bottom']) / 2, p['w'] / 2, (p['bottom'] - p['top']) / 2, p['rt'], p['rb'], 2.6)
    m = c.cover(d)
    for down, soft, a in ((26, 34, .42), (6, 8, .22)):
        img = mix(img, lin(SHADE), c.shift(c.blur(m, soft), 0, down) * a * (1 - m))
    gx, gy = normal(c.blur(d.astype(np.float32), 1.2))
    t = np.clip(-d / p['bevel'], 0, 1)
    # 折射：越靠邊彎得越多；中間是霜面，邊緣比較清楚
    bend = (1 - t) ** 2.2 * p['bend']
    mx = ((c.x + c.off - gx * bend) * c.s - .5).astype(np.float32)
    my = ((c.y + c.off - gy * bend) * c.s - .5).astype(np.float32)
    frost, clear = (cv2.remap(c.blur(img, r), mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) for r in (p['frost'], 3))
    glass = mix(clear, frost, step(.15, .85, t))
    # 透過玻璃的顏色要更鮮，才不會灰灰的
    g = (glass * np.float32([.2126, .7152, .0722])).sum(-1, keepdims=True)
    glass = np.maximum(g + (glass - g) * 1.4, 0)
    down = np.clip((c.y - p['top']) / (p['bottom'] - p['top']), 0, 1)
    glass = mix(glass, lin(p['white']), (p['tint'][0] * (1 - down) + p['tint'][1] * down).astype(np.float32))
    glass = glass + (np.exp(-(((c.x * .62 + c.y * .78) - 640) / 90) ** 2) * .10)[..., None]  # 斜斜的一道柔光
    # 邊緣：左上和右下最亮，像 iOS 的玻璃
    rim = np.exp(-(np.maximum(-d - 1.2, 0) / 3.2) ** 1.5)
    face = gx * .50 + gy * .86
    lit = np.clip(-face, 0, 1) ** 1.6 + np.clip(face, 0, 1) ** 2.2 * .55 + .16
    halo = np.exp(-np.maximum(-d, 0) / 20) * (.10 + .16 * np.clip(-gy, 0, 1))
    pool = np.exp(-np.maximum(-d, 0) / 30) * np.clip(gy, 0, 1) ** 2 * .24  # 光聚在玻璃底部
    glass = glass + (rim * lit * .95 + halo + pool)[..., None]
    thread = np.zeros((N, N), np.uint8)
    for a, b in stitches():
        q = [tuple(int(round((v + c.off) * c.s * 16)) for v in e) for e in (a, b)]
        cv2.line(thread, *q, 255, max(1, round(STITCH['width'] * c.s)), cv2.LINE_AA, 4)
    glass = mix(glass, 1.0, c.blur(thread.astype(np.float32) / 255, .5) * .8)
    return mix(img, glass, m)


def draw(zoom=1.0):
    c = Canvas(zoom)
    img = background(c)
    for b in BOOKS:
        img = book(c, img, b)
    img = pocket(c, img)
    return Image.fromarray((srgb(img) * 255 + .5).astype(np.uint8))


def rounded(im, k=5.0):
    """裁成 iOS 那種圓滑的方形，四角透明"""
    n = im.size[0]
    y, x = np.mgrid[0:n * 4, 0:n * 4]
    u, v = np.abs((x + .5) / (n * 4) * 2 - 1), np.abs((y + .5) / (n * 4) * 2 - 1)
    im = im.convert('RGBA')
    im.putalpha(Image.fromarray(((u ** k + v ** k <= 1) * 255).astype(np.uint8)).resize((n, n), Image.LANCZOS))
    return im


if __name__ == '__main__':
    full = draw()
    size = lambda im, n: im.resize((n, n), Image.LANCZOS)
    if DRAFT:
        rounded(size(full, 512)).save(os.path.join(HERE, '圖示草稿.png'))
        print('草稿：圖示草稿.png')
        sys.exit()
    out = os.path.join(HERE, 'src', 'icons')
    size(full, 180).save(os.path.join(out, 'apple-180.png'), optimize=True)  # iPhone 會自己裁圓角，所以要滿版
    for n in (192, 512):
        rounded(size(full, n)).save(os.path.join(out, f'icon-{n}.png'), optimize=True)
    size(draw(.8), 512).save(os.path.join(out, 'maskable-512.png'), optimize=True)
    print('圖示完成。icon.svg 是手寫的簡化版，要另外改；改完圖示記得把 index.html 和 manifest.webmanifest 裡的 ?v= 加一。')
