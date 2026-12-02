// Draws one ALKÉ brand-kit file on a canvas: ?asset=<name>. tools/brand-kit/render.mjs screenshots it
// (or, for the logo intro, records it). Colours come from src/tokens.css, the lattice from
// src/vendor/lattice.js and Kedo from src/vendor/kedo-presenter.mjs: the same sources as the site.
import "../../src/tokens.css";
import { drawLattice } from "../../src/vendor/lattice.js";
import KedoPresenter from "../../src/vendor/kedo-presenter.mjs";

const css = getComputedStyle(document.documentElement);
const T = (name) => css.getPropertyValue(name).trim();
const INK = T("--alke-ink"), CREAM = T("--alke-cream"), HAZE = T("--alke-haze"), MIST = T("--alke-mist"), FOG = T("--alke-fog");
const GOLD = T("--alke-gold"), PAPER = T("--alke-paper");
const COPPER_L = T("--kedo-copper-light");
const SANS = '"Space Grotesk", sans-serif', MONO = '"IBM Plex Mono", monospace';

const stage = document.getElementById("stage");
const img = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

function canvas(w, h) {
  stage.style.width = w + "px"; stage.style.height = h + "px";
  const c = document.createElement("canvas");
  c.style.cssText = `display:block;width:${w}px;height:${h}px`;
  c.width = w; c.height = h;
  stage.append(c);
  return c;
}
const ctx2 = (c) => { const x = c.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); return x; };

function text(x, str, px, py, { font, color, spacing = 0, align = "left", base = "alphabetic" }) {
  x.font = font; x.fillStyle = color; x.letterSpacing = spacing + "px"; x.textAlign = align; x.textBaseline = base;
  x.fillText(str, px, py);
  x.letterSpacing = "0px";
}
function measure(x, str, font, spacing = 0) { x.font = font; x.letterSpacing = spacing + "px"; const w = x.measureText(str).width; x.letterSpacing = "0px"; return w; }

/* The lockup: the mark, then live "ALKÉ NETWORK" (600, 0.1em). Text ≈ 0.41 × mark, gap ≈ 0.35 × mark. */
async function lockup(x, left, cy, size, onDark, alpha = 1) {
  const mark = await img(onDark ? "/logo/alke-mark-on-dark.svg" : "/logo/alke-mark.svg");
  x.globalAlpha = alpha;
  x.drawImage(mark, left, cy - size / 2, size, size);
  const fs = size * 0.41;
  text(x, "ALKÉ NETWORK", left + size * 1.35, cy, { font: `600 ${fs}px ${SANS}`, color: onDark ? CREAM : INK, spacing: fs * 0.1, base: "middle" });
  x.globalAlpha = 1;
  return size * 1.35 + measure(x, "ALKÉ NETWORK", `600 ${fs}px ${SANS}`, fs * 0.1);
}
function eyebrow(x, str, left, y, px, color = MIST) {
  x.fillStyle = GOLD; x.fillRect(left, y - px * 0.78, px * 0.7, px * 0.7);
  text(x, str.toUpperCase(), left + px * 1.45, y, { font: `500 ${px}px ${MONO}`, color, spacing: px * 0.12 });
}
function lattice(c, pitch, symbol, reveal = 1) {
  drawLattice(c, { pitch, dot: pitch * 0.08, reveal, symbol: symbol && { ...symbol, weight: symbol.height < 200 ? "bold" : "regular" } });
  // drawLattice clears the canvas: put the ink ground back behind the dots.
  const x = ctx2(c);
  x.globalCompositeOperation = "destination-over"; x.fillStyle = INK; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = "source-over";
}

const A = {};

