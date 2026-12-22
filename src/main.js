import "./tokens.css";
import "./site.css";
import { mountLattice, symbolCells } from "./vendor/lattice.js";
import { setupMenu } from "./menu.js";
import { mountKedo } from "./kedo-face.js";

/* ============ ALKÉ Network site ============
   alke.network is the welcome page for the ALKÉ web app. A visitor enters
   their email here and goes straight into the app's sign-up, with the email
   and any invite code carried over so the app doesn't ask for them again. */

const APP = (import.meta.env.VITE_APP_URL || "https://app.alke.network").replace(/\/$/, "");
const INVITE_KEY = "alke.invite";
const RM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

/* ---------- Invites ----------
   Members share alke.network/join/CODE (older links: ?invite=CODE or ?ref=CODE).
   The code is kept for this visit and handed to the app with the email. */
const normInvite = (s) => String(s || "").trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
const store = {
  get() { try { return sessionStorage.getItem(INVITE_KEY) || ""; } catch { return ""; } },
  set(v) { try { sessionStorage.setItem(INVITE_KEY, v); } catch { /* private mode: kept in memory below */ } },
};
let invite = store.get();
// The inviter's first name, when their link carries it (n=, added by the app): shown, never trusted.
const INVITER_KEY = "alke.inviter";
const normName = (s) => String(s || "").trim().split(/\s+/)[0].replace(/[^\p{L}\p{M}'-]/gu, "").slice(0, 20);
let inviter = (() => { try { return sessionStorage.getItem(INVITER_KEY) || ""; } catch { return ""; } })();
{
  const path = /^\/join\/([^/?#]+)/i.exec(location.pathname);
  const q = new URLSearchParams(location.search);
  const code = normInvite(path ? decodeURIComponent(path[1]) : q.get("invite") || q.get("ref"));
  if (code) {
    invite = code;
    store.set(code);
    inviter = normName(q.get("n"));
    try { sessionStorage.setItem(INVITER_KEY, inviter); } catch { /* private mode */ }
    q.delete("invite");
    q.delete("ref");
    q.delete("n");
    const rest = q.toString();
    history.replaceState(null, "", "/" + (rest ? "?" + rest : "") + location.hash);
  } else if (location.pathname !== "/") {
    history.replaceState(null, "", "/" + location.search + location.hash);
  }
}
if (invite) {
  document.querySelectorAll(".invited").forEach((p) => {
    p.textContent = "You've been invited. Your invite goes with you when you sign up.";
    p.hidden = false;
  });
}

/* ---------- Get the app (owner, 20 Dec 2026) ----------
   The hero shows phones the app for their own phone first (gold), the other store
   and the web as links; computers get a QR code and the web sign-up. An invite goes
   with every path, so the app shows who invited them at sign-up:
     Android  the Play link's referrer "ref=CODE" (Play install referrer)
     iPhone   "alke-ref:CODE" on the clipboard, then the App Store (read once)
     has it   nuru://join?ref=CODE opens the app with the code
     web      the email form hands the code to app.alke.network (below) */
const PLAY = "https://play.google.com/store/apps/details?id=com.alkebuleum.nuru";
const APP_STORE = "https://apps.apple.com/us/app/nuru-web3-intelligence/id6776738107";
const ua = navigator.userAgent || "";
const onAndroid = /Android/i.test(ua);
const onIphone = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const playUrl = PLAY + (invite ? "&referrer=" + encodeURIComponent("ref=" + invite) : "");
const toAppStore = (e) => {
  if (!invite || !navigator.clipboard) return; // the plain link does it
  e.preventDefault();
  const go = () => { location.href = APP_STORE; };
  navigator.clipboard.writeText("alke-ref:" + invite).then(go, go);
};
const asPlay = (a) => { if (a) a.href = playUrl; };
const asIos = (a) => { if (a) { a.href = APP_STORE; a.addEventListener("click", toAppStore); } };
const byId = (id) => document.getElementById(id);
asPlay(byId("joinPlay"));
asIos(byId("joinIos"));
// The web way in: the app's sign-up, with the invite kept for the profile step (?invite=).
const webUrl = APP + "/sign-up" + (invite ? "?invite=" + encodeURIComponent(invite) : "");
["getWeb", "startWeb"].forEach((id) => { const a = byId(id); if (a) a.href = webUrl; });
{
  const mine = byId("getMine"), other = byId("getOther");
  if (onIphone && mine && other) {
    asIos(mine);
    mine.querySelector("span").textContent = "Download on the App Store";
    mine.querySelector("svg").outerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2 1.6-3 1.7-3-1-1.4-2.4-1.6-2.9-1.6-1.2-.1-2.4.7-3 .7-.6 0-1.6-.7-2.6-.7-1.3 0-2.6.8-3.3 2-1.4 2.4-.4 6 1 8 .7 1 1.5 2 2.5 2s1.4-.6 2.6-.6 1.5.6 2.6.6 1.8-1 2.4-2c.8-1.1 1.1-2.2 1.1-2.3 0 0-2.1-.8-2.1-3.1zM14.5 6.6c.5-.7.9-1.6.8-2.6-.8 0-1.8.5-2.4 1.2-.5.6-1 1.6-.8 2.5.9.1 1.8-.4 2.4-1.1z"/></svg>';
    asPlay(other);
    other.textContent = "On Android? Google Play";
  } else {
    asPlay(mine);
    asIos(other);
  }
  // "Ama invited you", with her letter; without a name, a plain line. Text only, never HTML from the link.
  if (invite) {
    document.querySelectorAll(".ah-invited").forEach((p) => {
      const who = p.querySelector(".ah-who"), av = p.querySelector(".ah-av");
      if (inviter) {
        av.textContent = inviter[0].toUpperCase();
        const b = document.createElement("b");
        b.textContent = inviter;
        who.replaceChildren(b, " invited you");
      }
      p.hidden = false;
    });
    document.querySelectorAll(".ah-note").forEach((n) => {
      n.textContent = (inviter ? inviter + "'s invite" : "Your invite") + " goes with you: the app shows it when you sign up.";
      n.hidden = false;
    });
  }
}

/* Live global activity stays hidden until we switch it on (VITE_SHOW_LIVE=1). */
if (import.meta.env.VITE_SHOW_LIVE === "1") document.getElementById("live")?.removeAttribute("hidden");

/* ---------- Returning members ----------
   While a member is signed in on the app, it sets alke_member (first name
   only, no email or token) on .alke.network. Then the join forms turn into
   "Welcome back" with one tap into the app, Log in says Open app, and the
   header's Open ALKÉ goes to the app instead of its sign-in. "Not you?"
   brings the form back. Without the cookie, the last email typed on this
   device is filled in, so nobody types it twice. */
const LAST_EMAIL = "alke.lastEmail";
const memberName = (() => {
  const m = document.cookie.match(/(?:^|;\s*)alke_member=([^;]*)/);
  if (!m) return "";
  try { return decodeURIComponent(m[1]).trim() || "Alker"; } catch { return "Alker"; }
})();
const lastEmail = { get() { try { return localStorage.getItem(LAST_EMAIL) || ""; } catch { return ""; } }, set(v) { try { localStorage.setItem(LAST_EMAIL, v); } catch { /* private mode */ } } };

if (memberName) {
  document.querySelectorAll("a[data-app-member]").forEach((a) => { a.dataset.app = a.dataset.appMember; });
  document.querySelectorAll("a[data-app='/sign-in']").forEach((a) => { a.dataset.app = "/"; a.textContent = "Open app"; });
  document.querySelectorAll(".invited").forEach((p) => { p.hidden = true; });
  document.querySelectorAll("form.join").forEach((form) => {
    const card = document.createElement("div");
    card.className = "alke-card alke-card--value welcome-back";
    const hi = document.createElement("p");
    hi.className = "wb-hi";
    hi.append("Welcome back, ");
    const b = document.createElement("b");
    b.textContent = memberName;
    hi.append(b, ".");
    const sub = document.createElement("p");
    sub.className = "wb-sub";
    sub.textContent = "You're signed in to the ALKÉ app on this device. Your drill is one tap away.";
    const acts = document.createElement("div");
    acts.className = "wb-acts";
    const open = document.createElement("a");
    open.className = "alke-btn alke-btn--primary alke-btn--lg";
    open.href = APP + "/";
    open.textContent = "Open ALKÉ →";
    const not = document.createElement("button");
    not.type = "button";
    not.className = "wb-not";
    not.textContent = "Not you? Use another email";
    not.addEventListener("click", () => {
      card.remove();
      form.hidden = false;
      form.querySelector("input[type=email]")?.focus();
    });
    acts.append(open, not);
    card.append(hi, sub, acts);
    form.hidden = true;
    form.before(card);
  });
} else {
  const last = lastEmail.get();
  if (last) document.querySelectorAll("form.join input[type=email]").forEach((i) => { if (!i.value) i.value = last; });
}

/* App links follow VITE_APP_URL so a local preview opens the local app. */
document.querySelectorAll("a[data-app]").forEach((a) => { a.href = APP + a.dataset.app; });

/* ---------- Join forms ----------
   The email and invite travel in the URL fragment (#email=…&invite=…). A
   fragment is never sent to a server or in a Referer header; the app reads
   it once on arrival and removes it from the address bar. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
document.querySelectorAll("form.join").forEach((form) => {
  const input = form.querySelector("input[type=email]"), msg = form.querySelector(".join-msg");
  msg.id = msg.id || "msg-" + input.id;
  const say = (text, err) => { msg.className = "join-msg" + (err ? " err" : ""); msg.textContent = text; };
  input.addEventListener("input", () => {
    if (input.getAttribute("aria-invalid") === "true" && EMAIL.test(input.value.trim())) { input.removeAttribute("aria-invalid"); input.removeAttribute("aria-describedby"); say(""); }
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = input.value.trim();
    if (!EMAIL.test(v)) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", msg.id);
      say("Enter your email address, like name@example.com.", true);
      input.focus();
      return;
    }
    input.removeAttribute("aria-invalid");
    input.removeAttribute("aria-describedby");
    lastEmail.set(v);
    const hand = new URLSearchParams({ email: v });
    if (invite) hand.set("invite", invite);
    say("Opening the ALKÉ app…");
    // The app's root, not /sign-up: GitHub Pages serves deep links through 404.html, which would
    // copy the fragment into a query string. The app moves "/" + email to its sign-up screen.
    location.assign(APP + "/#" + hand.toString());
  });
});

/* ---------- The hero lattice ----------
   One canvas behind the hero draws the rest dots and the lit ALKÉ symbol, on the same grid as the
   CSS dots (which show until it mounts, or without JavaScript). The symbol lights once, from its
   spine outwards; with reduced motion it is simply lit. It never sits under words. */
const hero = document.querySelector(".hero");
const heroCanvas = hero?.querySelector(".hero-lattice");
if (hero && heroCanvas) {
  const layout = () => {
    const w = hero.clientWidth;
    if (w < 768) return { pitch: 12, symbol: { height: 156, center: [w / 2, 96], weight: "bold" } };
    if (w < 1024) return { pitch: 14, symbol: { height: 182, center: [w / 2, 112], weight: "bold" } };
    // Desktop: in the space right of the words, above Kedo's card (which overlaps its foot).
    const box = hero.getBoundingClientRect();
    const head = hero.querySelector(".hero-head").getBoundingClientRect();
    const act = hero.querySelector(".hero-act").getBoundingClientRect();
    const kedo = hero.querySelector(".hero-kedo").getBoundingClientRect();
    const textRight = Math.max(head.right, act.right) - box.left;
    const left = textRight + 48, right = w - 24;
    const kedoTop = kedo.top - box.top;
    const h = Math.max(160, Math.min(400, (right - left) / 1.24, kedoTop - 24));
    const cy = Math.max(h / 2 + 28, kedoTop - h / 2 + 44);
    return { pitch: 14, symbol: { height: h, center: [(left + right) / 2, cy], weight: h < 200 ? "bold" : "regular" } };
  };
  const lattice = mountLattice(heroCanvas, { ...layout(), reveal: RM ? 1 : -1 });
  hero.classList.add("lit");
  const shimmer = RM ? null : heroShimmer(hero, heroCanvas, layout);
  let raf = 0;
  window.addEventListener("resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { lattice.update(layout()); shimmer?.measure(); }); });
  // Fonts change the hero's height; place the symbol again once they are in, then light it.
  const ready = document.fonts?.ready || Promise.resolve();
  Promise.race([ready, new Promise((r) => setTimeout(r, 1500))]).then(() => {
    lattice.update(layout());
    if (!RM) lattice.reveal(900).then(() => shimmer?.start());
  });
}

/* Once lit, the symbol twinkles: now and then a random dot glows a little brighter and fades, mostly on
   the symbol, sometimes a quiet dot in the lattice around it, like activity on the network. Very few at
   a time. Its own small canvas over the lattice, about 30 frames a second, only while the hero is on
   screen. Off with reduced motion. */
function heroShimmer(hero, base, layout) {
  const cv = document.createElement("canvas");
  cv.className = "hero-lattice";
  cv.setAttribute("aria-hidden", "true");
  base.after(cv);
  const ctx = cv.getContext("2d");
  const css = getComputedStyle(document.documentElement);
  const gold = css.getPropertyValue("--alke-gold-light").trim() || "#FCD27C";
  const cream = css.getPropertyValue("--alke-cream").trim() || "#F4F0E8";
  let lit = [], around = [], box = [0, 0, 0, 0], glow = null, R = 4, dot = 1.6, sparks = [];
  let running = false, onScreen = true, raf = 0, last = 0, next = 0;
  const measure = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = hero.clientWidth, h = hero.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const o = layout(), P = o.pitch;
    const s = symbolCells({ pitch: P, height: o.symbol.height, center: o.symbol.center, weight: o.symbol.weight });
    const all = [...s.cells.values()];
    lit = all.filter((c) => c.cover >= 0.5);
    const taken = new Set(all.map((c) => c.i + "," + c.j));
    const is = lit.map((c) => c.i), js = lit.map((c) => c.j);
    const i0 = Math.max(0, Math.min(...is) - 2), i1 = Math.max(...is) + 2, j0 = Math.max(0, Math.min(...js) - 4), j1 = Math.max(...js) + 4;
    around = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (taken.has(i + "," + j)) continue;
      const x = (i + 0.5) * P, y = (j + 0.5) * P;
      if (x < w && y < h) around.push({ x, y });
    }
    R = P * 0.55; dot = P * 0.12;
    box = [(i0 - 1) * P, (j0 - 1) * P, (i1 + 2) * P, (j1 + 2) * P];
    // A soft dot of light, drawn once and stamped where a symbol dot twinkles.
    glow = document.createElement("canvas");
    const n = Math.ceil(R * 2 * dpr);
    glow.width = glow.height = n;
    const g = glow.getContext("2d"), grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    grad.addColorStop(0, gold); grad.addColorStop(0.3, gold); grad.addColorStop(1, "rgba(252,210,124,0)");
    g.fillStyle = grad; g.fillRect(0, 0, n, n);
    sparks = [];
  };
  const spawn = (now) => {
    const onSymbol = Math.random() < 0.7, pool = onSymbol ? lit : around;
    if (!pool.length) return;
    const c = pool[(Math.random() * pool.length) | 0];
    sparks.push({ x: c.x, y: c.y, onSymbol, born: now, life: 1400 + Math.random() * 1200, peak: onSymbol ? 0.28 + Math.random() * 0.17 : 0.18 + Math.random() * 0.12 });
  };
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (now - last < 33) return;
    last = now;
    // About one new twinkle a second, never more than three at once.
    if (now >= next && sparks.length < 3) { spawn(now); next = now + 600 + Math.random() * 900; }
    ctx.clearRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    sparks = sparks.filter((s) => now - s.born < s.life);
    for (const s of sparks) {
      const a = s.peak * Math.sin(Math.PI * (now - s.born) / s.life);
      ctx.globalAlpha = a;
      if (s.onSymbol) ctx.drawImage(glow, s.x - R, s.y - R, R * 2, R * 2);
      else { ctx.fillStyle = cream; ctx.beginPath(); ctx.arc(s.x, s.y, dot, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  };
  const sync = () => {
    cancelAnimationFrame(raf);
    if (running && onScreen) raf = requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, cv.width, cv.height);
  };
  if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; sync(); }).observe(hero);
  measure();
  return { measure, start() { measure(); running = true; sync(); } };
}

/* ---------- Kedo ----------
   His live face in the hero card and the Kedo section (src/kedo-face.js). He never speaks here. */
mountKedo(Array.from(document.querySelectorAll("canvas[data-kedo]")));

/* ---------- Menu sheet on phones and tablets ---------- */
setupMenu();

/* ---------- Placeholders still waiting on a real link or confirmation ---------- */
const todos = Array.from(new Set(Array.from(document.querySelectorAll("[data-todo]")).map((e) => e.dataset.todo)));
if (todos.length) console.info("ALKÉ site: confirm before launch:\n- " + todos.join("\n- "));

/* Coming back from the app with the Back button: clear "Opening the ALKÉ app…". */
window.addEventListener("pageshow", (e) => {
  if (e.persisted) document.querySelectorAll(".join-msg").forEach((m) => { m.className = "join-msg"; m.textContent = ""; });
});

/* ---------- The ALKÉ series ----------
   One player and an episode list (22 Dec 2026). The files live on this site (/series/);
   app.alke.network is the app now and no longer serves them. Episodes play one after
   another; seen ones get a tick (this browser only); after the last, the way in. */
{
  const stage = document.querySelector(".sp-stage");
  const v = stage && stage.querySelector(".sp-video");
  if (v) {
    const items = [...document.querySelectorAll(".sp-item")];
    const cover = stage.querySelector(".sp-cover"), next = stage.querySelector(".sp-next"), end = stage.querySelector(".sp-end");
    const SEEN = "alke-series-seen";
    const seen = new Set((() => { try { return JSON.parse(localStorage.getItem(SEEN) || "[]"); } catch { return []; } })());
    const mark = () => items.forEach((b) => {
      const n = +b.dataset.ep, s = b.querySelector(".sp-state");
      s.textContent = b.getAttribute("aria-current") === "true" && !v.paused ? "· Playing" : seen.has(n) ? "· Seen ✓" : "";
    });
    let cur = 1, timer = 0;
    const stopCount = () => { clearInterval(timer); timer = 0; next.hidden = true; };
    const load = (n, play) => {
      stopCount(); end.hidden = true; cur = n;
      const b = items[n - 1];
      items.forEach((x) => x.setAttribute("aria-current", x === b ? "true" : "false"));
      v.poster = `/series/alke-ep${n}.jpg`;
      v.src = `/series/alke-ep${n}.mp4`;
      v.setAttribute("aria-label", `Episode ${n}: ${b.dataset.title}`);
      if (play) { cover.hidden = true; v.controls = true; v.play().catch(() => {}); }
      else {
        cover.hidden = false; v.controls = false;
        cover.querySelector("img").src = v.poster;
        cover.querySelector(".sp-cap small").textContent = `Episode ${n} · ${b.dataset.len}`;
        cover.querySelector(".sp-cap b").textContent = b.dataset.title;
        cover.setAttribute("aria-label", `Play episode ${n}: ${b.dataset.title}, ${b.dataset.len}`);
      }
      mark();
    };
    cover.addEventListener("click", () => load(cur, true));
    items.forEach((b) => b.addEventListener("click", () => {
      load(+b.dataset.ep, true);
      if (matchMedia("(max-width: 959px)").matches) stage.scrollIntoView({ behavior: "smooth", block: "center" });
    }));
    ["play", "pause"].forEach((e) => v.addEventListener(e, mark));
    v.addEventListener("ended", () => {
      seen.add(cur); try { localStorage.setItem(SEEN, JSON.stringify([...seen])); } catch {}
      mark();
      if (cur < items.length) {
        let left = 5;
        next.querySelector(".sp-next-title").textContent = `Episode ${cur + 1}: ${items[cur].dataset.title}`;
        next.querySelector(".sp-count").textContent = left;
        next.hidden = false;
        timer = setInterval(() => {
          left -= 1; next.querySelector(".sp-count").textContent = left;
          if (left <= 0) load(cur + 1, true);
        }, 1000);
      } else end.hidden = false;
    });
    next.querySelector(".sp-go").addEventListener("click", () => load(cur + 1, true));
    next.querySelector(".sp-stay").addEventListener("click", stopCount);
    end.querySelector(".sp-again").addEventListener("click", () => load(1, true));
    // After the series, the same way in as the hero: the phone's own store, else the web sign-up.
    const start = end.querySelector(".sp-start");
    if (onAndroid) start.href = playUrl;
    else if (onIphone) asIos(start);
    else start.href = webUrl;
    load(1, false);
  }
}

/* ---------- Signal: the story below the series (owner's pick, 22 Dec 2026) ----------
   One cloud of points re-forms per screen: a vein, a lattice (post-quantum security is built on
   lattices), a drill, a globe for the next billion, three layers for the roadmap; the closing
   sign-up gets one bright line. Draws only while on screen; reduced motion gets stills. */
{
  const RMQ = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const sm = (x) => x * x * (3 - 2 * x);
  const TAU = Math.PI * 2;
  const GOLD = [0.85, 0.12, 0.3, 0.18, 0.22, 1];
  const SPIN = [0, 1, 1, 1, 0.25, 0];
  function shape(s, i, t, N) {
    const u = i / N;
    switch (s) {
      case 0: { const x = (((u + t * 0.02) % 1) * 3.2) - 1.6; const y = 0.32 * Math.sin(x * 2.1 + 0.6) + 0.12 * Math.sin(x * 5.3) - 0.05;
        return [x, y + (rnd(i, 1) - 0.5) * 0.05 * (0.6 + 0.4 * Math.sin(x * 3.1)), (rnd(i, 2) - 0.5) * 0.25]; }
      case 1: { const g = 11, k = i % (g * g * g), a = k % g, b = Math.floor(k / g) % g, c = Math.floor(k / g / g), j = (rnd(i, 3) - 0.5) * 0.012;
        return [(a / (g - 1) - 0.5) * 1.5 + j, (b / (g - 1) - 0.5) * 1.5 + j, (c / (g - 1) - 0.5) * 1.5]; }
      case 2: { const a = u * TAU * 16 + t * 1.6, rr = 0.32 * (1 - u * 0.55) + (rnd(i, 4) - 0.5) * 0.03;
        return [Math.cos(a) * rr, 1.2 - u * 2.3, Math.sin(a) * rr]; }
      case 3: { const y = 1 - 2 * (i + 0.5) / N, r = Math.sqrt(1 - y * y), th = i * 2.399963;
        return [Math.cos(th) * r * 0.95, y * 0.95, Math.sin(th) * r * 0.95]; }
      case 4: { const L = i % 3, a = rnd(i, 5) * 2 - 1, b = rnd(i, 6) * 2 - 1;
        return [a * 1.3, 0.55 - L * 0.55 + 0.02 * Math.sin(a * 6 + t), b * 0.7]; }
      default: { const x = u * 2.8 - 1.4;
        return [x, 0.04 * Math.sin(x * 3 + t * 0.8) + (rnd(i, 7) - 0.5) * 0.012, (rnd(i, 8) - 0.5) * 0.05]; }
    }
  }
  const mouse = [0.5, 0.5];
  addEventListener("pointermove", (e) => { mouse[0] = e.clientX / innerWidth; mouse[1] = e.clientY / innerHeight; }, { passive: true });

  // one engine; getPos() says where in the story we are (0 … 5, fractional between screens)
  function signal(cv, getPos, opts = {}) {
    const cx = cv.getContext("2d");
    if (!cx) return;
    let on = false, raf = 0, lastPos = -1;
    const draw = (ms) => {
      raf = 0;
      const phone = innerWidth < 720, N = opts.n || (phone ? 1300 : 2600);
      const t = RMQ ? 0 : ms / 1000, dpr = Math.min(2, devicePixelRatio || 1);
      const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const W = w, H = h, S = Math.min(W, H) * (opts.scale || 0.42);
      cx.globalCompositeOperation = "source-over";
      if (RMQ) cx.clearRect(0, 0, W, H);
      cx.fillStyle = RMQ ? "rgba(11,14,20,1)" : "rgba(11,14,20,0.32)"; cx.fillRect(0, 0, W, H);
      cx.globalCompositeOperation = "lighter";
      const p = getPos(), s0 = Math.floor(p), s1 = Math.min(5, s0 + 1), f = sm(p - s0);
      const spin = SPIN[s0] + (SPIN[s1] - SPIN[s0]) * f;
      const rot = (t * 0.25 + (mouse[0] - 0.5) * 0.8) * spin, tilt = (0.35 + (mouse[1] - 0.5) * 0.4) * spin;
      const side = (s) => (phone || s === 0 || s === 5 ? 0.5 : (s % 2 ? 0.3 : 0.7));
      const ox = W * (opts.ox ? opts.ox(phone) : side(s0) + (side(s1) - side(s0)) * f), oy = H * (opts.oy ? opts.oy(phone) : phone && !opts.line ? 0.34 : 0.52);
      const gl0 = GOLD[s0], gl1 = GOLD[s1];
      const c = Math.cos(rot), sn = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
      for (let i = 0; i < N; i++) {
        const a = shape(s0, i, t, N), b = s1 === s0 ? a : shape(s1, i, t, N);
        let x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, z = a[2] + (b[2] - a[2]) * f;
        [x, z] = [x * c - z * sn, x * sn + z * c];
        [y, z] = [y * ct - z * st, y * st + z * ct];
        const k = 2.6 / (2.6 + z), gold = rnd(i, 9) < gl0 + (gl1 - gl0) * f;
        const al = Math.max(0.12, Math.min(1, 0.85 - z * 0.4));
        cx.fillStyle = gold ? `rgba(244,187,85,${al})` : `rgba(174,183,194,${al * 0.45})`;
        const sz = (gold ? 1.9 : 1.3) * dpr * k;
        cx.fillRect(ox + x * S * k, oy - y * S * k, sz, sz);
      }
      lastPos = p;
      if (on && !RMQ) raf = requestAnimationFrame(draw);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(draw); };
    if ("IntersectionObserver" in window) new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) kick(); }).observe(cv.parentElement);
    else { on = true; kick(); }
    if (RMQ) addEventListener("scroll", () => { if (on && Math.abs(getPos() - lastPos) > 0.02) kick(); }, { passive: true });
    addEventListener("resize", kick);
  }

  const sig = document.getElementById("signal");
  if (sig) {
    const chs = [...sig.querySelectorAll(".sig-ch")];
    let pos = 0, target = 0;
    const read = () => {
      const vh = innerHeight, first = chs[0].getBoundingClientRect().top, step = chs[1].getBoundingClientRect().top - first || vh;
      target = Math.max(0, Math.min(chs.length - 1, -first / step));
      let best = 0, bd = 1e9;
      chs.forEach((c, i) => { const r = c.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - vh / 2); if (d < bd) { bd = d; best = i; } });
      chs.forEach((c, i) => c.classList.toggle("now", i === best));
    };
    addEventListener("scroll", read, { passive: true });
    addEventListener("resize", read);
    read();
    signal(sig.querySelector(".sig-canvas"), () => (pos += (target - pos) * (RMQ ? 1 : 0.08)));
  }
  // the hero: a slow globe of points behind the phone (the next billion), dim enough to read over
  const hero = document.querySelector(".sig-hero");
  if (hero) signal(hero, () => 3, { ox: (ph) => (ph ? 0.5 : 0.74), oy: (ph) => (ph ? 0.78 : 0.5), scale: 0.5, n: innerWidth < 720 ? 900 : 1800 });
  // every section heading rises in the same way as the story's words
  const heads = document.querySelectorAll(".band-head, .sig-end .cta-panel, .holders-box");
  if ("IntersectionObserver" in window && !RMQ) {
    heads.forEach((h) => h.classList.add("rise"));
    const io = new IntersectionObserver((list) => list.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("up"); io.unobserve(e.target); } }), { threshold: 0.25 });
    heads.forEach((h) => io.observe(h));
  }
  const end = document.querySelector(".sig-end .sig-line");
  if (end) signal(end, () => 5, { line: true, oy: () => 0.9, ox: () => 0.5, scale: 0.5, n: innerWidth < 720 ? 700 : 1400 });
}
