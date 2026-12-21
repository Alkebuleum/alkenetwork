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
{
  const path = /^\/join\/([^/?#]+)/i.exec(location.pathname);
  const q = new URLSearchParams(location.search);
  const code = normInvite(path ? decodeURIComponent(path[1]) : q.get("invite") || q.get("ref"));
  if (code) {
    invite = code;
    store.set(code);
    q.delete("invite");
    q.delete("ref");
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
   Above each join form: the ALKÉ Network app for Android and iPhone, the
   visitor's own phone first; the email form stays as the web way in. An
   invite goes with every path, so the app shows who invited them at sign-up:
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
const openUrl = "nuru://join" + (invite ? "?ref=" + encodeURIComponent(invite) : "");
const toAppStore = (e) => {
  if (!invite || !navigator.clipboard) return; // the plain link does it
  e.preventDefault();
  const go = () => { location.href = APP_STORE; };
  navigator.clipboard.writeText("alke-ref:" + invite).then(go, go);
};
document.querySelectorAll("form.join").forEach((form) => {
  const box = document.createElement("div");
  box.className = "get-app";
  const android = Object.assign(document.createElement("a"), { href: playUrl, textContent: "Get the app for Android" });
  const iphone = Object.assign(document.createElement("a"), { href: APP_STORE, textContent: "Get the app for iPhone" });
  iphone.addEventListener("click", toAppStore);
  // Their own phone first and gold; elsewhere both side by side.
  const mine = onIphone ? iphone : onAndroid ? android : null;
  const other = mine === iphone ? android : iphone;
  const btns = document.createElement("div");
  btns.className = "get-app-row";
  for (const [a, main] of [[mine || android, !!mine], [mine ? other : iphone, false]]) {
    a.className = "alke-btn alke-btn--lg " + (main ? "alke-btn--primary" : "alke-btn--secondary");
    btns.append(a);
  }
  box.append(btns);
  if (onAndroid || onIphone) {
    const open = Object.assign(document.createElement("a"), { href: openUrl, className: "textlink get-app-open", textContent: "Already have the app? Open it" });
    box.append(open);
  }
  const or = Object.assign(document.createElement("p"), { className: "get-app-or", textContent: "Or start on the web:" });
  box.append(or);
  form.before(box);
  // On a phone the app is the main way in: the web button steps back (one gold action).
  if (onAndroid || onIphone) {
    const submit = form.querySelector("button[type=submit]");
    submit?.classList.replace("alke-btn--primary", "alke-btn--secondary");
  }
  // The invite line belongs above all three ways in.
  const line = form.querySelector(".invited");
  if (line && !line.hidden) box.prepend(line);
});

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
   Each episode plays inline when tapped (the files live with the app). */
const VIDEOS = APP + "/videos/";
document.querySelectorAll("button[data-ep]").forEach((b) => {
  b.addEventListener("click", () => {
    const n = b.dataset.ep;
    const v = document.createElement("video");
    v.className = "ep-video";
    v.src = `${VIDEOS}alke-ep${n}.mp4`;
    v.poster = b.querySelector(".ep-thumb img").getAttribute("src");
    v.controls = true;
    v.playsInline = true;
    v.setAttribute("aria-label", b.getAttribute("aria-label").replace(/^Play /, ""));
    const box = document.createElement("div");
    box.className = "ep playing";
    box.append(v, b.querySelector(".ep-meta"));
    b.replaceWith(box);
    v.play().catch(() => {});
  });
});
