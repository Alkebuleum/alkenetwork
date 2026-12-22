"""Drawn art for the lower page (Midnight & Gold, 22 Dec 2026).

Placeholders in code until approved, text-free artwork arrives from Kedo Marketing Studio:
engraved rock layers, a charcoal contour map and a slate cross-section, plus the golden
thread outlines (bright core, amber edges, varied width). Run: python tools/deep-art.py
Writes public/deep/*.svg and public/deep/veins.json (read by nothing at run time: the vein
paths are pasted into index.html by this script between the DEEP-VEIN markers).
"""
import json, math, random, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "deep"
OUT.mkdir(parents=True, exist_ok=True)

MID, GRAPH, SILVER = "#0B0E14", "#1B212B", "#AEB7C2"


def wave(rng, n=4, amp=1.0):
    parts = [(rng.uniform(0.6, 3.2) * (i + 1) ** 0.7, rng.uniform(0, 6.3), amp / (i + 1) ** 1.1) for i in range(n)]
    return lambda x: sum(a * math.sin(f * x * 2 * math.pi + p) for f, p, a in parts)


def poly(pts):
    return "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts)


def strata(name, w, h, top, layers, seed, slate=False):
    """Engraved layers: graphite bands, each filled with fine silver hairlines that follow its shape."""
    rng = random.Random(seed)
    xs = [i * w / 160 for i in range(161)]
    bounds = []
    y = top
    for k in range(layers + 1):
        f = wave(rng, 5, rng.uniform(10, 26) * (0.6 if slate else 1))
        tilt = rng.uniform(-0.03, 0.03) * (2.5 if slate else 1)
        bounds.append([y + f(x / w) + tilt * (x - w / 2) for x in xs])
        y += (h - top) / layers * rng.uniform(0.75, 1.25)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice">',
           f'<rect width="{w}" height="{h}" fill="{MID}"/>']
    for k in range(layers):
        a, b = bounds[k], bounds[k + 1]
        shade = ["#141922", "#11151C", "#171C25", "#0F131A"][k % 4] if not slate else ["#151A22", "#12161D", "#181D26"][k % 3]
        band = [(x, a[i]) for i, x in enumerate(xs)] + [(x, b[i]) for i, x in reversed(list(enumerate(xs)))]
        out.append(f'<path d="{poly(band)}Z" fill="{shade}"/>')
        lines = rng.randint(7, 13)
        for j in range(1, lines):
            t = j / lines
            jit = wave(rng, 3, rng.uniform(0.6, 2.2))
            pts = [(x, a[i] * (1 - t) + b[i] * t + jit(x / w)) for i, x in enumerate(xs)]
            op = rng.uniform(0.05, 0.16) * (1.2 - t * 0.5)
            out.append(f'<path d="{poly(pts)}" fill="none" stroke="{SILVER}" stroke-opacity="{op:.3f}" stroke-width="{rng.uniform(0.5, 1.1):.2f}"/>')
        # the lit top edge of each layer: an engraved ridge
        out.append(f'<path d="{poly([(x, a[i]) for i, x in enumerate(xs)])}" fill="none" stroke="{SILVER}" stroke-opacity="0.32" stroke-width="1.3"/>')
    out.append("</svg>")
    (OUT / name).write_text("\n".join(out), encoding="utf-8")
    return bounds


def contours(name, w, h, seed):
    """A charcoal contour map: distorted rings around a few hills, fine lines, a few index lines."""
    rng = random.Random(seed)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice">',
           f'<rect width="{w}" height="{h}" fill="#10141B"/>']
    for _ in range(7):
        cx, cy = rng.uniform(-0.1, 1.1) * w, rng.uniform(-0.1, 1.1) * h
        rings = rng.randint(9, 16)
        ph = [rng.uniform(0, 6.3) for _ in range(4)]
        amp = [rng.uniform(0.05, 0.16) for _ in range(4)]
        for r in range(1, rings + 1):
            R = r * rng.uniform(24, 34)
            pts = []
            for i in range(121):
                th = i / 120 * 2 * math.pi
                k = 1 + amp[0] * math.sin(2 * th + ph[0] + r * 0.15) + amp[1] * math.sin(3 * th + ph[1]) + amp[2] * math.sin(5 * th + ph[2] - r * 0.1)
                pts.append((cx + R * k * math.cos(th) * 1.25, cy + R * k * math.sin(th)))
            idx = r % 5 == 0
            out.append(f'<path d="{poly(pts)}Z" fill="none" stroke="{SILVER}" stroke-opacity="{0.22 if idx else 0.09}" stroke-width="{1.2 if idx else 0.7}"/>')
    out.append("</svg>")
    (OUT / name).write_text("\n".join(out), encoding="utf-8")


def catmull(pts, steps=24):
    res = []
    p = [pts[0]] + pts + [pts[-1]]
    for i in range(1, len(p) - 2):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        for s in range(steps):
            t = s / steps
            t2, t3 = t * t, t * t * t
            res.append(tuple(0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    res.append(pts[-1])
    return res


def vein(ctrl, width, seed):
    """Centre line (for the flow) and a filled outline of varied width (for the body)."""
    rng = random.Random(seed)
    c = catmull(ctrl)
    wv = wave(rng, 4, 0.35)
    n = len(c)
    left, right = [], []
    for i in range(n):
        x0, y0 = c[max(0, i - 1)]
        x1, y1 = c[min(n - 1, i + 1)]
        dx, dy = x1 - x0, y1 - y0
        L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L, dx / L
        t = i / (n - 1)
        taper = min(1, t * 6, (1 - t) * 6) if ctrl[0] != ctrl[-1] else 1
        ww = width * (0.75 + wv(t)) * max(0.25, taper)
        left.append((c[i][0] + nx * ww, c[i][1] + ny * ww))
        right.append((c[i][0] - nx * ww, c[i][1] - ny * ww))
    outline = poly(left + list(reversed(right))) + "Z"
    return {"center": poly(c), "outline": outline}


# 1. The seam under the series: street edge at y≈90, rock below
strata("seam.svg", 1600, 520, 0, 7, 11)
# 2. How it works: the map
contours("map.svg", 1600, 700, 23)
# 3. Daily drill: slate cross-section, steeper layers
strata("slate.svg", 1600, 640, 0, 9, 37, slate=True)

veins = {
    # seam: from the pavement crack (x≈930) down through the rock and out at the lower left
    "seam": vein([(930, 92), (960, 160), (880, 230), (760, 270), (700, 340), (560, 400), (420, 470), (330, 540)], 7, 5),
    # map: across the contour map, through three stops
    "map": vein([(-20, 140), (180, 180), (300, 330), (520, 360), (760, 260), (980, 300), (1160, 470), (1380, 520), (1640, 560)], 5, 7),
    # slate: from the auger tip (x≈820, y≈300) along the seam to the right
    "slate": vein([(120, 420), (360, 380), (600, 330), (820, 300), (1040, 320), (1260, 380), (1460, 360), (1660, 400)], 8, 9),
}
(OUT / "veins.json").write_text(json.dumps(veins), encoding="utf-8")

# Where the three stops sit on the map (as % of the 1600×700 frame), for the HTML.
mapc = catmull([(-20, 140), (180, 180), (300, 330), (520, 360), (760, 260), (980, 300), (1160, 470), (1380, 520), (1640, 560)])
for t in (0.2, 0.5, 0.8):
    x, y = mapc[int(t * (len(mapc) - 1))]
    print(f"stop t={t}: left {x / 16:.1f}%  top {y / 7:.1f}%")
for f in sorted(OUT.iterdir()):
    print(f.name, f.stat().st_size)
