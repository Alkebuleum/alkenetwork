/*!
 * lattice.js: ALKÉ's lattice on a <canvas>.
 * Rest dots, the lit ALKÉ symbol (LED style: edge dots glow by how much of them the shape covers),
 * a copper glow around Kedo, a reveal animation and LED bar charts.
 * No dependencies. Browser only (call it after mount). Honours prefers-reduced-motion.
 * The rules for using it are in CLAUDE.md, section 6.
 */

/** The ALKÉ symbol in the logo's 100-unit box. `regular` is the logo; `bold` is for symbols under about 200 px tall. */
export const SYMBOL = {
  "regular": {
    "d": "M50 26.72Q50.652 26.72 51.255 26.97Q51.858 27.219 52.319 27.681Q52.781 28.142 53.03 28.745Q53.28 29.348 53.28 30L53.28 70Q53.28 70.652 53.03 71.255Q52.781 71.858 52.319 72.319Q51.858 72.781 51.255 73.03Q50.652 73.28 50 73.28Q49.348 73.28 48.745 73.03Q48.142 72.781 47.681 72.319Q47.219 71.858 46.97 71.255Q46.72 70.652 46.72 70L46.72 30Q46.72 29.348 46.97 28.745Q47.219 28.142 47.681 27.681Q48.142 27.219 48.745 26.97Q49.348 26.72 50 26.72ZM35.834 47.766L26.634 38.566Q26.414 38.345 26.156 38.173Q25.897 38 25.609 37.881Q25.322 37.761 25.016 37.701Q24.711 37.64 24.4 37.64Q24.089 37.64 23.784 37.701Q23.478 37.761 23.191 37.881Q22.903 38 22.644 38.173Q22.386 38.345 22.166 38.566Q21.721 39.01 21.481 39.591Q21.24 40.171 21.24 40.8Q21.24 41.429 21.481 42.009Q21.721 42.59 22.166 43.034L29.131 50L22.166 56.966Q21.721 57.41 21.481 57.991Q21.24 58.571 21.24 59.2Q21.24 59.829 21.481 60.409Q21.721 60.99 22.166 61.434Q22.386 61.655 22.644 61.827Q22.903 62 23.191 62.119Q23.478 62.239 23.784 62.299Q24.089 62.36 24.4 62.36Q24.711 62.36 25.016 62.299Q25.322 62.239 25.609 62.119Q25.897 62 26.156 61.827Q26.414 61.655 26.634 61.434L35.834 52.234Q36.279 51.79 36.519 51.209Q36.76 50.629 36.76 50Q36.76 49.371 36.519 48.791Q36.279 48.21 35.834 47.766ZM77.834 43.034L70.869 50L77.834 56.966Q78.055 57.186 78.227 57.444Q78.4 57.703 78.519 57.991Q78.639 58.278 78.699 58.584Q78.76 58.889 78.76 59.2Q78.76 59.511 78.699 59.816Q78.639 60.122 78.519 60.409Q78.4 60.697 78.227 60.956Q78.055 61.214 77.834 61.434Q77.39 61.879 76.809 62.119Q76.229 62.36 75.6 62.36Q74.971 62.36 74.391 62.119Q73.81 61.879 73.366 61.434L64.166 52.234Q63.721 51.79 63.481 51.209Q63.24 50.629 63.24 50Q63.24 49.371 63.481 48.791Q63.721 48.21 64.166 47.766L73.366 38.566Q73.81 38.121 74.391 37.881Q74.971 37.64 75.6 37.64Q76.229 37.64 76.809 37.881Q77.39 38.121 77.834 38.566Q78.055 38.786 78.227 39.044Q78.4 39.303 78.519 39.591Q78.639 39.878 78.699 40.184Q78.76 40.489 78.76 40.8Q78.76 41.111 78.699 41.416Q78.639 41.722 78.519 42.009Q78.4 42.297 78.227 42.556Q78.055 42.814 77.834 43.034Z",
    "bounds": [
      21.24,
      26.72,
      78.76,
      73.28
    ]
  },
  "bold": {
    "d": "M50 25.408Q50.913 25.408 51.757 25.758Q52.601 26.107 53.247 26.753Q53.893 27.399 54.242 28.243Q54.592 29.087 54.592 30L54.592 70Q54.592 70.913 54.242 71.757Q53.893 72.601 53.247 73.247Q52.601 73.893 51.757 74.242Q50.913 74.592 50 74.592Q49.087 74.592 48.243 74.242Q47.399 73.893 46.753 73.247Q46.107 72.601 45.758 71.757Q45.408 70.913 45.408 70L45.408 30Q45.408 29.087 45.758 28.243Q46.107 27.399 46.753 26.753Q47.399 26.107 48.243 25.758Q49.087 25.408 50 25.408ZM78.728 43.928L72.656 50L78.728 56.072Q79.036 56.38 79.278 56.742Q79.52 57.104 79.687 57.507Q79.854 57.91 79.939 58.337Q80.024 58.764 80.024 59.2Q80.024 59.636 79.939 60.063Q79.854 60.49 79.687 60.893Q79.52 61.296 79.278 61.658Q79.036 62.02 78.728 62.328Q78.106 62.95 77.293 63.287Q76.48 63.624 75.6 63.624Q74.72 63.624 73.907 63.287Q73.094 62.95 72.472 62.328L63.272 53.128Q62.65 52.506 62.313 51.693Q61.976 50.88 61.976 50Q61.976 49.12 62.313 48.307Q62.65 47.494 63.272 46.872L72.472 37.672Q73.094 37.05 73.907 36.713Q74.72 36.376 75.6 36.376Q76.48 36.376 77.293 36.713Q78.106 37.05 78.728 37.672Q79.036 37.98 79.278 38.342Q79.52 38.704 79.687 39.107Q79.854 39.51 79.939 39.937Q80.024 40.364 80.024 40.8Q80.024 41.236 79.939 41.663Q79.854 42.09 79.687 42.493Q79.52 42.896 79.278 43.258Q79.036 43.62 78.728 43.928ZM36.728 46.872L27.528 37.672Q26.906 37.05 26.093 36.713Q25.28 36.376 24.4 36.376Q23.52 36.376 22.707 36.713Q21.894 37.05 21.272 37.672Q20.964 37.98 20.722 38.342Q20.48 38.704 20.313 39.107Q20.146 39.51 20.061 39.937Q19.976 40.364 19.976 40.8Q19.976 41.236 20.061 41.663Q20.146 42.09 20.313 42.493Q20.48 42.896 20.722 43.258Q20.964 43.62 21.272 43.928L27.344 50L21.272 56.072Q20.964 56.38 20.722 56.742Q20.48 57.104 20.313 57.507Q20.146 57.91 20.061 58.337Q19.976 58.764 19.976 59.2Q19.976 59.636 20.061 60.063Q20.146 60.49 20.313 60.893Q20.48 61.296 20.722 61.658Q20.964 62.02 21.272 62.328Q21.58 62.636 21.942 62.878Q22.304 63.12 22.707 63.287Q23.11 63.454 23.537 63.539Q23.964 63.624 24.4 63.624Q24.836 63.624 25.263 63.539Q25.69 63.454 26.093 63.287Q26.496 63.12 26.858 62.878Q27.22 62.636 27.528 62.328L36.728 53.128Q37.036 52.82 37.278 52.458Q37.52 52.096 37.687 51.693Q37.854 51.29 37.939 50.863Q38.024 50.436 38.024 50Q38.024 49.564 37.939 49.137Q37.854 48.71 37.687 48.307Q37.52 47.904 37.278 47.542Q37.036 47.18 36.728 46.872Z",
    "bounds": [
      19.976,
      25.408,
      80.024,
      74.592
    ]
  }
};

