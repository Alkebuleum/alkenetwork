/* ---------- The hero's ALKE melts into liquid gold (owner, 22 Dec 2026) ----------
   The word shimmers like molten metal. Drops swell under its letters, fall into a thin gold
   stream, and on wide screens the stream flows across into the app picture, which warms as
   gold arrives. Scrolling down melts it more: the word breaks into points of light that scatter
   and drift down, like the story's points further down; drops come faster, the stream thickens. Phones: drops fall a short way and fade (no stream over
   the words). Reduced motion: the gold word stays still, nothing drips. */
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function mountMelt() {
  const hero = document.querySelector(".ah"), word = hero && hero.querySelector(".ah-name");
  const cv = hero && hero.querySelector(".sig-hero"), shot = hero && hero.querySelector(".ah-shot .ah-live");
  const phone = shot && shot.querySelector("iframe");
  const tell = (msg) => { try { phone && phone.contentWindow && phone.contentWindow.postMessage(msg, location.origin); } catch (e) { /* not ready */ } };
  if (!word || !cv) return;
  word.classList.add("molten");
  if (RM) return;
  word.style.opacity = "0";   // it forms from points first (below)

  // where the letters' bottoms are: draw the word off screen in the same font and look along its baseline
  const mark = document.createElement("i");
  mark.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
  word.appendChild(mark);
  let feet = [], grains = [], base = 0, left = 0, right = 0, top0 = 0;
  const measure = () => {
    const keep = word.style.transform; word.style.transform = "none";
    const cs = getComputedStyle(word), r = document.createRange();
    r.selectNodeContents(word.firstChild);
    const tr = r.getBoundingClientRect(), hr = hero.getBoundingClientRect();
    base = mark.getBoundingClientRect().top - hr.top; left = tr.left - hr.left; right = tr.right - hr.left;
    top0 = word.getBoundingClientRect().top - hr.top;
    word.style.transform = keep;
    const off = document.createElement("canvas"), w = Math.ceil(tr.width) + 4, h = Math.ceil(parseFloat(cs.fontSize) * 1.3);
    off.width = w; off.height = h;
    const o = off.getContext("2d");
    o.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ("letterSpacing" in o) o.letterSpacing = cs.letterSpacing;
    o.fillText(word.firstChild.textContent, 0, h - 4);
    const row = o.getImageData(0, h - 7, w, 1).data;
    feet = [];
    for (let x = 0; x < w; x += 2) if (row[x * 4 + 3] > 200) feet.push(left + x);
    // the word as points: one every few pixels inside the letters (they take its place as it melts)
    const all = o.getImageData(0, 0, w, h).data, step = parseFloat(cs.fontSize) > 90 ? 2.3 : 1.7;
    grains = [];
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
      if (all[((y | 0) * w + (x | 0)) * 4 + 3] < 140) continue;
      const r1 = Math.random();
      grains.push({ hx: left + x + (Math.random() - 0.5) * step, hy: base - (h - 4 - y) + (Math.random() - 0.5) * step, ox: (Math.random() - 0.5) * 900, oy: (Math.random() - 0.35) * 420, a: Math.PI * (0.1 + 0.8 * Math.random()) * (Math.random() < 0.8 ? 1 : -1), sp: Math.random(), k: r1, gold: Math.random() < 0.9, tone: r1 < 0.16 ? 2 : r1 < 0.62 ? 1 : 0 });
    }
  };

  const cx = cv.getContext("2d");
  const drops = [], flow = [];
  let t0 = -1, reach = 0, dropId = 0, melt = 0, glow = 0, next = 0, last = 0, on = true, stream = null;
  const ease = (x) => x * x * (3 - 2 * x);
  // the stream is a list of points; pathAt(s) walks it by length (0 = under the word, 1 = in the app)
  const pathAt = (s) => {
    const P = stream, d = s * P.len;
    let i = 1; while (i < P.cum.length - 1 && P.cum[i] < d) i++;
    const a = P.pts[i - 1], b = P.pts[i], k = (d - P.cum[i - 1]) / (P.cum[i] - P.cum[i - 1] || 1);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  // a path through the waypoints, with rounded corners
  const route = (way, r) => {
    const pts = [way[0]];
    for (let i = 1; i < way.length - 1; i++) {
      const [px, py] = way[i - 1], [x, y] = way[i], [nx, ny] = way[i + 1];
      const l1 = Math.hypot(x - px, y - py), l2 = Math.hypot(nx - x, ny - y), q = Math.min(r, l1 / 2, l2 / 2);
      const a = [x + (px - x) * q / l1, y + (py - y) * q / l1], c = [x + (nx - x) * q / l2, y + (ny - y) * q / l2];
      for (let t = 0; t <= 1.001; t += 0.1) { const u = 1 - t; pts.push([u * u * a[0] + 2 * u * t * x + t * t * c[0], u * u * a[1] + 2 * u * t * y + t * t * c[1]]); }
    }
    pts.push(way[way.length - 1]);
    return pts;
  };
  const layout = () => {
    measure();
    const hr = hero.getBoundingClientRect(), sr = shot && shot.getBoundingClientRect();
    stream = null;
    if (!sr || !sr.width) return;
    const sx = sr.left - hr.left, sy = sr.top - hr.top, into = sy + sr.height * 0.22;   // the drill card
    let pts, x0 = left + 6, x1, y0;
    if (sx > right + 60) {
      // wide screens: along under the word, then across and down into the app on the right
      y0 = base + 30; x1 = right + 24;
      pts = [[x0, y0], [x1, y0]];
      const x2 = sx + 30;
      for (let t = 0.05; t <= 1.001; t += 0.05) { const u = 1 - t;
        pts.push([u * u * u * x1 + 3 * u * u * t * (x1 + 90) + 3 * u * t * t * (x2 - 70) + t * t * t * x2, u * u * u * y0 + 3 * u * u * t * y0 + 3 * u * t * t * into + t * t * t * into]); }
    } else {
      // phones: from under the word, down behind the words and buttons (faint, they stay readable),
      // into the app at the drill card
      y0 = base + 14; x0 = right - 4; x1 = (left + right) / 2;
      const cxp = sx + sr.width / 2, W2 = hero.clientWidth;
      pts = [[x0, y0], [x1, y0]];
      for (let t = 0.04; t <= 1.001; t += 0.04) { const u = 1 - t;
        pts.push([u * u * u * x1 + 3 * u * u * t * (x1 - 40) + 3 * u * t * t * (W2 * 0.72) + t * t * t * cxp,
                  u * u * u * y0 + 3 * u * u * t * (y0 + 160) + 3 * u * t * t * (into - 260) + t * t * t * into]); }
    }
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const len = cum[cum.length - 1];
    if (sx > right + 60) x1 = right + 10;
    stream = { pts, cum, len, x0, x1, y0, x2: pts[pts.length - 1][0], y2: into, split: Math.abs(x1 - x0) / len,
      wide: sx > right + 60, gx: sx + sr.width / 2, gy: sy + sr.height * 0.3, gr: sr.width * 0.95 };
  };

  function frame(ms) {
    if (!on) return;
    const t = ms / 1000, dt = Math.min(0.05, t - last || 0.016); last = t;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = hero.clientWidth, H = hero.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); layout(); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.globalCompositeOperation = "source-over";
    cx.fillStyle = "rgba(11,14,20,0.32)"; cx.fillRect(0, 0, W, H);   // soft trails, like the story's points
    const m = ease(melt);

    // the further you scroll, the more the word comes apart into points that scatter and drift down
    const dis = ease(Math.max(0, Math.min(1, (m - 0.04) / 0.96)));
    // on load: the points gather into the word (2 s), the gold settles in, then it starts to flow
    if (t0 < 0) t0 = t;
    const age = t - t0, form = ease(Math.min(1, age / 2.2)), solid = ease(Math.max(0, Math.min(1, (age - 1.7) / 0.9)));

    // new drops: faster and bigger as it melts
    if (age > 2.4 && t > next && feet.length) {
      next = t + (2.2 - m * 1.4) * (0.6 + Math.random() * 0.8);
      const x = feet[(Math.random() * feet.length) | 0];
      drops.push({ id: (dropId += 37), x, L: 0, max: stream ? 30 : 34 + m * 70, w: 5 + m * 6 + Math.random() * 3, v: 6 + m * 10, free: false, y: 0, a: 1 });
    }
    // everything is drawn as points of light, like the story further down (src/main.js, Signal)
    cx.globalCompositeOperation = "lighter";
    const dot = (x, y, gold, al) => {
      cx.fillStyle = gold ? `rgba(244,187,85,${al})` : `rgba(174,183,194,${al * 0.45})`;
      const z = gold ? 1.9 : 1.3; cx.fillRect(x - z / 2, y - z / 2, z, z);
    };
    {
      // the word itself is points: amber, gold and pale grains packed into the letters, with a slow
      // shine passing across; they gather on load and scatter as you scroll
      const u = 1 - form, sweep = left - 120 + (((t * 0.11) % 1.4) * (right - left + 240));
      const grain = parseFloat(getComputedStyle(word).fontSize) > 90 ? 2.5 : 1.85;
      cx.globalCompositeOperation = "lighter";   // light adds up, as in the story's points
      for (const g of grains) {
        const d = dis * (24 + 120 * g.sp);
        const wob = 0.25 + 2.6 * dis;
        const x = g.hx + g.ox * u * u + Math.cos(g.a) * d + Math.sin(t * 0.5 + g.k * 6.3) * wob;
        const y = g.hy + g.oy * u * u + Math.sin(g.a) * d * 0.7 + dis * dis * 90 * g.sp + Math.cos(t * 0.4 + g.k * 5.1) * wob * 0.7;
        const shine = Math.exp(-Math.pow((g.hx - sweep) / 70, 2)) * (1 - dis);
        const al = Math.min(1, Math.min(1, age * 2) * (0.78 + 0.22 * g.k + 0.25 * shine) * (1 - 0.3 * dis) * (0.88 + 0.12 * Math.sin(t * 1.3 + g.k * 40)));
        cx.globalAlpha = g.gold ? al * (0.5 + 0.35 * shine) : al * 0.3;   // gold, not white: light adds up less
        cx.fillStyle = g.gold ? "#F4BB55" : "#AEB7C2";
        const z = g.gold ? grain : grain * 0.7;
        cx.fillRect(x - z / 2, y - z / 2, z, z);
      }
      cx.globalAlpha = 1;
      cx.globalCompositeOperation = "lighter";
    }
    // the stream: a band of points flowing along the path, wider and faster as it melts
    if (stream) {
      const want = Math.min(2400, Math.round(stream.len * (stream.wide ? 2 : 1.6)));
      while (flow.length < want) flow.push({ s: Math.random(), off: (Math.random() + Math.random() + Math.random() - 1.5) / 1.5, sp: (16 + Math.random() * 14) / stream.len, gold: Math.random() < 0.85, k: Math.random(), ox: (Math.random() - 0.5) * 110, oy: (Math.random() - 0.5) * 110 });
      if (flow.length > want) flow.length = want;
      // phones: the gold pours down with your scroll. It reaches as far down the page as you have
      // scrolled (a little ahead of it), and only feeds the app once it gets there.
      // computers: the whole stream gathers in place, point by point (no line running out)
      let want2 = age > 2.4 ? 1 : 0;
      if (!stream.wide) {
        const front = base + 40 + scrollY * 1.35;
        let i = 1; while (i < stream.pts.length && stream.pts[i][1] <= front) i++;
        if (i >= stream.pts.length) want2 = age > 2.4 ? 1 : 0;
        else { const a = stream.pts[i - 1], b = stream.pts[i], k = b[1] > a[1] ? (front - a[1]) / (b[1] - a[1]) : 0;
          want2 = Math.min(age > 2.4 ? 1 : 0, (stream.cum[i - 1] + (stream.cum[i] - stream.cum[i - 1]) * Math.max(0, Math.min(1, k))) / stream.len); }
      }
      reach += (want2 - reach) * Math.min(1, dt * (stream.wide ? 20 : 3));
      const full = reach > 0.995 && age > 5;
      for (const f of flow) {
        f.s += f.sp * dt * (1 + m * 0.5);
        if (f.s >= 1) { f.s -= 1; if (full && f.gold && f.k < 0.12) { glow = Math.min(1, glow + 0.04); tell({ alke: "gold", n: 0.01 }); } }
        // each point drifts in from nearby and brightens as it joins (staggered after the word forms;
        // on phones also as the pour reaches it)
        const ap = ease(Math.max(0, Math.min(1, (age - 2.4 - f.k * 1.4) / 1.4))) * ease(Math.max(0, Math.min(1, (reach - f.s) / 0.12 + 0.15)));
        if (ap <= 0.01) continue;
        const sc = (1 - ap) * (1 - ap);
        const [x, y] = pathAt(f.s), [x2, y2] = pathAt(Math.min(1, f.s + 0.002));
        const dx = x2 - x, dy = y2 - y, l = Math.hypot(dx, dy) || 1;
        const band = (stream.wide ? 10 + 4 * Math.sin(f.s * stream.len * 0.02 - t * 0.4) : 8 + 3 * Math.sin(f.s * stream.len * 0.02 - t * 0.4)) * (1 + m * 1.2);
        // the stream wanders like the vein: a slow curve across its path, still at both ends
        const px = f.s * stream.len, env = Math.sqrt(Math.sin(Math.PI * f.s));
        const bend = (stream.wide ? 16 : 14) * env * (0.7 * Math.sin(px * 0.011 + 0.6 + t * 0.12) + 0.3 * Math.sin(px * 0.029 - t * 0.09));
        const o = f.off * band + bend;
        dot(x - (dy / l) * o + f.ox * sc, y + (dx / l) * o + f.oy * sc, f.gold, (0.75 + 0.25 * f.k) * ap * (stream.wide ? 1 : 0.5));
      }
      glow *= 1 - dt * 0.6;
      cx.globalCompositeOperation = "source-over";
      const G = stream, g = cx.createRadialGradient(G.gx, G.gy, 0, G.gx, G.gy, G.gr);
      g.addColorStop(0, `rgba(244,187,85,${((stream.wide || full ? 0.16 : 0.08) + glow * 0.3) * 0.32})`); g.addColorStop(1, "rgba(244,187,85,0)");
      cx.fillStyle = g; cx.fillRect(G.gx - G.gr, G.gy - G.gr, 2 * G.gr, 2 * G.gr);
      cx.globalCompositeOperation = "lighter";
    }
    // the drops, as points: swell from the letter's foot, let go, fall into the stream
    const sag = 0;
    const hash = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i], top = base - 3 + sag;
      if (!d.free) {
        d.L += d.v * dt;
        if (d.L >= d.max) { d.free = true; d.y = top + d.L; d.fall = 40; }
        const n = 14 + Math.round(d.L * 2.2);
        for (let j = 0; j < n; j++) {
          const u = hash(d.id + j, 1), hw = d.w * (1 - 0.55 * u) * 0.8;
          dot(d.x + (hash(d.id + j, 2) * 2 - 1) * hw, top + u * d.L, hash(d.id + j, 3) < 0.9, 0.7 + 0.3 * hash(d.id + j, 4));
        }
      } else {
        d.fall += 260 * dt; d.y += d.fall * dt;
        const end = stream ? stream.y0 : top + d.max + 90 + m * 120;
        if (stream && d.y >= end) { drops.splice(i, 1); continue; }
        if (!stream) d.a -= dt * 1.4;
        if (d.a <= 0 || d.y > H) { drops.splice(i, 1); continue; }
        const r = d.w * 0.6;
        for (let j = 0; j < 16; j++) {
          const a2 = hash(d.id + j, 5) * 6.283, q = Math.sqrt(hash(d.id + j, 6));
          dot(d.x + Math.cos(a2) * r * 0.8 * q, d.y + Math.sin(a2) * r * 1.4 * q, true, d.a);
        }
      }
    }
    cx.globalCompositeOperation = "source-over";
    requestAnimationFrame(frame);
  }

  const onScroll = () => { melt = Math.max(0, Math.min(1, scrollY / (hero.offsetHeight * 0.7))); };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { layout(); });
  onScroll();
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; tell({ alke: "show", on }); if (on && !was) requestAnimationFrame(frame); }).observe(hero);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { layout(); requestAnimationFrame(frame); });
}