/* 01 logos (PNG renders of the kit's SVGs; the SVGs themselves are copied as they are) */
for (const [name, file] of [["alke-mark", "alke-mark"], ["alke-mark-on-dark", "alke-mark-on-dark"], ["alke-app-icon", "alke-app-icon"]]) {
  A[name] = async () => { const c = canvas(1024, 1024); ctx2(c).drawImage(await img(`/logo/${file}.svg`), 0, 0, 1024, 1024); };
}
A["alke-lockup-dark-bg"] = async () => { const c = canvas(1600, 320); await lockup(ctx2(c), 60, 160, 200, true); };
A["alke-lockup-light-bg"] = async () => { const c = canvas(1600, 320); await lockup(ctx2(c), 60, 160, 200, false); };

/* 03 colours */
A["alke-colours"] = async () => {
  const c = canvas(1920, 1080), x = ctx2(c);
  x.fillStyle = INK; x.fillRect(0, 0, 1920, 1080);
  eyebrow(x, "ALKÉ Network · colours", 120, 150, 22);
  const rows = [
    [["Ink", "--alke-ink", "Ground"], ["Slate", "--alke-slate", "Chips, Kedo's head"], ["Cream", "--alke-cream", "Main text"], ["Haze", "--alke-haze", "Secondary text"], ["Mist", "--alke-mist", "Labels, nav"], ["Fog", "--alke-fog", "Fine print"]],
    [["Gold", "--alke-gold", "Value, main action"], ["Gold light", "--alke-gold-light", "Hover, focus"], ["Gold deep", "--alke-gold-deep", "Gold text on paper"], ["Copper light", "--kedo-copper-light", "Kedo only, on dark"], ["Copper", "--kedo-copper", "Kedo only, on light"], ["Paper", "--alke-paper", "Reading pages"]],
  ];
  rows.forEach((row, r) => row.forEach(([n, v, use], i) => {
    const left = 120 + i * 284, top = 220 + r * 400;
    x.fillStyle = T(v); x.beginPath(); x.roundRect(left, top, 250, 200, 12); x.fill();
    x.strokeStyle = "rgba(244,240,232,0.12)"; x.lineWidth = 2; x.stroke();
    text(x, n, left, top + 248, { font: `600 30px ${SANS}`, color: CREAM });
    text(x, T(v).toUpperCase(), left, top + 288, { font: `500 22px ${MONO}`, color: MIST });
    text(x, use, left, top + 322, { font: `400 22px ${SANS}`, color: FOG });
  }));
  text(x, "Gold marks what belongs to people. Copper marks Kedo and nothing else. No violet.", 120, 1010, { font: `400 26px ${SANS}`, color: HAZE });
};

/* 04 backgrounds */
const BG = { "16x9": [1920, 1080], "9x16": [1080, 1920] };
for (const [r, [w, h]] of Object.entries(BG)) {
  A[`alke-bg-lattice-${r}`] = async () => { const c = canvas(w, h); ctx2(c).fillStyle = INK; ctx2(c).fillRect(0, 0, w, h); lattice(c, 20); };
  A[`alke-bg-lattice-symbol-${r}`] = async () => {
    const c = canvas(w, h); const x = ctx2(c); x.fillStyle = INK; x.fillRect(0, 0, w, h);
    lattice(c, 20, w > h ? { height: 560, center: [w * 0.72, h / 2] } : { height: 520, center: [w / 2, h * 0.3] });
  };
  A[`alke-bg-paper-${r}`] = async () => { const c = canvas(w, h); const x = ctx2(c); x.fillStyle = PAPER; x.fillRect(0, 0, w, h); };
}