export const COLORS = {
  rest: 'rgba(244,240,232,0.09)',   // cream at 9%: the network at rest
  halo: 'rgba(244,240,232,0.16)',   // dots next to lit ones
  unlit: 'rgba(244,240,232,0.26)',  // the symbol before it lights
  gold: '#F4BB54',                  // value: lit dots, data
  glow: 'rgba(244,187,84,0.8)',
  copper: '#EE9A68',                // Kedo only
};

const reducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function prepare(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const box = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(box.width)), h = Math.max(1, Math.round(box.height));
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

let probe = null;

/**
 * Which lattice cells the symbol covers, and how much (4 x 4 samples per cell).
 * Cells are counted from the canvas origin, so the symbol always sits on the same grid as the rest dots.
 */
export function symbolCells({ pitch, height, center, weight = 'regular' }) {
  const s = SYMBOL[weight] || SYMBOL.regular;
  const path = new Path2D(s.d);
  probe = probe || document.createElement('canvas').getContext('2d');
  const [x0, y0, x1, y1] = s.bounds;
  const sc = height / (y1 - y0);
  const gx = (x0 + x1) / 2, gy = (y0 + y1) / 2;
  const [cx, cy] = center;
  const halfW = ((x1 - x0) / 2) * sc, halfH = height / 2;
  const ss = 4;
  const offs = Array.from({ length: ss }, (_, a) => ((a + 0.5) / ss - 0.5) * pitch);
  const cells = new Map();
  const i0 = Math.max(0, Math.floor((cx - halfW) / pitch) - 1), i1 = Math.ceil((cx + halfW) / pitch) + 1;
  const j0 = Math.max(0, Math.floor((cy - halfH) / pitch) - 1), j1 = Math.ceil((cy + halfH) / pitch) + 1;
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const px = (i + 0.5) * pitch, py = (j + 0.5) * pitch;
      let n = 0;
      for (const ox of offs) for (const oy of offs) {
        if (probe.isPointInPath(path, gx + (px + ox - cx) / sc, gy + (py + oy - cy) / sc)) n++;
      }
      if (n) cells.set(i + ',' + j, { i, j, x: px, y: py, cover: n / (ss * ss) });
    }
  }
  return { cells, cx, halfW };
}

