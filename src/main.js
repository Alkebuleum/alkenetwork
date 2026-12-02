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

/* Once lit, a soft wave of light runs out from the symbol's spine every few seconds, on the lit dots only.
   Its own small canvas over the lattice, about 30 frames a second, only while the hero is on screen.
   Off with reduced motion. */
function heroShimmer(hero, base, layout) {
  const cv = document.createElement("canvas");
  cv.className = "hero-lattice";
  cv.setAttribute("aria-hidden", "true");
  base.after(cv);
  const ctx = cv.getContext("2d");
  const glow = getComputedStyle(document.documentElement).getPropertyValue("--alke-gold-light").trim() || "#FCD27C";
  let cells = [], cx = 0, half = 1, box = [0, 0, 0, 0], sprite = null, R = 4, running = false, onScreen = true, raf = 0, last = 0, t0 = 0;
  const measure = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = hero.clientWidth, h = hero.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const o = layout();
    const s = symbolCells({ pitch: o.pitch, height: o.symbol.height, center: o.symbol.center, weight: o.symbol.weight });
    cells = [...s.cells.values()].filter((c) => c.cover >= 0.5);
    cx = s.cx; half = s.halfW || 1;
    const xs = cells.map((c) => c.x), ys = cells.map((c) => c.y);
    R = o.pitch * 0.55;
    box = [Math.min(...xs) - R * 2, Math.min(...ys) - R * 2, Math.max(...xs) + R * 2, Math.max(...ys) + R * 2];
    // One soft dot of light, drawn once and stamped onto each lit dot.
    sprite = document.createElement("canvas");
    const n = Math.ceil(R * 2 * dpr);
    sprite.width = sprite.height = n;
    const g = sprite.getContext("2d"), grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    grad.addColorStop(0, glow); grad.addColorStop(0.35, glow); grad.addColorStop(1, "rgba(252,210,124,0)");
    g.fillStyle = grad; g.fillRect(0, 0, n, n);
  };
  const PERIOD = 6.5, WIDTH = 0.2, PEAK = 0.42;
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (now - last < 33) return;
    last = now;
    ctx.clearRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
    // The wave's front, in spine-to-edge units: it crosses the symbol, then rests a little before the next.
    const front = (((now - t0) / 1000) % PERIOD) / PERIOD * 1.9 - 0.25;
    for (const c of cells) {
      const d = Math.abs(c.x - cx) / half, k = (d - front) / WIDTH;
      const a = PEAK * Math.exp(-k * k);
      if (a < 0.02) continue;
      ctx.globalAlpha = a;
      ctx.drawImage(sprite, c.x - R, c.y - R, R * 2, R * 2);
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
  return { measure, start() { measure(); t0 = performance.now(); running = true; sync(); } };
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
