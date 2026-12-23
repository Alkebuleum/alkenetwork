/*! kedo-presenter.js v1.0.0 | Kedo, the live presenter | zero dependencies
 *  Draws Kedo on a <canvas> and drives him from text, viseme timelines or live audio.
 *  See README.md for the API and voice-pipeline recipes. */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) define([], factory);
  else if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KedoPresenter = factory();
}(typeof self !== 'undefined' ? self : this, function () {
/* Kedo presenter engine — core. One source for every host (Design boards and kedo-presenter.js).
 * Draws Kedo's head on a <canvas>: a lit slate plate, a glass screen, and a 33 x 33 LED matrix whose
 * features (eyes, mouth) are anti-aliased signed-distance shapes, so they move smoothly between LEDs.
 * Everything is in head units (head = 100 x 100); the rest pose is the logo, exactly.
 */
function createKedoLib() {
  'use strict';
  var VERSION = '1.0.0';

  // ---------------------------------------------------------------- palette & geometry
  var COLORS = { head: '#262E3A', screen: '#0A0E13', led: '#F4F0E8', copper: '#C46A3B', copperGlow: '#EE9A68' };
  var HEAD_R = 40, SMOOTH = 0.6, BEZEL = 10;
  var N = 33;                         // LED matrix (rest pose lands exactly on LED centers)
  var LED_AREA = [12.05, 87.95];      // inside the screen
  var PITCH = (LED_AREA[1] - LED_AREA[0]) / N;
  var STATUS = { x: 75, y: 25, r: 3.2 };

  // ---------------------------------------------------------------- math
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth01(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function now() { return (typeof performance !== 'undefined' ? performance : Date).now(); }
  function makeNoise(seed) {
    var p = [], s = seed || 7;
    for (var i = 0; i < 256; i++) { s = (s * 16807) % 2147483647; p.push(s / 2147483647); }
    return function (x) {
      var i0 = Math.floor(x), f = x - i0, t = f * f * (3 - 2 * f);
      return lerp(p[i0 & 255], p[(i0 + 1) & 255], t) * 2 - 1;
    };
  }

  // Smoothed-corner rounded rectangle (continuous curvature), as an SVG path string.
  function squirclePath(x, y, w, h, r, s) {
    var budget = Math.min(w, h) / 2, p = (1 + s) * r;
    s = Math.min(s, budget / r - 1); p = Math.min(p, budget);
    var arc = 90 * (1 - s), rad = Math.PI / 180;
    var L = Math.sin(arc / 2 * rad) * r * Math.SQRT2;
    var alpha = (90 - arc) / 2, p3p4 = r * Math.tan(alpha / 2 * rad), beta = 45 * s;
    var c = p3p4 * Math.cos(beta * rad), d = c * Math.tan(beta * rad);
    var b = (p - L - c - d) / 3, a = 2 * b;
    function n(v) { return (Math.round(v * 1000) / 1000).toString(); }
    return 'M' + n(x + w - p) + ' ' + n(y) +
      'c' + n(a) + ' 0 ' + n(a + b) + ' 0 ' + n(a + b + c) + ' ' + n(d) +
      'a' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(L) + ' ' + n(L) +
      'c' + n(d) + ' ' + n(c) + ' ' + n(d) + ' ' + n(b + c) + ' ' + n(d) + ' ' + n(a + b + c) +
      'L' + n(x + w) + ' ' + n(y + h - p) +
      'c0 ' + n(a) + ' 0 ' + n(a + b) + ' ' + n(-d) + ' ' + n(a + b + c) +
      'a' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(-L) + ' ' + n(L) +
      'c' + n(-c) + ' ' + n(d) + ' ' + n(-(b + c)) + ' ' + n(d) + ' ' + n(-(a + b + c)) + ' ' + n(d) +
      'L' + n(x + p) + ' ' + n(y + h) +
      'c' + n(-a) + ' 0 ' + n(-(a + b)) + ' 0 ' + n(-(a + b + c)) + ' ' + n(-d) +
      'a' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(-L) + ' ' + n(-L) +
      'c' + n(-d) + ' ' + n(-c) + ' ' + n(-d) + ' ' + n(-(b + c)) + ' ' + n(-d) + ' ' + n(-(a + b + c)) +
      'L' + n(x) + ' ' + n(y + p) +
      'c0 ' + n(-a) + ' 0 ' + n(-(a + b)) + ' ' + n(d) + ' ' + n(-(a + b + c)) +
      'a' + n(r) + ' ' + n(r) + ' 0 0 1 ' + n(L) + ' ' + n(-L) +
      'c' + n(c) + ' ' + n(-d) + ' ' + n(b + c) + ' ' + n(-d) + ' ' + n(a + b + c) + ' ' + n(-d) + 'Z';
  }
  var HEAD_D = squirclePath(0, 0, 100, 100, HEAD_R, SMOOTH);
  var SCREEN_D = squirclePath(BEZEL, BEZEL, 100 - 2 * BEZEL, 100 - 2 * BEZEL, HEAD_R - BEZEL, SMOOTH);
  var SCREEN_PERIMETER = 4 * (100 - 2 * BEZEL) - (8 - 2 * Math.PI) * (HEAD_R - BEZEL) * 0.94;

  // ---------------------------------------------------------------- the face model
  // Each eye is a stroked 3-point polyline A-V-B: a pill when V sits on AB, a chevron when it bends.
  // Params per eye: dx dy (offset from home), h (length), w (stroke), bend (vertex shift, eye-local x),
  // rot (radians), sy (vertical openness). Mouth: x y w (length) open round curve pres (brightness) t (stroke).
  var HOME = { L: 34, R: 66 };
  var NEUTRAL = {
    eyeY: 45.4,
    'L.dx': 0, 'L.dy': 0, 'L.h': 20.5, 'L.w': 8.6, 'L.bend': 0, 'L.rot': 0, 'L.sy': 1,
    'R.dx': 0, 'R.dy': 0, 'R.h': 20.5, 'R.w': 8.6, 'R.bend': 0, 'R.rot': 0, 'R.sy': 1,
    'm.x': 50, 'm.y': 72.2, 'm.w': 12.5, 'm.open': 0, 'm.round': 0, 'm.curve': 0.2, 'm.pres': 0.62, 'm.t': 3.5,
    tilt: 0, nod: 0, turn: 0, edge: 0, status: 0.55, shimmer: 0, glow: 1,
    // brows (Kedo is an older gentleman): presence, height, length, stroke, arch; per side lift and tilt (+ = inner end up)
    'b.pres': 0.9, 'b.y': 27.4, 'b.len': 11.6, 'b.t': 3.3, 'b.arch': 0.85, 'bL.dy': 0, 'bR.dy': 0, 'bL.rot': 0.06, 'bR.rot': 0.06
  };
  var KEYS = Object.keys(NEUTRAL);
  var HALF_PI = Math.PI / 2;

  function sym(o) { // write a symmetric eye pose for both eyes; bendIn > 0 points the vertex toward the center
    var out = {};
    for (var k in o) {
      if (k === 'bendIn') { out['L.bend'] = o[k]; out['R.bend'] = -o[k]; }
      else if (k === 'rotIn') { out['L.rot'] = o[k]; out['R.rot'] = -o[k]; }
      else if (k === 'dxIn') { out['L.dx'] = o[k]; out['R.dx'] = -o[k]; }
      else if (/^(h|w|sy|dy|bend|rot)$/.test(k)) { out['L.' + k] = o[k]; out['R.' + k] = o[k]; }
      else out[k] = o[k];
    }
    return out;
  }
  function merge() { var o = {}; for (var i = 0; i < arguments.length; i++) for (var k in arguments[i]) o[k] = arguments[i][k]; return o; }

  // Poses are absolute values for the params they name; anything unnamed stays neutral.
  var POSES = {
    rest: merge({ eyeY: 50, 'L.h': 23, 'L.w': 8.2, 'R.h': 23, 'R.w': 7.9, 'R.bend': -11.5, 'm.pres': 0, 'm.curve': 0, status: 1, glow: 1, 'b.pres': 0 }),
    idle: {},
    listening: merge(sym({ h: 22, w: 9 }), { 'm.pres': 0.5, 'm.w': 10.5, 'm.curve': 0.14, tilt: 3, status: 1, edge: 0.22, 'bL.dy': -1.3, 'bR.dy': -1.3, 'bL.rot': 0, 'bR.rot': 0 }),
    thinking: merge(sym({ sy: 0.84 }), { 'R.h': 18, 'm.x': 46.8, 'm.w': 8.5, 'm.curve': -0.05, 'm.pres': 0.6, tilt: -4, status: 0.75, 'bL.dy': -3.2, 'bR.dy': 0.9, 'bR.rot': 0.28 }),
    speaking: { 'm.pres': 1, 'm.curve': 0.1, status: 0.55 },
    working: merge(sym({ sy: 0.64, h: 19, w: 8.2, dy: 1.2 }), { 'm.w': 9.5, 'm.curve': 0, 'm.pres': 0.55, status: 1, shimmer: 1, 'bL.dy': 1.4, 'bR.dy': 1.4, 'bL.rot': -0.3, 'bR.rot': -0.3 })
  };
  var EXPRESSIONS = {
    neutral: {},
    happy: merge(sym({ rotIn: HALF_PI, h: 12, bend: -5.4, w: 8.4, dy: -0.6 }), { 'L.rot': HALF_PI, 'R.rot': -HALF_PI, 'L.bend': -5.4, 'R.bend': 5.4, 'm.curve': 1.05, 'm.w': 17.5, 'm.pres': 1, tilt: 4 }),
    delighted: merge(sym({ h: 15.5, w: 8.6 }), { 'L.bend': 8.2, 'R.bend': -8.2, 'm.open': 8, 'm.curve': 1.1, 'm.w': 19, 'm.pres': 1, 'm.round': 0.12, tilt: -3, nod: -3 }),
    wink: { 'R.bend': -11.5, 'R.h': 21, 'R.w': 8.2, 'm.curve': 0.85, 'm.w': 15, 'm.pres': 0.95, tilt: 5 },
    curious: merge({ 'L.h': 25, 'L.w': 9.2, 'R.h': 16, 'R.sy': 0.86, 'm.w': 8, 'm.open': 3.6, 'm.round': 0.9, 'm.curve': 0, 'm.pres': 0.9, tilt: 9 }),
    surprised: merge(sym({ h: 25.5, w: 10.4, dy: -1.6 }), { 'm.w': 12, 'm.open': 12.5, 'm.round': 1, 'm.curve': 0, 'm.pres': 1, nod: -4 }),
    thinking: merge(sym({ sy: 0.82 }), { 'R.h': 17.5, 'm.x': 46.8, 'm.w': 8.5, 'm.curve': -0.08, tilt: -5 }),
    concerned: merge(sym({ rotIn: 0.34, h: 18.5, sy: 0.92, dy: 0.6 }), { 'm.curve': -0.55, 'm.w': 12, 'm.pres': 0.9, tilt: 6, nod: 2 }),
    confused: merge({ 'L.sy': 0.62, 'L.rot': -0.22, 'R.h': 23.5, 'R.rot': 0.12, 'm.curve': -0.35, 'm.x': 52.5, 'm.w': 10, 'm.pres': 0.9, tilt: -8 }),
    focused: merge(sym({ sy: 0.6, h: 19, w: 8.2, dy: 1 }), { 'm.w': 9.5, 'm.curve': 0, 'm.pres': 0.6 }),
    sleepy: merge(sym({ sy: 0.2, dy: 2 }), { 'm.w': 8, 'm.curve': 0.05, 'm.pres': 0.5, nod: 5, glow: 0.8 }),
    determined: merge(sym({ rotIn: -0.28, sy: 0.86 }), { 'm.w': 13.5, 'm.curve': -0.08, 'm.pres': 0.95 })
  };
  var BROWS = {
    happy: { 'bL.dy': -1.6, 'bR.dy': -1.6, 'b.arch': 1.0, 'bL.rot': 0, 'bR.rot': 0 },
    delighted: { 'bL.dy': -2.6, 'bR.dy': -2.6, 'b.arch': 1.2, 'bL.rot': 0.05, 'bR.rot': 0.05 },
    wink: { 'bL.dy': -1.8, 'bR.dy': 1.6, 'bR.rot': -0.2 },
    curious: { 'bL.dy': -3.8, 'bR.dy': 0.4, 'bR.rot': -0.15 },
    surprised: { 'bL.dy': -5, 'bR.dy': -5, 'b.arch': 1.25, 'bL.rot': 0.1, 'bR.rot': 0.1 },
    thinking: { 'bL.dy': -3.2, 'bR.dy': 0.9, 'bR.rot': 0.28 },
    concerned: { 'bL.dy': -0.8, 'bR.dy': -0.8, 'bL.rot': 0.48, 'bR.rot': 0.48, 'b.arch': 0.3 },
    confused: { 'bL.dy': -3.6, 'bR.dy': 1.3, 'bR.rot': 0.36 },
    focused: { 'bL.dy': 1.7, 'bR.dy': 1.7, 'bL.rot': -0.36, 'bR.rot': -0.36, 'b.arch': 0.2 },
    sleepy: { 'bL.dy': 2.6, 'bR.dy': 2.6, 'bL.rot': -0.2, 'bR.rot': -0.2, 'b.pres': 0.6 },
    determined: { 'bL.dy': 1.3, 'bR.dy': 1.3, 'bL.rot': -0.46, 'bR.rot': -0.46, 'b.arch': 0.15 }
  };
  for (var bk in BROWS) EXPRESSIONS[bk] = merge(EXPRESSIONS[bk], BROWS[bk]);
  // Viseme mouth shapes (Meta/Oculus 15-viseme set): [length w, open, round]
  var VISEMES = {
    sil: [13, 0, 0], PP: [11.5, 0, 0], FF: [14, 2.2, 0], TH: [14, 3.8, 0.1], DD: [15, 4.8, 0.2],
    kk: [14.5, 5.6, 0.2], CH: [11, 6.2, 0.65], SS: [16.5, 2.6, 0], nn: [14, 3.8, 0.2], RR: [11, 5.8, 0.7],
    aa: [16, 11.5, 0.22], E: [19, 6.8, 0.05], ih: [17, 5, 0.1], oh: [11.5, 10.5, 1], ou: [9, 7.5, 1]
  };
  var VISEME_ORDER = ['sil', 'PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'ih', 'oh', 'ou'];
  // Azure Speech viseme IDs (0-21) to the set above.
  var AZURE = ['sil', 'aa', 'aa', 'oh', 'E', 'RR', 'ih', 'ou', 'oh', 'aa', 'oh', 'aa', 'kk', 'RR', 'DD', 'SS', 'CH', 'TH', 'FF', 'DD', 'kk', 'PP'];

  // ---------------------------------------------------------------- text -> visemes (fallback lip-sync)
  var DIGRAPHS = [['tch', 'CH'], ['th', 'TH'], ['sh', 'CH'], ['ch', 'CH'], ['ph', 'FF'], ['wh', 'ou'], ['ng', 'kk'], ['ck', 'kk'], ['qu', 'kk'],
    ['oo', 'ou'], ['ee', 'ih'], ['ea', 'ih'], ['ai', 'E'], ['ay', 'E'], ['oa', 'oh'], ['ow', 'oh'], ['ou', 'aa'], ['oi', 'oh'], ['oy', 'oh'], ['au', 'oh'], ['ie', 'ih']];
  var LETTER = { a: 'aa', e: 'E', i: 'ih', o: 'oh', u: 'ou', y: 'ih', b: 'PP', m: 'PP', p: 'PP', f: 'FF', v: 'FF', t: 'DD', d: 'DD', n: 'nn', l: 'DD',
    k: 'kk', c: 'kk', g: 'kk', q: 'kk', x: 'kk', s: 'SS', z: 'SS', j: 'CH', r: 'RR', w: 'ou', h: 'ih' };
  var VOWEL = { aa: 1, E: 1, ih: 1, oh: 1, ou: 1 };
  function wordToVisemes(word) {
    var w = word.toLowerCase().replace(/[^a-z0-9]/g, ''), out = [], i = 0;
    if (/^\d+$/.test(w)) { for (var d = 0; d < w.length; d++) out.push('aa', 'E'); return out; }
    if (w.length > 3 && /[^aeiou]e$/.test(w)) w = w.slice(0, -1);      // silent e
    while (i < w.length) {
      var hit = null;
      for (var k = 0; k < DIGRAPHS.length; k++) if (w.substr(i, DIGRAPHS[k][0].length) === DIGRAPHS[k][0]) { hit = DIGRAPHS[k]; break; }
      var v = hit ? hit[1] : LETTER[w[i]];
      if (v && out[out.length - 1] !== v) out.push(v);
      i += hit ? hit[0].length : 1;
    }
    return out.length ? out : ['aa'];
  }
  function textToTimeline(text, rate) {
    rate = rate || 1;
    var re = /[A-Za-z0-9'’]+|[.,!?;:—–]/g, m, t = 90, items = [], words = [];
    var chunks = [], cre = /\S+/g, cm;
    while ((cm = cre.exec(text))) chunks.push({ text: cm[0], start: cm.index, end: cm.index + cm[0].length });
    function chunkAt(ci) { for (var q = 0; q < chunks.length; q++) if (ci >= chunks[q].start && ci < chunks[q].end) return q; return -1; }
    while ((m = re.exec(text))) {
      var tok = m[0];
      if (/^[.,!?;:—–]$/.test(tok)) {
        var pause = tok === ',' ? 200 : /[;:—–]/.test(tok) ? 260 : 430;
        items.push({ t: t, dur: pause / rate, v: 'sil' }); t += pause / rate;
        if (/[?!]/.test(tok) && words.length) words[words.length - 1][tok === '?' ? 'question' : 'exclaim'] = true;
        continue;
      }
      var vis = wordToVisemes(tok), start = t, energy = rand(0.85, 1.15);
      for (var k = 0; k < vis.length; k++) {
        var v = vis[k], dur = (VOWEL[v] ? 108 : v === 'PP' || v === 'FF' || v === 'CH' ? 82 : 64) / rate;
        items.push({ t: t, dur: dur, v: v, e: energy, wi: words.length }); t += dur;
      }
      words.push({ text: tok, charIndex: m.index, chunk: chunkAt(m.index), t: start, end: t, stress: tok.length >= 6 || /^[A-Z]{2,}$/.test(tok) });
      items.push({ t: t, dur: 46 / rate, v: 'sil' }); t += 46 / rate;
    }
    return { items: items, words: words, chunks: chunks.map(function (c) { return c.text; }), dur: t + 120 };
  }

  // Character timings (e.g. ElevenLabs 'alignment': characters + start/end seconds) -> viseme list for pushVisemes.
  function fromAlignment(al) {
    var chars = al.characters || al.chars || [], starts = al.character_start_times_seconds || al.starts || [];
    var ends = al.character_end_times_seconds || al.ends || [], out = [], prev = null;
    for (var i = 0; i < chars.length; i++) {
      var ch = String(chars[i]).toLowerCase(), two = ch + String(chars[i + 1] || '').toLowerCase(), v = null, dg = false;
      for (var k = 0; k < DIGRAPHS.length; k++) if (DIGRAPHS[k][0] === two) { v = DIGRAPHS[k][1]; dg = true; break; }
      if (!v) v = LETTER[ch] || (/[\s.,!?;:]/.test(ch) ? 'sil' : null);
      if (v && v !== prev) { out.push({ t: Math.round((starts[i] || 0) * 1000), id: v }); prev = v; }
      if (dg) i++;
    }
    if (ends.length) out.push({ t: Math.round(ends[ends.length - 1] * 1000), id: 'sil' });
    return out;
  }

  // ---------------------------------------------------------------- SDFs (head units)
  function segDist(px, py, ax, ay, bx, by) {
    var vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay;
    var l2 = vx * vx + vy * vy, t = l2 > 1e-9 ? clamp((wx * vx + wy * vy) / l2, 0, 1) : 0;
    var dx = wx - vx * t, dy = wy - vy * t;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function eyeGeom(P, side, gx, gy) {
    var cx = HOME[side] + P[side + '.dx'] + gx, cy = P.eyeY + P[side + '.dy'] + gy;
    var h = P[side + '.h'], rot = P[side + '.rot'], s = Math.sin(rot), c = Math.cos(rot), bend = P[side + '.bend'];
    var sy = clamp(P[side + '.sy'], 0.04, 1.2), w = P[side + '.w'];
    var dil = Math.max(0, 0.62 * PITCH - (w / 2) * sy);   // keep a closed eye at least one LED thick
    return { cx: cx, cy: cy, ax: cx + h / 2 * s, ay: cy - h / 2 * c, bx: cx - h / 2 * s, by: cy + h / 2 * c,
      vx: cx + bend * c, vy: cy + bend * s, r: w / 2, sy: sy, dil: dil };
  }
  function eyeSD(px, py, e) {
    var qy = e.cy + (py - e.cy) / e.sy;
    var d = Math.min(segDist(px, qy, e.ax, e.ay, e.vx, e.vy), segDist(px, qy, e.vx, e.vy, e.bx, e.by)) - e.r;
    return d * (d > 0 ? Math.max(e.sy, 0.35) : e.sy) - e.dil;
  }
  function browGeom(P, side, gx, gy) {
    var sIn = side === 'L' ? 1 : -1, cx = (side === 'L' ? 36.2 : 63.8) + gx * 0.8, y = P['b.y'] + P[side === 'L' ? 'bL.dy' : 'bR.dy'] + gy * 0.8;
    var half = P['b.len'] / 2, rot = P[side === 'L' ? 'bL.rot' : 'bR.rot'];
    var ix = cx + sIn * half, iy = y - rot * half, ox = cx - sIn * half, oy = y + rot * half;
    return { ax: ix, ay: iy, vx: (ix + ox) / 2, vy: (iy + oy) / 2 - P['b.arch'] * 2.2, bx: ox, by: oy, r: P['b.t'] / 2 };
  }
  function browSD(px, py, b) {
    return Math.min(segDist(px, py, b.ax, b.ay, b.vx, b.vy), segDist(px, py, b.vx, b.vy, b.bx, b.by)) - b.r;
  }
  function mouthSD(px, py, M) {
    var x = px - M.x, y = py - M.y, L = Math.max(M.w / 2, 0.3);
    var u = clamp(x / L, -1, 1);
    y -= M.curve * 3.3 * (1 - u * u);
    var hx = L, hy = M.open / 2, r = Math.min(hx, hy);
    var qx = Math.abs(x) - (hx - r), qy = Math.abs(y) - (hy - r);
    var d = Math.sqrt(Math.max(qx, 0) * Math.max(qx, 0) + Math.max(qy, 0) * Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
    if (M.round > 0.001 && hy > 0.05) {
      var ex = x / (hx + 0.001), ey = y / hy;
      d = lerp(d, (Math.sqrt(ex * ex + ey * ey) - 1) * Math.min(hx, hy), M.round);
    }
    return Math.abs(d) - M.t / 2;   // the mouth is always a stroke: a line when closed, an outline when open
  }

  // ---------------------------------------------------------------- springs
  function Spring(x, k, z) { this.x = x; this.v = 0; this.t = x; this.k = k; this.c = 2 * z * Math.sqrt(k); }
  Spring.prototype.step = function (dt) { var a = this.k * (this.t - this.x) - this.c * this.v; this.v += a * dt; this.x += this.v * dt; };
  Spring.prototype.snap = function (v) { this.x = this.t = v; this.v = 0; };
  function springFor(key) {
    if (/^m\./.test(key)) return [1100, 0.92];
    if (/^[LR]\./.test(key) || key === 'eyeY') return [520, 0.8];
    if (key === 'tilt' || key === 'nod' || key === 'turn') return [70, 0.62];
    if (key === 'status' || key === 'glow') return [240, 0.95];
    return [36, 1];
  }

  // ---------------------------------------------------------------- canvas helpers
  var BEAM = { cx: 50, cy: 90 }; // the talking light sits under the bottom edge of the screen (head units)
  function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function drawBeamGlow(ctx, B, color, bezel, screen, blurScale) {
    // Light from beneath the bottom edge of the screen, spilling onto the frame below. Drawn in head units.
    ctx.save();
    ctx.clip(bezel, 'evenodd');                       // only on the frame, never on the glass
    ctx.globalCompositeOperation = 'lighter';
    ctx.save(); ctx.translate(BEAM.cx, BEAM.cy); ctx.scale(B.w, B.h);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, hexA(color, 0.95)); g.addColorStop(0.32, hexA(color, 0.5)); g.addColorStop(0.68, hexA(color, 0.16)); g.addColorStop(1, hexA(color, 0));
    ctx.globalAlpha = B.alpha; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    var r = ctx.createRadialGradient(BEAM.cx, BEAM.cy, 0, BEAM.cx, BEAM.cy, B.w * 0.95); // the glass edge, lit from below
    r.addColorStop(0, hexA(color, 1)); r.addColorStop(0.6, hexA(color, 0.35)); r.addColorStop(1, hexA(color, 0));
    ctx.globalAlpha = B.alpha; ctx.strokeStyle = r; ctx.lineWidth = 1.4; ctx.shadowColor = color; ctx.shadowBlur = B.blur * blurScale;
    ctx.stroke(screen);
    ctx.restore();
  }
  function sprite(size, core, color) {
    var c = document.createElement('canvas'); c.width = c.height = Math.max(2, Math.ceil(size));
    var g = c.getContext('2d'), r = c.width / 2, grd = g.createRadialGradient(r, r, 0, r, r, r);
    grd.addColorStop(0, '#FFFFFF'); grd.addColorStop(core * 0.55, color); grd.addColorStop(core, color);
    grd.addColorStop(Math.min(1, core * 1.35), hexA(color, 0.35)); grd.addColorStop(1, hexA(color, 0));
    g.fillStyle = grd; g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function hexA(hex, a) {
    var h = hex.replace('#', ''); if (h.length === 3) h = h.replace(/./g, function (c) { return c + c; });
    return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
  }
  function shade(hex, k) { // k > 0 lighten, k < 0 darken
    var h = hex.replace('#', ''), out = [];
    for (var i = 0; i < 3; i++) { var v = parseInt(h.slice(i * 2, i * 2 + 2), 16); out.push(Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))); }
    return 'rgb(' + out.join(',') + ')';
  }

  // ================================================================ the presenter
  function Presenter(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.colors = merge(COLORS, opts.colors || {});
    this.headScale = opts.headScale || 0.8;
    this.pixelRatio = opts.pixelRatio || 0;
    this.screenOnly = !!opts.screenOnly;           // draw only the screen, edge to edge (a texture for a 3D head)
    this.manual = !!opts.manual || this.screenOnly; // host calls frame() itself
    this.static = !!opts.static;
    this.reduced = opts.motion === false || opts.motion === 'reduced' ||
      (opts.motion !== true && typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.bargeIn = opts.bargeIn !== false;
    this.features = { mouth: !!opts.mouth, brows: !!opts.brows, beam: opts.beam !== false }; // beam: the talking light under the screen (on by default) // Kedo's face is eyes only; the mouth and brows are optional
    this.useSpeech = opts.speech !== false;
    this.listeners = {};
    this.noise = makeNoise(opts.seed || 11);
    this.sp = {};
    for (var i = 0; i < KEYS.length; i++) { var k = KEYS[i], s = springFor(k); this.sp[k] = new Spring(NEUTRAL[k], s[0], s[1]); }
    this.gaze = { x: new Spring(0, 900, 0.95), y: new Spring(0, 900, 0.95) };
    this.layers = {};                 // name -> {w: Spring(weight), pose, until}
    this.state = opts.rest === false ? 'idle' : 'rest';
    this.setLayer('state', POSES[this.state], 1, true);
    this.blinkT = -1; this.nextBlink = now() + rand(1200, 3500); this.doubleBlink = false;
    this.fix = { x: 0, y: 0, next: now() + rand(600, 1600) };
    this.pointer = null; this.lookTarget = null;
    this.voice = { level: 0, smooth: 0, active: 0, quiet: 0, lastNod: 0, spokeFor: 0 };
    this.speech = null; this.ext = null; this.audio = null;
    this.impulse = { nod: 0 };
    this.t0 = now(); this.last = this.t0; this.running = false; this.visible = true;
    this._resize();
    var self = this;
    if (!this.static && !this.manual) {
      if (typeof ResizeObserver !== 'undefined') { this._ro = new ResizeObserver(function () { self._resize(); }); this._ro.observe(canvas); }
      if (typeof IntersectionObserver !== 'undefined') {
        this._io = new IntersectionObserver(function (es) { self.visible = es[0].isIntersecting; }, { threshold: 0 }); this._io.observe(canvas);
      }
      this._vis = function () { if (!document.hidden) self.last = now(); };
      document.addEventListener('visibilitychange', this._vis);
      this.running = true;
      this._loop = function () { if (!self.running) return; self._raf = requestAnimationFrame(self._loop); self.frame(); };
      this._raf = requestAnimationFrame(this._loop);
    }
  }
  var P_ = Presenter.prototype;

  // ---------------------------------------------------------------- events
  P_.on = function (ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); return this; };
  P_.off = function (ev, fn) { var l = this.listeners[ev] || []; var i = l.indexOf(fn); if (i >= 0) l.splice(i, 1); return this; };
  P_.emit = function (ev, data) { var l = (this.listeners[ev] || []).slice(); for (var i = 0; i < l.length; i++) { try { l[i](data); } catch (e) { if (typeof console !== 'undefined') console.error(e); } } };

  // ---------------------------------------------------------------- layers (state + emotions blend as weights)
  P_.setLayer = function (name, pose, weight, snap) {
    var L = this.layers[name];
    if (!L) L = this.layers[name] = { w: new Spring(0, 90, 1), pose: pose, until: 0 };
    L.pose = pose; L.w.t = weight;
    if (snap) L.w.snap(weight);
  };

  // ---------------------------------------------------------------- public API
  P_.setState = function (name) {
    if (!POSES[name]) throw new Error('Kedo: unknown state "' + name + '"');
    if (name === this.state) return this;
    var prev = this.state; this.state = name;
    if (name !== 'speaking' && this.speech) this.stopSpeaking(true);
    // cross-fade: old state layer fades out while the new one fades in
    this.setLayer('state:' + prev, POSES[prev], 0);
    this.layers['state:' + prev].w.x = this.layers.state.w.x;
    this.setLayer('state', POSES[name], 1);
    this.layers.state.w.x = 0;
    if (prev === 'rest' || name === 'rest') this.blink();
    if (name === 'thinking') this.fix.next = 0;
    this.emit('state', { state: name, previous: prev });
    return this;
  };
  P_.wake = function () { var s = this; this.blink(); setTimeout(function () { s.setState('idle'); s.setEmotion('happy', 0.55, 900); s.nod(-1); }, 90); return this; };
  P_.sleep = function () { this.clearEmotions(); return this.setState('rest'); };
  P_.setEmotion = function (name, intensity, holdMs) {
    if (!EXPRESSIONS[name]) throw new Error('Kedo: unknown emotion "' + name + '"');
    intensity = intensity == null ? 1 : clamp(intensity, 0, 1);
    for (var k in this.layers) if (k.indexOf('emo:') === 0 && k !== 'emo:' + name) this.layers[k].w.t = 0;
    this.setLayer('emo:' + name, EXPRESSIONS[name], intensity);
    this.layers['emo:' + name].until = holdMs ? now() + holdMs : 0;
    this.emit('emotion', { emotion: name, intensity: intensity });
    return this;
  };
  P_.clearEmotions = function () { for (var k in this.layers) if (k.indexOf('emo:') === 0) this.layers[k].w.t = 0; return this; };
  P_.lookAt = function (x, y) { this.lookTarget = x == null ? null : { x: clamp(x, -1, 1), y: clamp(y || 0, -1, 1), t: now() }; return this; };
  P_.lookAtPoint = function (clientX, clientY) {
    var r = this.canvas.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height * 0.48;
    var nx = (clientX - cx) / (r.width * 0.75), ny = (clientY - cy) / (r.height * 0.75);
    this.pointer = { x: clamp(nx, -1, 1), y: clamp(ny, -1, 1), t: now() };
    return this;
  };
  P_.follow = function (x, y) { this.pointer = { x: clamp(x, -1, 1), y: clamp(y, -1, 1), t: now() }; return this; };
  P_.getPose = function () {
    var s = this.sp;
    return { turn: s.turn.x, nod: s.nod.x, tilt: s.tilt.x, breath: this._breath || 0, open: Math.max(0, s['m.open'].x),
      state: this.state, voice: this.voice.smooth, gazeX: this.gaze.x.x, gazeY: this.gaze.y.x, edge: s.edge.x,
      status: s.status.x, speaking: !!this.speech, emotions: Object.keys(this.layers).filter(function (k) { return k.indexOf('emo:') === 0; }).map(function (k) { return k.slice(4); }) };
  };
  P_.settle = function () { // jump straight to the current targets (no animation): for stills and sheets
    for (var n in this.layers) this.layers[n].w.snap(this.layers[n].w.t);
    this._targets(now(), 0.016);
    for (var k in this.sp) this.sp[k].snap(this.sp[k].t);
    this.gaze.x.snap(this.gaze.x.t); this.gaze.y.snap(this.gaze.y.t);
    this._targets(now(), 0.016);
    for (var k2 in this.sp) this.sp[k2].snap(this.sp[k2].t);
    this._beamLv = this._beamTarget();
    return this;
  };
  P_.blink = function (double) { if (this.blinkT < 0) { this.blinkT = now(); this.doubleBlink = !!double; } return this; };
  P_.nod = function (strength) { this.sp.nod.v += 55 * (strength == null ? 1 : strength); return this; };
  P_.shake = function () { var s = this; [1, -1, 0.6].forEach(function (d, i) { setTimeout(function () { s.sp.turn.v += 0.9 * d; }, i * 160); }); return this; };
  P_.setFeatures = function (f) { f = f || {}; if (f.mouth != null) this.features.mouth = !!f.mouth; if (f.brows != null) this.features.brows = !!f.brows; if (f.beam != null) this.features.beam = !!f.beam; return this; }; // { mouth, brows }
  P_.showViseme = function (name) { this.heldViseme = name || null; return this; }; // hold a mouth shape, e.g. 'aa' (null to release)
  P_.setVoiceLevel = function (v) { this.voice.level = clamp(v, 0, 1); return this; };

  P_.speak = function (text, opts) {
    opts = opts || {};
    var self = this;
    this.stopSpeaking(true);
    var tl = textToTimeline(String(text || ''), opts.rate || 1);
    return new Promise(function (resolve) {
      var sp = self.speech = { tl: tl, text: text, t0: now(), resolve: resolve, idx: 0, word: -1, synth: null, started: true, done: false };
      if (self.state !== 'speaking') self.setState('speaking');
      self.speech = sp;
      self.emit('speechstart', { text: text, words: tl.chunks });
      var synth = typeof window !== 'undefined' && window.speechSynthesis;
      if (self.useSpeech && opts.voice !== false && synth && typeof SpeechSynthesisUtterance !== 'undefined' && synth.getVoices().length) {
        try {
          var u = new SpeechSynthesisUtterance(text);
          u.rate = opts.rate || 0.94; u.pitch = opts.pitch || 0.86;
          var v = pickVoice(synth.getVoices(), opts.voiceName); if (v) u.voice = v;
          sp.started = false; sp.synth = u; sp.wait = now();
          u.onstart = function () { sp.started = true; sp.t0 = now(); };
          u.onboundary = function (e) {
            if (e.name && e.name !== 'word') return;
            for (var i = tl.words.length - 1; i >= 0; i--) if (tl.words[i].charIndex <= e.charIndex) { sp.t0 = now() - tl.words[i].t; break; }
          };
          u.onend = function () { self._endSpeech(sp, false); };
          u.onerror = function () { sp.synth = null; sp.started = true; sp.t0 = now(); };
          synth.cancel(); synth.speak(u);
        } catch (e) { sp.synth = null; sp.started = true; }
      }
    });
  };
  P_.pushVisemes = function (list, opts) {
    opts = opts || {};
    var items = [];
    for (var i = 0; i < list.length; i++) {
      var id = list[i].id != null ? list[i].id : list[i].viseme;
      var v = typeof id === 'number' ? AZURE[id] || 'sil' : (VISEMES[id] ? id : 'sil');
      var t = list[i].t != null ? list[i].t : list[i].time;
      var next = i + 1 < list.length ? (list[i + 1].t != null ? list[i + 1].t : list[i + 1].time) : t + 120;
      items.push({ t: t, dur: Math.max(16, next - t), v: v, e: 1 });
    }
    this.stopSpeaking(true);
    var self = this;
    return new Promise(function (resolve) {
      self.setState('speaking');
      self.speech = { tl: { items: items, words: [], dur: items.length ? items[items.length - 1].t + items[items.length - 1].dur + 150 : 0 },
        t0: opts.startAt || now(), resolve: resolve, idx: 0, word: -1, synth: null, started: true, done: false, external: true };
      self.emit('speechstart', { text: '', words: [] });
    });
  };
  P_.connectAudio = function (src, opts) {
    opts = opts || {};
    var AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    var ac = this._ac || (this._ac = new AC());
    if (ac.state === 'suspended' && ac.resume) ac.resume();
    var isStream = typeof MediaStream !== 'undefined' && src instanceof MediaStream;
    var node = isStream ? ac.createMediaStreamSource(src) : ac.createMediaElementSource(src);
    var an = ac.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.5;
    node.connect(an);
    if (!isStream) an.connect(ac.destination);
    var a = this.audio = { an: an, td: new Float32Array(an.fftSize), fd: new Uint8Array(an.frequencyBinCount), role: opts.role || (isStream ? 'user' : 'kedo'), level: 0, cent: 0.5 };
    var self = this;
    return function () { try { node.disconnect(); an.disconnect(); } catch (e) { } if (self.audio === a) self.audio = null; };
  };
  P_.stopSpeaking = function (silent) {
    var sp = this.speech;
    if (!sp) return this;
    if (sp.synth && typeof window !== 'undefined' && window.speechSynthesis) { sp.synth.onend = null; window.speechSynthesis.cancel(); }
    this._endSpeech(sp, true, silent);
    return this;
  };
  P_._endSpeech = function (sp, interrupted, silent) {
    if (sp.done) return;
    sp.done = true;
    if (this.speech === sp) this.speech = null;
    this.emit('speechend', { interrupted: interrupted });
    if (!silent && this.state === 'speaking') this.setState(interrupted ? 'listening' : 'idle');
    sp.resolve({ interrupted: interrupted });
  };
  P_.pause = function () { this.running = false; cancelAnimationFrame(this._raf); return this; };
  P_.resume = function () { if (!this.running && !this.static) { this.running = true; this.last = now(); this._raf = requestAnimationFrame(this._loop); } return this; };
  P_.destroy = function () {
    this.pause(); this.stopSpeaking(true);
    if (this._ro) this._ro.disconnect(); if (this._io) this._io.disconnect();
    if (this._vis) document.removeEventListener('visibilitychange', this._vis);
    if (this._ac && this._ac.close) this._ac.close();
    this.listeners = {};
  };

  function pickVoice(voices, name) {
    if (name) for (var i = 0; i < voices.length; i++) if (voices[i].name === name) return voices[i];
    // Kedo's voice is an older British man: prefer en-GB male voices, then any en-GB voice that isn't a known female one.
    var female = /female|serena|kate|stephanie|martha|fiona|moira|tessa|karen|samantha|victoria|hazel|susan|sonia|libby|maisie|abbi|bella|hollie|olivia|amy|emma|mia/i;
    var male = /daniel|arthur|oliver|malcolm|george|ryan|thomas|alfie|elliot|noah|ethan|uk english male|gb.*male/i;
    var gb = function (v) { return /en[-_]GB/i.test(v.lang); };
    var i2;
    for (i2 = 0; i2 < voices.length; i2++) if (gb(voices[i2]) && male.test(voices[i2].name)) return voices[i2];
    for (i2 = 0; i2 < voices.length; i2++) if (gb(voices[i2]) && !female.test(voices[i2].name)) return voices[i2];
    for (i2 = 0; i2 < voices.length; i2++) if (/^en/i.test(voices[i2].lang) && male.test(voices[i2].name)) return voices[i2];
    for (i2 = 0; i2 < voices.length; i2++) if (gb(voices[i2])) return voices[i2];
    for (i2 = 0; i2 < voices.length; i2++) if (/^en/i.test(voices[i2].lang)) return voices[i2];
    return voices[0];
  }

  // ---------------------------------------------------------------- per-frame behavior
  P_.frame = function (forceT) {
    var t = forceT || now(), dt = Math.min(0.05, Math.max(0.001, (t - this.last) / 1000));
    this.last = t;
    if (!this.visible && !this.static) return;
    var steps = dt > 1 / 55 ? 2 : 1, h = dt / steps;
    this._targets(t, dt);
    for (var s = 0; s < steps; s++) {
      for (var k in this.sp) this.sp[k].step(h);
      this.gaze.x.step(h); this.gaze.y.step(h);
      for (var n in this.layers) this.layers[n].w.step(h);
    }
    this.draw(t);
  };

  P_._targets = function (t, dt) {
    var T = {}, k, i, P = this, R = this.reduced, sec = (t - this.t0) / 1000;
    for (i = 0; i < KEYS.length; i++) T[KEYS[i]] = NEUTRAL[KEYS[i]];
    // expire held emotions; drop dead layers
    for (k in this.layers) {
      var L = this.layers[k];
      if (L.until && t > L.until) { L.w.t = 0; L.until = 0; }
      if (k !== 'state' && L.w.t === 0 && L.w.x < 0.002) { delete this.layers[k]; continue; }
      var w = clamp(L.w.x, 0, 1.2);
      for (var p in L.pose) T[p] += (L.pose[p] - NEUTRAL[p]) * w;
    }
    if (!this.features.brows) T['b.pres'] = 0;
    T.eyeY += 2.3 * clamp(T['b.pres'], 0, 1); T['m.y'] += 1.2 * clamp(T['b.pres'], 0, 1);
    // ---- gaze: pointer > explicit lookAt > autonomous (fixations, saccades, aversion while thinking)
    var gx = 0, gy = 0, st = this.state;
    if (this.pointer && t - this.pointer.t < 2200 && st !== 'thinking') { gx = this.pointer.x; gy = this.pointer.y; }
    else if (this.lookTarget) { gx = this.lookTarget.x; gy = this.lookTarget.y; }
    else {
      if (t > this.fix.next) {
        if (st === 'thinking') { var side = Math.random() < 0.7 ? 1 : -1; this.fix.x = side * rand(0.45, 0.8); this.fix.y = rand(-0.85, -0.5); this.fix.next = t + rand(500, 1100); }
        else if (st === 'working') { this.fix.x = rand(-0.5, 0.5); this.fix.y = rand(0.15, 0.4); this.fix.next = t + rand(350, 800); }
        else if (st === 'speaking' || st === 'listening') { this.fix.x = rand(-0.12, 0.12); this.fix.y = rand(-0.1, 0.06); this.fix.next = t + rand(900, 2200); }
        else if (st === 'rest') { this.fix.x = 0; this.fix.y = 0; this.fix.next = t + 3000; }
        else { var far = Math.random() < 0.3; this.fix.x = far ? rand(-0.85, 0.85) : rand(-0.25, 0.25); this.fix.y = far ? rand(-0.5, 0.45) : rand(-0.15, 0.12); this.fix.next = t + rand(700, far ? 1400 : 2600); }
        if (!R && Math.abs(this.fix.x - this.gaze.x.x) > 0.5 && Math.random() < 0.25) this.blink();
      }
      gx = this.fix.x; gy = this.fix.y;
    }
    if (st === 'rest') { gx = 0; gy = 0; }
    if (R) { gx *= 0.5; gy *= 0.5; }
    this.gaze.x.t = gx; this.gaze.y.t = gy;

    // ---- listening: voice level drives the copper edge, acknowledgements and back-channel nods
    var V = this.voice, lvl = V.level;
    if (this.audio && this.audio.role === 'user') lvl = Math.max(lvl, this.audio.level);
    V.smooth = lerp(V.smooth, lvl, 1 - Math.exp(-dt * 14));
    if (lvl > 0.12) { V.active += dt; V.quiet = 0; } else { V.quiet += dt; }
    if (st === 'listening') {
      T.edge += V.smooth * 0.75;
      T['L.h'] += V.smooth * 1.2; T['R.h'] += V.smooth * 1.2;
      if (V.active > 2.8 && t - V.lastNod > 2600 && lvl < 0.25 && !R) { this.nod(0.45); V.lastNod = t; }
      if (V.active > 0.6 && V.quiet > 0.22 && !V.acked) { V.acked = true; this.nod(0.7); this._ackUntil = t + 380; this.emit('userpause', {}); }
      if (V.quiet > 1.4) { V.active = 0; V.acked = false; }
    } else { V.active = 0; V.acked = false; }
    if (this._ackUntil && t < this._ackUntil) { T['L.sy'] *= 0.78; T['R.sy'] *= 0.78; T['m.curve'] += 0.35; }
    // barge-in: the user talks over Kedo
    if (this.speech && this.bargeIn && lvl > 0.38) { V.over = (V.over || 0) + dt; if (V.over > 0.18) { V.over = 0; this.emit('bargein', {}); this.stopSpeaking(); } }
    else V.over = 0;

    // ---- speech: visemes, co-articulation, emphasis
    var sp = this.speech;
    if (sp) {
      if (!sp.started && t - sp.wait > 1300) { sp.started = true; sp.t0 = t; sp.synth = null; }
      var st0 = sp.started ? t - sp.t0 : 0, items = sp.tl.items, cur = null, nxt = null;
      while (sp.idx > 0 && items[sp.idx].t > st0) sp.idx--;
      while (sp.idx < items.length - 1 && items[sp.idx + 1].t <= st0) sp.idx++;
      cur = items[sp.idx]; nxt = items[sp.idx + 1];
      if (cur && st0 >= cur.t) {
        var f = clamp((st0 - cur.t) / cur.dur, 0, 1), a = VISEMES[cur.v], b = nxt ? VISEMES[nxt.v] : VISEMES.sil;
        var mix = smooth01((f - 0.55) / 0.45) * 0.6, e = cur.e || 1;
        T['m.w'] = lerp(a[0], b[0], mix) + (T['m.w'] - NEUTRAL['m.w']) * 0.35;
        T['m.open'] = lerp(a[1], b[1], mix) * e;
        T['m.round'] = lerp(a[2], b[2], mix);
        T['m.curve'] *= 0.7; T['m.pres'] = 1;
        if (cur.wi != null && cur.wi !== sp.word) {
          sp.word = cur.wi;
          var W = sp.tl.words[cur.wi];
          if (W) {
            this.emit('word', { index: W.chunk, token: cur.wi, word: W.text });
            if (W.stress && !R) { this.nod(0.55); this.sp['bL.dy'].v -= 30; this.sp['bR.dy'].v -= 30; }
            if (W.question) this.setEmotion('curious', 0.5, 900);
          }
        }
      } else { T['m.open'] = 0; }
      if (!sp.synth && sp.started && st0 > sp.tl.dur) this._endSpeech(sp, false);
      else if (sp.synth && sp.started && st0 > sp.tl.dur) { // audio still playing past our estimate: keep talking gently
        var bab = (Math.sin(t / 95) + 1) / 2; T['m.open'] = 1.5 + bab * 4; T['m.w'] = 11 + bab * 2;
        if (st0 > sp.tl.dur + 6000) this.stopSpeaking();
      }
    }
    // ---- audio-driven mouth (Kedo's own TTS audio) and the user's microphone level
    if (this.audio) {
      var A = this.audio; A.an.getFloatTimeDomainData(A.td); A.an.getByteFrequencyData(A.fd);
      var sum = 0; for (i = 0; i < A.td.length; i++) sum += A.td[i] * A.td[i];
      var rms = Math.sqrt(sum / A.td.length), num = 0, den = 0;
      for (i = 2; i < A.fd.length; i++) { num += i * A.fd[i]; den += A.fd[i]; }
      A.level = clamp((rms - 0.012) * 7, 0, 1); A.cent = den ? clamp(num / den / (A.fd.length * 0.25), 0, 1) : 0.5;
      if (A.role === 'kedo' && !sp) {
        if (A.level > 0.04 && this.state !== 'speaking') this.setState('speaking');
        T['m.open'] = A.level * 9; T['m.round'] = clamp(1 - A.cent * 1.6, 0, 1) * 0.8; T['m.w'] = 9 + A.cent * 7; T['m.pres'] = 1;
        if (A.level < 0.02) { this._quietA = (this._quietA || 0) + dt; if (this._quietA > 0.6 && this.state === 'speaking') this.setState('idle'); } else this._quietA = 0;
      }
    }

    // ---- talking light level
    var btg = this._beamTarget(), blv = this._beamLv || 0;
    this._beamLv = blv + (btg - blv) * (1 - Math.exp(-dt * (btg > blv ? 28 : 9)));

    // ---- gaze to features
    var gxu = this.gaze.x.x, gyu = this.gaze.y.x;
    var drift = R ? 0 : 1;
    this._g = { x: gxu * 4.6 + this.noise(sec * 0.9) * 0.35 * drift, y: gyu * 3.3 + this.noise(sec * 0.8 + 40) * 0.3 * drift };
    T['m.x'] += gxu * 2.1; T['m.y'] += gyu * 1.3;
    T.turn += gxu * 7; T.nod += gyu * 4.5;
    // emphasis while speaking: a little energy in the head
    if (this.state === 'speaking' && !R) T.nod += (T['m.open'] || 0) * 0.18;
    // breathing / idle sway
    this._breath = R ? 0 : Math.sin(sec * TAU_BREATH) * (this.state === 'rest' ? 0.35 : 1);
    if (!R) T.tilt += this.noise(sec * 0.23 + 9) * 1.6;
    // thinking: an orbit of copper light rides the screen edge
    if (st === 'thinking') T.edge += 0.55;
    // a held mouth shape (stills and design sheets)
    if (this.heldViseme && VISEMES[this.heldViseme]) { var HV = VISEMES[this.heldViseme]; T['m.w'] = HV[0]; T['m.open'] = HV[1]; T['m.round'] = HV[2]; T['m.pres'] = 1; T['m.curve'] = 0.05; }
    // eyes only: no mouth to move, so the eyes and the copper status light carry his voice
    if (!this.features.mouth) {
      if (st !== 'rest') { T.eyeY += 3.4; T['L.h'] *= 1.06; T['R.h'] *= 1.06; }   // the eyes sit centred, as in the logo
      var talk = (st === 'speaking' || this.heldViseme) ? clamp(T['m.open'] / 10, 0, 1) : 0;
      T['L.h'] += talk * 2.2; T['R.h'] += talk * 2.2; T['L.dy'] -= talk * 0.7; T['R.dy'] -= talk * 0.7;
      T.glow += talk * 0.3; T.status = Math.max(T.status, 0.45 + 0.55 * talk);
      T['m.pres'] = 0;
    }
    for (i = 0; i < KEYS.length; i++) this.sp[KEYS[i]].t = T[KEYS[i]];
  };
  var TAU_BREATH = Math.PI * 2 / 4.4;

  // ---------------------------------------------------------------- blink curve
  P_._blinkAmount = function (t) {
    if (this.blinkT < 0) {
      if (!this.static && t > this.nextBlink && this.state !== 'rest') this.blink(Math.random() < 0.16);
      return 0;
    }
    var e = t - this.blinkT, close = 62, hold = 38, open = 118, total = close + hold + open;
    var v = e < close ? smooth01(e / close) : e < close + hold ? 1 : 1 - smooth01((e - close - hold) / open);
    if (e > total) {
      if (this.doubleBlink) { this.doubleBlink = false; this.blinkT = t + 60; return 0; }
      this.blinkT = -1;
      var base = this.state === 'speaking' ? rand(1800, 4200) : this.state === 'thinking' ? rand(1200, 2600) : rand(2400, 6200);
      this.nextBlink = t + (this.reduced ? base * 1.5 : base);
      return 0;
    }
    return e < 0 ? 0 : v;
  };

  // ---------------------------------------------------------------- rendering
  P_._resize = function () {
    var c = this.canvas, dpr = this.pixelRatio || Math.min(Math.max(typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1, 1.5), 2.5);
    var w = c.clientWidth || c.width || 300, h = c.clientHeight || c.height || 300;
    if (this._w === w && this._h === h && this._dpr === dpr) return;
    this._w = w; this._h = h; this._dpr = dpr;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var S = this.screenOnly ? Math.min(w, h) * 1.25 : Math.min(w, h) * this.headScale;
    this._S = S; this._u = S / 100;
    var pitchPx = PITCH * this._u;
    this._spr = sprite(pitchPx * 1.9 * dpr, 0.62, this.colors.led);
    this._sprC = sprite(STATUS.r * 2.6 * this._u * dpr, 0.6, this.colors.copperGlow);
    // dim panel of LEDs (static layer)
    var pc = this._panel = document.createElement('canvas'), ps = Math.ceil(80 * this._u * dpr);
    pc.width = pc.height = ps;
    var g = pc.getContext('2d'); g.scale(dpr, dpr);
    g.fillStyle = hexA(this.colors.led, 0.055);
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var x = (LED_AREA[0] + PITCH * (i + 0.5) - BEZEL) * this._u, y = (LED_AREA[0] + PITCH * (j + 0.5) - BEZEL) * this._u;
      g.beginPath(); g.arc(x, y, pitchPx * 0.27, 0, Math.PI * 2); g.fill();
    }
    this._glowC = document.createElement('canvas'); this._glowC.width = this._glowC.height = N;
    this._glowS = document.createElement('canvas'); this._glowS.width = this._glowS.height = 11;
    this._img = this._glowC.getContext('2d').createImageData(N, N);
    this._I = new Float32Array(N * N);
    this._head = new Path2D(HEAD_D); this._screen = new Path2D(SCREEN_D); this._bezel = new Path2D(HEAD_D + ' ' + SCREEN_D);
    if (this.static) this.frame(now());
  };

  P_._leds = function (P, blink) {
    var I = this._I, g = this._g || { x: 0, y: 0 }, by = 1 - blink * 0.93;
    var eyes = [];
    ['L', 'R'].forEach(function (s) { var o = {}; for (var k in P) o[k] = P[k]; o[s + '.sy'] = P[s + '.sy'] * by; eyes.push(eyeGeom(o, s, g.x, g.y)); });
    var M = { x: P['m.x'], y: P['m.y'], w: P['m.w'], open: Math.max(0, P['m.open']), round: clamp(P['m.round'], 0, 1), curve: P['m.curve'], t: P['m.t'] };
    var pres = clamp(P['m.pres'], 0, 1), aa = PITCH * 0.78, glow = P.glow;
    var bp = clamp(P['b.pres'], 0, 1), brows = bp > 0.01 ? [browGeom(P, 'L', g.x, g.y), browGeom(P, 'R', g.x, g.y)] : null;
    var sh = clamp(P.shimmer, 0, 1), ph = (now() - this.t0) / 1000 * 2.4;
    var max = 0;
    for (var j = 0; j < N; j++) {
      var y = LED_AREA[0] + PITCH * (j + 0.5);
      for (var i = 0; i < N; i++) {
        var x = LED_AREA[0] + PITCH * (i + 0.5);
        var d = Math.min(eyeSD(x, y, eyes[0]), eyeSD(x, y, eyes[1]));
        var v = clamp(0.5 - d / aa, 0, 1);
        if (pres > 0.01) { var dm = mouthSD(x, y, M); v = Math.max(v, clamp(0.5 - dm / aa, 0, 1) * pres * 0.92); }
        if (brows) { var db = Math.min(browSD(x, y, brows[0]), browSD(x, y, brows[1])); v = Math.max(v, clamp(0.5 - db / aa, 0, 1) * bp * 0.9); }
        if (sh > 0.01) { var wv = Math.sin(ph * 1.3 - y * 0.16); if (wv > 0) v = Math.max(v, Math.pow(wv, 22) * 0.065 * sh); }
        v *= glow; I[j * N + i] = v; if (v > max) max = v;
      }
    }
    return max;
  };

  P_.draw = function (t) {
    if (this.screenOnly) return this._drawScreen(t);
    var ctx = this.ctx, dpr = this._dpr, w = this._w, h = this._h, u = this._u, C = this.colors;
    var P = {}; for (var k in this.sp) P[k] = this.sp[k].x;
    var blink = this._blinkAmount(t);
    this._leds(P, blink);
    var br = this._breath || 0;
    var yaw = P.turn * Math.PI / 180, pitch = P.nod * Math.PI / 180, roll = P.tilt * Math.PI / 180;
    var cx = w / 2, cy = h * 0.47 - br * 0.5 * u, sc = 1 + br * 0.005;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // contact shadow
    var shY = cy + 53 * u, sg = ctx.createRadialGradient(cx, shY, 0, cx, shY, 40 * u);
    sg.addColorStop(0, 'rgba(11,15,20,0.26)'); sg.addColorStop(1, 'rgba(11,15,20,0)');
    ctx.save(); ctx.translate(cx, shY); ctx.scale(1, 0.13); ctx.translate(-cx, -shY);
    ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(cx, shY, 40 * u, 0, Math.PI * 2); ctx.fill(); ctx.restore();

    var sx = Math.cos(yaw) * sc, syv = Math.cos(pitch) * sc;
    var base = function (depth) { // head-space transform for a layer at a given depth (parallax)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.translate(cx, cy); ctx.rotate(roll); ctx.scale(sx * u, syv * u);
      ctx.translate(-50 + Math.sin(yaw) * depth, -50 + Math.sin(pitch) * depth);
    };
    // side of the head (sells the turn)
    base(-4.5);
    ctx.fillStyle = shade(C.head, -0.45); ctx.fill(this._head);
    // plate
    base(0);
    ctx.fillStyle = C.head; ctx.fill(this._head);
    var lg = ctx.createLinearGradient(20 - Math.sin(yaw) * 40, 0 + Math.sin(pitch) * 30, 80 - Math.sin(yaw) * 40, 100 + Math.sin(pitch) * 30);
    lg.addColorStop(0, 'rgba(255,255,255,0.085)'); lg.addColorStop(0.5, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = lg; ctx.fill(this._head);
    ctx.save(); ctx.clip(this._head);
    var rim = ctx.createLinearGradient(0, 0, 0, 40);
    rim.addColorStop(0, 'rgba(255,255,255,0.16)'); rim.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = rim; ctx.lineWidth = 1.4; ctx.stroke(this._head); ctx.restore();
    // screen (recessed)
    base(1.2);
    ctx.fillStyle = C.screen; ctx.fill(this._screen);
    ctx.save(); ctx.clip(this._screen);
    var vg = ctx.createRadialGradient(50, 46, 18, 50, 50, 58);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, 100, 100);
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2.2; ctx.stroke(this._screen);
    // LED layer
    base(2.2);
    ctx.save(); ctx.translate(BEZEL, BEZEL); ctx.scale(1 / (u * dpr), 1 / (u * dpr));
    ctx.drawImage(this._panel, 0, 0); ctx.restore();
    var I = this._I, data = this._img.data, spr = this._spr, half = PITCH * 0.95, size = PITCH * 1.9;
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var v = I[j * N + i], o = (j * N + i) * 4;
      data[o] = 255; data[o + 1] = 222; data[o + 2] = 186; data[o + 3] = Math.round(clamp(v, 0, 1) * 255);
      if (v > 0.015) {
        ctx.globalAlpha = Math.min(1, v);
        ctx.drawImage(spr, LED_AREA[0] + PITCH * (i + 0.5) - half, LED_AREA[0] + PITCH * (j + 0.5) - half, size, size);
      }
    }
    ctx.globalAlpha = 1;
    // bloom: the LED image, blurred by upscaling (two radii), added on top
    var gc = this._glowC.getContext('2d'); gc.putImageData(this._img, 0, 0);
    var gs = this._glowS.getContext('2d'); gs.clearRect(0, 0, 11, 11); gs.imageSmoothingEnabled = true; gs.drawImage(this._glowC, 0, 0, 11, 11);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 0.32 * P.glow; ctx.drawImage(this._glowC, LED_AREA[0] - PITCH * 0.5, LED_AREA[0] - PITCH * 0.5, PITCH * (N + 1), PITCH * (N + 1));
    ctx.globalAlpha = 0.36 * P.glow; ctx.drawImage(this._glowS, LED_AREA[0] - 4, LED_AREA[0] - 4, 76 + 8, 76 + 8);
    ctx.restore();
    // status light (copper)
    var stv = clamp(P.status, 0, 1);
    if (this.state === 'working') stv *= 0.55 + 0.45 * Math.sin(t / 170);
    if (this.state === 'listening') stv = Math.min(1, stv * (0.8 + this.voice.smooth * 0.6));
    if (stv > 0.02) {
      var cs = STATUS.r * 2.6;
      ctx.globalAlpha = stv; ctx.drawImage(this._sprC, STATUS.x - cs / 2, STATUS.y - cs / 2, cs, cs);
      ctx.fillStyle = C.copperGlow; ctx.beginPath(); ctx.arc(STATUS.x, STATUS.y, STATUS.r * 0.82, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore(); // screen clip
    // copper edge light (listening level / thinking orbit)
    base(1.2);
    var edge = clamp(P.edge, 0, 1.4);
    if (edge > 0.02) {
      ctx.save(); ctx.clip(this._screen);
      ctx.strokeStyle = C.copperGlow; ctx.lineJoin = 'round';
      if (this.state === 'thinking') {
        var segLen = SCREEN_PERIMETER * 0.2;
        ctx.setLineDash([segLen, SCREEN_PERIMETER - segLen]);
        ctx.lineDashOffset = -((t / 1000) * 120 % SCREEN_PERIMETER);
        ctx.globalAlpha = Math.min(1, edge); ctx.lineWidth = 2.6; ctx.shadowColor = C.copperGlow; ctx.shadowBlur = 10 * u * dpr / 4;
        ctx.stroke(this._screen); ctx.setLineDash([]);
      } else {
        ctx.globalAlpha = Math.min(1, edge); ctx.lineWidth = 1.2 + edge * 2.4; ctx.shadowColor = C.copperGlow; ctx.shadowBlur = 12 * u * dpr / 4;
        ctx.stroke(this._screen);
      }
      ctx.restore();
    }
    // glass sheen
    base(3.5 - 7);
    ctx.save(); ctx.clip(this._screen);
    var gl = ctx.createLinearGradient(10, 10, 62, 62);
    gl.addColorStop(0, 'rgba(255,255,255,0.075)'); gl.addColorStop(0.42, 'rgba(255,255,255,0.018)'); gl.addColorStop(0.43, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, 100, 100);
    ctx.restore();
    base(0); this._bezelBeam(ctx, t, u, dpr);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
  // The talking light: copper light from beneath the bottom edge of the screen. It swells and dims with his
  // voice, nothing else moves. Off between words and at rest, so the resting face stays the logo.
  P_._beamTarget = function () {
    return (this.features.beam && (this.state === 'speaking' || this.heldViseme)) ? clamp(this.sp['m.open'].x / 10, 0, 1) : 0;
  };
  P_.beamShape = function () {
    var lv = this.features.beam ? (this._beamLv || 0) : 0;
    if (lv < 0.02) return null;
    return { level: lv, alpha: 0.3 + 0.7 * lv, w: 20 + 6 * lv, h: 3 + 5 * lv, blur: 2 + 5 * lv };
  };
  P_._bezelBeam = function (ctx, t, u, dpr) {
    var B = this.beamShape(); if (B) drawBeamGlow(ctx, B, this.colors.copperGlow, this._bezel, this._screen, u * dpr);
  };

  // Screen only: the LED screen edge to edge, no head, no parallax. Used as a live texture on a 3D head.
  P_._drawScreen = function (t) {
    var ctx = this.ctx, dpr = this._dpr, w = this._w, h = this._h, u = this._u, C = this.colors;
    var P = {}; for (var k in this.sp) P[k] = this.sp[k].x;
    this._leds(P, this._blinkAmount(t));
    ctx.setTransform(dpr * u, 0, 0, dpr * u, -BEZEL * u * dpr, -BEZEL * u * dpr);
    ctx.fillStyle = C.screen; ctx.fillRect(BEZEL - 1, BEZEL - 1, 82, 82);
    var vg = ctx.createRadialGradient(50, 46, 20, 50, 50, 60);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vg; ctx.fillRect(BEZEL, BEZEL, 80, 80);
    ctx.save(); ctx.translate(BEZEL, BEZEL); ctx.scale(1 / (u * dpr), 1 / (u * dpr)); ctx.drawImage(this._panel, 0, 0); ctx.restore();
    var I = this._I, data = this._img.data, spr = this._spr, half = PITCH * 0.95, size = PITCH * 1.9;
    for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
      var v = I[j * N + i], o = (j * N + i) * 4;
      data[o] = 255; data[o + 1] = 222; data[o + 2] = 186; data[o + 3] = Math.round(clamp(v, 0, 1) * 255);
      if (v > 0.015) { ctx.globalAlpha = Math.min(1, v); ctx.drawImage(spr, LED_AREA[0] + PITCH * (i + 0.5) - half, LED_AREA[0] + PITCH * (j + 0.5) - half, size, size); }
    }
    ctx.globalAlpha = 1;
    var gc = this._glowC.getContext('2d'); gc.putImageData(this._img, 0, 0);
    var gs = this._glowS.getContext('2d'); gs.clearRect(0, 0, 11, 11); gs.drawImage(this._glowC, 0, 0, 11, 11);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.34 * P.glow; ctx.drawImage(this._glowC, LED_AREA[0] - PITCH * 0.5, LED_AREA[0] - PITCH * 0.5, PITCH * (N + 1), PITCH * (N + 1));
    ctx.globalAlpha = 0.38 * P.glow; ctx.drawImage(this._glowS, LED_AREA[0] - 4, LED_AREA[0] - 4, 84, 84);
    ctx.restore();
    var stv = clamp(P.status, 0, 1);
    if (this.state === 'working') stv *= 0.55 + 0.45 * Math.sin(t / 170);
    if (this.state === 'listening') stv = Math.min(1, stv * (0.8 + this.voice.smooth * 0.6));
    if (stv > 0.02) {
      var cs = STATUS.r * 2.6;
      ctx.globalAlpha = stv; ctx.drawImage(this._sprC, STATUS.x - cs / 2, STATUS.y - cs / 2, cs, cs);
      ctx.fillStyle = C.copperGlow; ctx.beginPath(); ctx.arc(STATUS.x, STATUS.y, STATUS.r * 0.82, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    var edge = clamp(P.edge, 0, 1.4);
    if (edge > 0.02) {
      ctx.save(); ctx.clip(this._screen);
      ctx.strokeStyle = C.copperGlow; ctx.lineJoin = 'round'; ctx.shadowColor = C.copperGlow; ctx.shadowBlur = 6 * u * dpr;
      if (this.state === 'thinking') {
        var segLen = SCREEN_PERIMETER * 0.2;
        ctx.setLineDash([segLen, SCREEN_PERIMETER - segLen]); ctx.lineDashOffset = -((t / 1000) * 120 % SCREEN_PERIMETER);
        ctx.globalAlpha = Math.min(1, edge); ctx.lineWidth = 3; ctx.stroke(this._screen); ctx.setLineDash([]);
      } else { ctx.globalAlpha = Math.min(1, edge); ctx.lineWidth = 1.6 + edge * 2.6; ctx.stroke(this._screen); }
      ctx.restore();
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };

  // ---------------------------------------------------------------- stills (sheets, thumbnails)
  function drawStill(canvas, o) {
    o = o || {};
    var p = new Presenter(canvas, { static: true, rest: o.state === 'rest', colors: o.colors, headScale: o.headScale || 0.84, motion: false, pixelRatio: o.pixelRatio || 2, mouth: o.mouth, brows: o.brows, beam: o.beam });
    if (o.viseme) p.showViseme(o.viseme);
    if (o.state && o.state !== 'rest') p.setState(o.state);
    if (o.expression && o.expression !== 'neutral') p.setEmotion(o.expression, o.intensity == null ? 1 : o.intensity);
    var T = 0;
    p._targets(now(), 0.016);
    for (var n in p.layers) p.layers[n].w.snap(p.layers[n].w.t);
    p._targets(now(), 0.016);
    if (o.edge != null) p.sp.edge.t = o.edge;
    for (var k in p.sp) p.sp[k].snap(p.sp[k].t);
    p.gaze.x.snap(o.gazeX || 0); p.gaze.y.snap(o.gazeY || 0);
    p._g = { x: (o.gazeX || 0) * 4.6, y: (o.gazeY || 0) * 3.3 };
    p._breath = 0;
    p.sp.tilt.snap(o.tilt != null ? o.tilt : p.sp.tilt.t);
    p._beamLv = p._beamTarget();
    p.draw(now());
    return p;
  }

  // ---------------------------------------------------------------- scripted conversations (demos, tests)
  function simulateVoice(p, ms, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var start = now(), syl = 0, env = 0, timer;
      function tick() {
        var e = now() - start;
        if (e > ms || (opts.signal && opts.signal.aborted)) { p.setVoiceLevel(0); clearInterval(timer); resolve(); return; }
        if (e > syl) { syl = e + rand(120, 260); env = rand(0.45, 0.95); }
        env *= 0.86;
        p.setVoiceLevel(clamp(env + rand(0, 0.12), 0, 1));
      }
      timer = setInterval(tick, 33);
    });
  }
  function runScript(p, steps, hooks) {
    hooks = hooks || {};
    var ctl = { aborted: false, stop: function () { ctl.aborted = true; p.stopSpeaking(true); p.setVoiceLevel(0); } };
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    var chain = Promise.resolve();
    steps.forEach(function (s) {
      chain = chain.then(function () {
        if (ctl.aborted) return;
        if (hooks.step) hooks.step(s);
        if (s.wake) { p.wake(); return wait(s.wait || 900); }
        if (s.sleep) { p.sleep(); return wait(s.wait || 600); }
        if (s.state) p.setState(s.state);
        if (s.emotion) p.setEmotion(s.emotion[0], s.emotion[1], s.emotion[2]);
        if (s.user) {
          p.setState('listening');
          if (hooks.caption) hooks.caption({ speaker: 'user', text: s.user });
          return simulateVoice(p, s.ms || 2200, { signal: ctl }).then(function () { return wait(s.after == null ? 260 : s.after); });
        }
        if (s.think) { p.setState('thinking'); return wait(s.think); }
        if (s.work) { p.setState('working'); return wait(s.work); }
        if (s.say) {
          if (hooks.caption) hooks.caption({ speaker: 'kedo', text: s.say });
          var spoken = p.speak(s.say, { voice: s.voice });
          if (s.interrupt) {
            setTimeout(function () {
              if (ctl.aborted) return;
              if (hooks.caption) hooks.caption({ speaker: 'user', text: s.interrupt.user, barge: true });
              simulateVoice(p, s.interrupt.ms || 1600, { signal: ctl });
            }, s.interrupt.after || 1400);
          }
          return spoken.then(function (r) {
            if (r && r.interrupted) { return wait(80).then(function () { return wait((s.interrupt && s.interrupt.ms) || 1600); }); }
            return wait(s.wait == null ? 280 : s.wait);
          });
        }
        if (s.wait) return wait(s.wait);
      });
    });
    ctl.done = chain.then(function () { if (hooks.end && !ctl.aborted) hooks.end(); });
    return ctl;
  }

  return {
    version: VERSION,
    create: function (canvas, opts) {
      if (typeof window !== 'undefined' && window.speechSynthesis && window.speechSynthesis.getVoices) { try { window.speechSynthesis.getVoices(); } catch (e) { } }
      return new Presenter(canvas, opts);
    },
    drawStill: drawStill,
    beamGlow: drawBeamGlow,
    simulateVoice: simulateVoice,
    runScript: runScript,
    textToTimeline: textToTimeline,
    fromAlignment: fromAlignment,
    states: Object.keys(POSES),
    emotions: Object.keys(EXPRESSIONS),
    visemes: VISEME_ORDER.slice(),
    azureVisemes: AZURE.slice(),
    geometry: { headPath: HEAD_D, screenPath: SCREEN_D, matrix: N, pitch: PITCH, status: STATUS },
    colors: COLORS
  };
}

  return createKedoLib();
}));