function dots(ctx, pts, r) {
  ctx.beginPath();
  for (const p of pts) { ctx.moveTo(p.x + r, p.y); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); }
  ctx.fill();
}

/**
 * Draw the lattice once.
 * opts.pitch   grid spacing in CSS px (12 on phones, 14 to 16 on bigger screens)
 * opts.symbol  { height, center: [x, y] in CSS px (default: the canvas centre), weight: 'regular' | 'bold' }
 * opts.reveal  0..1: how far the symbol is lit, from its spine outwards (1 = fully lit; -1 = not lit at all)
 * opts.kedo    { x, y, radius }: the copper glow around Kedo, only while he speaks or works
 */
export function drawLattice(canvas, opts = {}) {
  const o = { pitch: 14, dot: 1.1, reveal: 1, scatter: 0, ...opts };
  const { ctx, w, h } = prepare(canvas);
  ctx.clearRect(0, 0, w, h);
  const P = o.pitch;
  const cols = Math.ceil(w / P), rows = Math.ceil(h / P);
  const rest = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) rest.push({ x: (i + 0.5) * P, y: (j + 0.5) * P });
  ctx.fillStyle = COLORS.rest;
  dots(ctx, rest, o.dot);

  if (o.kedo) {
    const { x, y, radius } = o.kedo;
    const haze = ctx.createRadialGradient(x, y, 0, x, y, radius);
    haze.addColorStop(0, 'rgba(238,154,104,0.14)');
    haze.addColorStop(1, 'rgba(238,154,104,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    ctx.fillStyle = COLORS.copper;
    for (const p of rest) {
      const d = Math.hypot(p.x - x, p.y - y) / radius;
      if (d >= 1) continue;
      ctx.globalAlpha = 0.5 * (1 - d) * (1 - d);
      dots(ctx, [p], o.dot * 1.2);
    }
    ctx.globalAlpha = 1;
  }

  if (o.symbol && o.symbol.height) {
    const center = o.symbol.center || [w / 2, h / 2];
    const sym = o._cells || symbolCells({ pitch: P, height: o.symbol.height, center, weight: o.symbol.weight });
    const r = o.symbol.dot || Math.max(1.6, P * 0.19);
    const lit = [], part = [], unlit = [], near = new Map();
    for (const c of sym.cells.values()) {
      const on = o.reveal >= 0 && Math.abs(c.x - sym.cx) <= o.reveal * sym.halfW + 0.01;
      if (!on) { if (c.cover >= 0.2) unlit.push(c); continue; }
      if (c.cover >= 0.5) {
        lit.push(c);
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const k = (c.i + di) + ',' + (c.j + dj), n = sym.cells.get(k);
          if (!n || n.cover < 0.2) near.set(k, { x: (c.i + di + 0.5) * P, y: (c.j + dj + 0.5) * P });
        }
      } else if (c.cover >= 0.2) part.push(c);
    }
    ctx.fillStyle = COLORS.unlit; dots(ctx, unlit, r * 0.72);
    ctx.fillStyle = COLORS.halo; dots(ctx, [...near.values()], r * 0.6);
    ctx.save();
    ctx.shadowColor = COLORS.glow; ctx.shadowBlur = P * 1.1;
    ctx.fillStyle = COLORS.gold; dots(ctx, lit, r);
    ctx.restore();
    for (const c of part) { ctx.globalAlpha = Math.min(1, 0.28 + c.cover); ctx.fillStyle = COLORS.gold; dots(ctx, [c], r); }
    ctx.globalAlpha = 1;
  }
}

