/* Kedo's live face. The engine (src/vendor/kedo-presenter.mjs) loads after the page has rendered, only on
   pages that show him. Each face wakes the first time it scrolls into view and follows the pointer on desktop.
   He never speaks on the site: nothing here calls speak(). Resolves to the presenters, in canvas order. */
const RM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

export function mountKedo(canvases) {
  if (!canvases.length) return Promise.resolve([]);
  const afterLoad = new Promise((ok) => {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
    if (document.readyState === "complete") idle(ok);
    else window.addEventListener("load", () => idle(ok), { once: true });
  });
  return afterLoad.then(() => import("./vendor/kedo-presenter.mjs")).then(({ default: KedoPresenter }) => {
    const live = canvases.map((cv) => ({ cv, k: KedoPresenter.create(cv, { headScale: 0.9, speech: false }), awake: false }));
    const wake = (x) => { if (!x.awake) { x.awake = true; x.k.wake(); } };
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((list) => list.forEach((e) => {
        const x = live.find((l) => l.cv === e.target);
        if (x && e.isIntersecting) { wake(x); io.unobserve(e.target); }
      }), { threshold: 0.6 });
      live.forEach((x) => io.observe(x.cv));
    } else live.forEach(wake);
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
    return live.map((x) => Object.assign(x.k, { wakeNow: () => wake(x) }));
  }).catch((e) => { console.error("ALKÉ site: Kedo didn't load", e); return []; });
}