/* 05 end cards and 06 logo intro share one layout. t: 0..1 for the intro's light-up and fade. */
async function endCard(c, w, h, { reveal = 1, fade = 1 } = {}) {
  const x = ctx2(c);
  x.fillStyle = INK; x.fillRect(0, 0, w, h);
  const land = w > h;
  lattice(c, 20, land ? { height: 520, center: [w * 0.73, h * 0.47] } : { height: 420, center: [w / 2, h * 0.27] }, reveal);
  x.globalAlpha = fade;
  const left = land ? 140 : 100, top = land ? 330 : h * 0.5;
  await lockup(x, left, top, land ? 72 : 80, true, fade);
  x.globalAlpha = fade;
  const hs = land ? 96 : 104;
  text(x, "The Next", left, top + 80 + hs, { font: `600 ${hs}px ${SANS}`, color: CREAM, spacing: -hs * 0.03 });
  text(x, "Billion Network.", left, top + 80 + hs * 1.98, { font: `600 ${hs}px ${SANS}`, color: CREAM, spacing: -hs * 0.03 });
  text(x, "Join free at alke.network", left, top + 140 + hs * 2.6, { font: `400 ${land ? 36 : 40}px ${SANS}`, color: HAZE });
  x.globalAlpha = 1;
}
for (const [r, [w, h]] of Object.entries(BG)) {
  A[`alke-end-card-${r}`] = async () => { const c = canvas(w, h); await endCard(c, w, h); };
  // The logo intro, 3.5 s: the lattice at rest, the symbol lights from its spine outwards, then the words.
  A[`alke-logo-intro-${r}`] = async () => {
    const c = canvas(w, h);
    await endCard(c, w, h, { reveal: -1, fade: 0 });
    window.record = async () => {
      const type = ["video/mp4;codecs=avc1.640028", "video/mp4", "video/webm;codecs=vp9"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 12e6 });
      const parts = []; rec.ondataavailable = (e) => parts.push(e.data);
      const stopped = new Promise((ok) => (rec.onstop = ok));
      rec.start();
      const t0 = performance.now(), D = 3500;
      await new Promise((done) => {
        const step = async () => {
          const t = performance.now() - t0;
          const k = Math.min(1, Math.max(0, (t - 300) / 1100));
          const f = Math.min(1, Math.max(0, (t - 1500) / 700));
          await endCard(c, w, h, { reveal: k === 0 ? -1 : 1 - Math.pow(1 - k, 3), fade: f });
          if (t < D) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
      });
      rec.stop(); await stopped;
      const blob = new Blob(parts, { type });
      const buf = new Uint8Array(await blob.arrayBuffer());
      let s = ""; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return { type, data: btoa(s) };
    };
  };
}

/* 07 Kedo: stills from his engine, transparent */
const KEDO = [["rest", { state: "rest" }], ["speaking", { state: "speaking", viseme: "E" }], ["listening", { state: "listening" }], ["thinking", { state: "thinking" }], ["working", { state: "working" }]];
for (const e of KedoPresenter.emotions) if (e !== "neutral") KEDO.push([e, { state: "idle", expression: e, intensity: 0.8 }]);
for (const [name, o] of KEDO) A[`kedo-${name}`] = async () => { const c = canvas(1024, 1024); KedoPresenter.drawStill(c, { ...o, headScale: 0.9, pixelRatio: 1 }); };
A["kedo-mark"] = async () => { const c = canvas(1024, 1024); ctx2(c).drawImage(await img("/kedo/kedo-mark.svg"), 0, 0, 1024, 1024); };
A["kedo-card"] = async () => {
  const c = canvas(1200, 360), x = ctx2(c);
  x.fillStyle = INK; x.beginPath(); x.roundRect(20, 20, 1160, 320, 24); x.fill();
  x.strokeStyle = "rgba(244,240,232,0.12)"; x.lineWidth = 2; x.stroke();
  x.fillStyle = COPPER_L; x.fillRect(20, 44, 6, 272);
  const face = document.createElement("canvas"); face.width = face.height = 240;
  KedoPresenter.drawStill(face, { state: "speaking", viseme: "E", headScale: 0.9, pixelRatio: 1 });
  x.drawImage(face, 60, 60);
  text(x, "KEDO · AI OPERATOR", 340, 150, { font: `500 26px ${MONO}`, color: COPPER_L, spacing: 2.6 });
  text(x, "Hello, I'm Kedo. I run ALKÉ day to day,", 340, 210, { font: `400 40px ${SANS}`, color: CREAM });
  text(x, "in the open.", 340, 262, { font: `400 40px ${SANS}`, color: CREAM });
};