/**
 * Mount a lattice that redraws on resize.
 * Returns { update(opts), reveal(ms), destroy() }. reveal() lights the symbol from its spine outwards,
 * for moments when something changes (rewards arriving); with reduced motion it simply shows the lit symbol.
 */
export function mountLattice(canvas, opts = {}) {
  let o = { ...opts }, cache = null, raf = 0;
  const cells = () => {
    if (!o.symbol || !o.symbol.height) return null;
    const box = canvas.getBoundingClientRect();
    const center = o.symbol.center || [box.width / 2, box.height / 2];
    const key = [o.pitch, o.symbol.height, center.join(','), o.symbol.weight].join('|');
    if (!cache || cache.key !== key) cache = { key, value: symbolCells({ pitch: o.pitch || 14, height: o.symbol.height, center, weight: o.symbol.weight }) };
    return cache.value;
  };
  const draw = (extra = {}) => drawLattice(canvas, { ...o, ...extra, _cells: cells() });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => draw()) : null;
  if (ro) ro.observe(canvas);
  draw();
  return {
    update(next) { o = { ...o, ...next }; draw(); },
    reveal(ms = 900) {
      cancelAnimationFrame(raf);
      if (reducedMotion()) { o.reveal = 1; draw(); return Promise.resolve(); }
      return new Promise((done) => {
        const t0 = performance.now();
        const step = (t) => {
          const k = Math.min(1, (t - t0) / ms);
          o.reveal = k === 0 ? -1 : 1 - Math.pow(1 - k, 3);
          draw();
          if (k < 1) raf = requestAnimationFrame(step); else done();
        };
        raf = requestAnimationFrame(step);
      });
    },
    destroy() { cancelAnimationFrame(raf); if (ro) ro.disconnect(); },
  };
}

/**
 * LED bar chart: one column of dots per value, lit from the bottom. Values are whole dots (0..rows).
 * The last column (today) is brightest. Give the canvas role="img" and an aria-label with the real numbers.
 */
export function drawLedBars(canvas, values, opts = {}) {
  const o = { rows: 6, pitch: 10, dot: 2.1, width: 1, gap: 1, ...opts };
  const { ctx, w, h } = prepare(canvas);
  ctx.clearRect(0, 0, w, h);
  values.forEach((v, d) => {
    for (let c = 0; c < o.width; c++) {
      const i = d * (o.width + o.gap) + c;
      for (let j = 0; j < o.rows; j++) {
        const on = o.rows - j <= v;
        ctx.fillStyle = on ? COLORS.gold : 'rgba(244,240,232,0.13)';
        ctx.globalAlpha = on ? (d === values.length - 1 ? 1 : 0.82) : 1;
        dots(ctx, [{ x: (i + 0.5) * o.pitch, y: (j + 0.5) * o.pitch }], o.dot);
      }
    }
  });
  ctx.globalAlpha = 1;
}
