import "./tokens.css";
import "./site.css";
import { mountLattice } from "./vendor/lattice.js";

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
  let raf = 0;
  window.addEventListener("resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => lattice.update(layout())); });
  // Fonts change the hero's height; place the symbol again once they are in, then light it.
  const ready = document.fonts?.ready || Promise.resolve();
  Promise.race([ready, new Promise((r) => setTimeout(r, 1500))]).then(() => {
    lattice.update(layout());
    if (!RM) lattice.reveal(900);
  });
}

/* ---------- Kedo ----------
   His face engine loads after the page has rendered, only for the canvases that show him. He wakes
   the first time he scrolls into view and follows the pointer on desktop. He never speaks here. */
const kedoCanvases = Array.from(document.querySelectorAll("canvas[data-kedo]"));
if (kedoCanvases.length) {
  const load = () => import("./vendor/kedo-presenter.mjs").then(({ default: KedoPresenter }) => {
    const live = kedoCanvases.map((cv) => {
      const k = KedoPresenter.create(cv, { headScale: 0.9, speech: false });
      return { cv, k, awake: false };
    });
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((list) => list.forEach((e) => {
        const item = live.find((x) => x.cv === e.target);
        if (item && e.isIntersecting && !item.awake) { item.awake = true; item.k.wake(); io.unobserve(e.target); }
      }), { threshold: 0.6 });
      live.forEach((x) => io.observe(x.cv));
    } else live.forEach((x) => { x.awake = true; x.k.wake(); });
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches && !RM) {
      window.addEventListener("pointermove", (e) => {
        live.forEach(({ cv, k, awake }) => {
          if (!awake) return;
          const r = cv.getBoundingClientRect();
          const x = (e.clientX - (r.left + r.width / 2)) / (window.innerWidth / 2);
          const y = (e.clientY - (r.top + r.height / 2)) / (window.innerHeight / 2);
          k.follow(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
        });
      }, { passive: true });
    }
  }).catch((e) => console.error("ALKÉ site: Kedo didn't load", e));
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
  if (document.readyState === "complete") idle(load);
  else window.addEventListener("load", () => idle(load), { once: true });
}

/* ---------- Menu sheet on phones and tablets ----------
   Full-screen, traps focus, closes with Esc or a link, and returns focus to the menu button. */
const btn = document.getElementById("navToggle"), menu = document.getElementById("menu");
const wide = window.matchMedia("(min-width: 1180px)");
const focusables = () => [btn, ...menu.querySelectorAll("a")];
const setMenu = (open, refocus) => {
  btn.setAttribute("aria-expanded", String(open));
  btn.setAttribute("aria-label", open ? "Close the menu" : "Open the menu");
  menu.classList.toggle("open", open);
  document.body.classList.toggle("menu-open", open);
  if (open) menu.querySelector("a")?.focus();
  else if (refocus) btn.focus();
};
btn.addEventListener("click", () => setMenu(btn.getAttribute("aria-expanded") !== "true", true));
menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", (e) => {
  if (!menu.classList.contains("open") || wide.matches) return;
  if (e.key === "Escape") { setMenu(false, true); return; }
  if (e.key === "Tab") {
    const f = focusables(), first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
wide.addEventListener?.("change", () => { if (wide.matches) setMenu(false); });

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
