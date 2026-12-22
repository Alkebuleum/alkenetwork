/* ---------- The hero's ALKE melts into liquid gold (owner, 22 Dec 2026) ----------
   The word shimmers like molten metal. Drops swell under its letters, fall into a thin gold
   stream, and on wide screens the stream flows across into the app picture, which warms as
   gold arrives. Scrolling down melts it more: the letters sag and wobble, drops come faster
   and bigger, the stream thickens. Phones: drops fall a short way and fade (no stream over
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

  // the wobble filter the letters melt through (its strength follows the scroll)
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("width", "0"); svg.setAttribute("height", "0"); svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svg.innerHTML = '<filter id="alke-melt" x="-5%" y="-10%" width="110%" height="160%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.06" numOctaves="1" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter>';
  document.body.appendChild(svg);
  const disp = svg.querySelector("feDisplacementMap"), turb = svg.querySelector("feTurbulence");
  word.style.filter = "url(#alke-melt)";

  // where the letters' bottoms are: draw the word off screen in the same font and look along its baseline
  const mark = document.createElement("i");
  mark.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
  word.appendChild(mark);
  let feet = [], base = 0, left = 0, right = 0, top0 = 0;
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
  };

  const cx = cv.getContext("2d");
  const drops = [], flow = [];
  let melt = 0, glow = 0, next = 0, last = 0, on = true, stream = null;
  const ease = (x) => x * x * (3 - 2 * x);
  const pathAt = (s) => {                       // the stream: along under the word, then down into the app
    const P = stream;
    if (s < P.split) { const k = s / P.split; return [P.x0 + (P.x1 - P.x0) * k, P.y0]; }
    const t = (s - P.split) / (1 - P.split), u = 1 - t;
    return [u * u * u * P.x1 + 3 * u * u * t * (P.x1 + 90) + 3 * u * t * t * (P.x2 - 70) + t * t * t * P.x2,
            u * u * u * P.y0 + 3 * u * u * t * P.y0 + 3 * u * t * t * P.y2 + t * t * t * P.y2];
  };
  const layout = () => {
    measure();
    const hr = hero.getBoundingClientRect(), sr = shot && shot.getBoundingClientRect();
    stream = null;
    if (sr && sr.left - hr.left > right + 60) {
      stream = { x0: left + 6, x1: right + 24, y0: base + 30, x2: sr.left - hr.left + 30, y2: sr.top - hr.top + sr.height * 0.22, split: 0.42 };
    }
  };

  function frame(ms) {
    if (!on) return;
    const t = ms / 1000, dt = Math.min(0.05, t - last || 0.016); last = t;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = hero.clientWidth, H = hero.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); layout(); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, W, H);
    const m = ease(melt);

    // the letters sag and wobble more the further you scroll
    disp.setAttribute("scale", (2 + m * 26).toFixed(1));
    turb.setAttribute("baseFrequency", `0.012 ${(0.06 - m * 0.03 + Math.sin(t * 0.7) * 0.004).toFixed(4)}`);
    word.style.transform = `scaleY(${1 + m * 0.14})`;

    // new drops: faster and bigger as it melts
    if (t > next && feet.length) {
      next = t + (1.1 - m * 0.85) * (0.6 + Math.random() * 0.8);
      const x = feet[(Math.random() * feet.length) | 0];
      drops.push({ x, L: 0, max: stream ? 30 : 34 + m * 70, w: 5 + m * 6 + Math.random() * 3, v: 14 + m * 30, free: false, y: 0, a: 1 });
    }
    // the stream and its glow
    if (stream) {
      const lw = 2 + m * 4;
      const line = new Path2D();
      for (let s = 0; s <= 1.0001; s += 0.02) { const [x, y] = pathAt(s); s ? line.lineTo(x, y) : line.moveTo(x, y); }
      cx.lineCap = "round"; cx.lineJoin = "round";
      cx.strokeStyle = "rgba(183,116,29,0.28)"; cx.lineWidth = lw * 4; cx.stroke(line);
      cx.strokeStyle = "rgba(244,187,85,0.9)"; cx.lineWidth = lw; cx.stroke(line);
      cx.strokeStyle = "rgba(255,241,201,0.7)"; cx.lineWidth = Math.max(0.8, lw * 0.3); cx.stroke(line);
      if (flow.length < 26 + m * 30 && Math.random() < 0.5) flow.push({ s: Math.random() * 0.2, v: 0.12 + Math.random() * 0.1 });
      for (let i = flow.length - 1; i >= 0; i--) {
        const f = flow[i]; f.s += f.v * dt * (1 + m);
        if (f.s >= 1) { flow.splice(i, 1); glow = Math.min(1, glow + 0.05); tell({ alke: "gold", n: 0.01 }); continue; }
        const [x, y] = pathAt(f.s);
        cx.fillStyle = "rgba(255,246,214,0.95)"; cx.beginPath(); cx.arc(x, y, lw * 0.55 + 0.6, 0, 6.283); cx.fill();
      }
      glow *= 1 - dt * 0.6;
      const g = cx.createRadialGradient(stream.x2, stream.y2, 0, stream.x2, stream.y2, 220);
      g.addColorStop(0, `rgba(244,187,85,${0.18 + glow * 0.35})`); g.addColorStop(1, "rgba(244,187,85,0)");
      cx.fillStyle = g; cx.fillRect(stream.x2 - 220, stream.y2 - 220, 440, 440);
    }
    // the drops: swell from the letter's foot, let go, fall
    const sag = m * 0.14 * (base - top0);
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i], top = base - 3 + sag;
      if (!d.free) {
        d.L += d.v * dt;
        if (d.L >= d.max) { d.free = true; d.y = top + d.L; d.fall = 40; }
        const r = d.w * 0.55 * (0.5 + 0.5 * Math.min(1, d.L / 14));
        const hy = top + d.L;
        const g = cx.createLinearGradient(0, top, 0, hy + r);
        g.addColorStop(0, "#C98A2E"); g.addColorStop(0.6, "#F4BB55"); g.addColorStop(1, "#FFE6A8");
        cx.fillStyle = g;
        cx.beginPath();
        cx.moveTo(d.x - d.w, top);
        cx.quadraticCurveTo(d.x - r * 0.4, top + d.L * 0.5, d.x - r, hy);
        cx.arc(d.x, hy, r, Math.PI, 0, true);
        cx.quadraticCurveTo(d.x + r * 0.4, top + d.L * 0.5, d.x + d.w, top);
        cx.closePath(); cx.fill();
      } else {
        d.fall += 900 * dt; d.y += d.fall * dt;
        const end = stream ? stream.y0 : top + d.max + 90 + m * 120;
        if (stream && d.y >= end) { drops.splice(i, 1); flow.push({ s: Math.max(0, (d.x - stream.x0) / (stream.x1 - stream.x0)) * stream.split, v: 0.16 }); continue; }
        if (!stream) d.a -= dt * 1.4;
        if (d.a <= 0 || d.y > H) { drops.splice(i, 1); continue; }
        const r = d.w * 0.5;
        cx.fillStyle = `rgba(244,187,85,${d.a})`;
        cx.beginPath(); cx.ellipse(d.x, d.y, r * 0.8, r * 1.25, 0, 0, 6.283); cx.fill();
        cx.fillStyle = `rgba(255,241,201,${d.a * 0.8})`;
        cx.beginPath(); cx.arc(d.x - r * 0.25, d.y - r * 0.35, r * 0.28, 0, 6.283); cx.fill();
      }
    }
    requestAnimationFrame(frame);
  }

  const onScroll = () => { melt = Math.max(0, Math.min(1, scrollY / (hero.offsetHeight * 0.7))); };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { layout(); });
  onScroll();
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; tell({ alke: "show", on }); if (on && !was) requestAnimationFrame(frame); }).observe(hero);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { layout(); requestAnimationFrame(frame); });
}