/* The brand sheet, 1920 × 1080 */
A["ALKE-brand-sheet"] = async () => {
  const c = canvas(1920, 1080), x = ctx2(c);
  x.fillStyle = INK; x.fillRect(0, 0, 1920, 1080);
  lattice(c, 20, { height: 380, center: [1500, 330] });
  await lockup(x, 120, 140, 64, true);
  eyebrow(x, "Built for the quantum era", 120, 290, 22);
  text(x, "The Next", 120, 400, { font: `600 104px ${SANS}`, color: CREAM, spacing: -3 });
  text(x, "Billion Network.", 120, 502, { font: `600 104px ${SANS}`, color: CREAM, spacing: -3 });
  const sw = [["Ink", "--alke-ink"], ["Cream", "--alke-cream"], ["Mist", "--alke-mist"], ["Gold", "--alke-gold"], ["Copper", "--kedo-copper-light"], ["Slate", "--alke-slate"]];
  sw.forEach(([n, v], i) => {
    const l = 120 + i * 150;
    x.fillStyle = T(v); x.beginPath(); x.roundRect(l, 620, 130, 100, 12); x.fill();
    x.strokeStyle = "rgba(244,240,232,0.16)"; x.lineWidth = 2; x.stroke();
    text(x, n, l, 756, { font: `600 22px ${SANS}`, color: CREAM });
    text(x, T(v).toUpperCase(), l, 786, { font: `500 18px ${MONO}`, color: FOG });
  });
  text(x, "Aa", 1080, 720, { font: `600 120px ${SANS}`, color: CREAM });
  text(x, "Space Grotesk for words", 1250, 668, { font: `500 30px ${SANS}`, color: CREAM });
  text(x, "IBM Plex Mono for numbers and labels", 1250, 716, { font: `400 24px ${MONO}`, color: HAZE });
  x.strokeStyle = "rgba(244,240,232,0.12)"; x.beginPath(); x.moveTo(120, 860); x.lineTo(1800, 860); x.stroke();
  const rules = ["Gold marks what belongs to people.", "Copper marks Kedo, labelled as an AI.", "The lattice: cream at rest, gold where value moves."];
  rules.forEach((r, i) => text(x, r, 120 + i * 540, 930, { font: `400 24px ${SANS}`, color: HAZE }));
  text(x, "alke.network/brand", 1800, 1010, { font: `400 22px ${MONO}`, color: FOG, align: "right" });
};

/* Invite preview card (public/og/join.png), 1200 × 630, in the kit's social layout */
A["og-join"] = async () => {
  const c = canvas(1200, 630), x = ctx2(c);
  x.fillStyle = INK; x.fillRect(0, 0, 1200, 630);
  lattice(c, 12, { height: 360, center: [910, 318] });
  await lockup(x, 64, 86, 52, true);
  eyebrow(x, "You're invited", 64, 280, 17);
  text(x, "Drill ALKE", 64, 380, { font: `600 84px ${SANS}`, color: CREAM, spacing: -2.5 });
  text(x, "for free.", 64, 464, { font: `600 84px ${SANS}`, color: CREAM, spacing: -2.5 });
  text(x, "alke.network", 64, 574, { font: `400 18px ${MONO}`, color: MIST });
};

const name = new URLSearchParams(location.search).get("asset");
window.assets = Object.keys(A);
document.fonts.load(`600 20px ${SANS}`).then(() => Promise.all([document.fonts.load(`500 20px ${MONO}`), document.fonts.load(`400 20px ${MONO}`), document.fonts.load(`400 20px ${SANS}`)]))
  .then(() => (name && A[name] ? A[name]() : null))
  .then(() => { window.ready = true; }, (e) => { window.ready = "error: " + e; });
