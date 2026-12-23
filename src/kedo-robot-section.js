/* Kedo in 3D in the Kedo chapter (owner, 23 Dec 2026): the app's robot
   (public/kedo-robot, three.js) in a frame. He wakes, waves and says hello
   (silently, his talking light) the first time the chapter comes into view,
   waves again on later visits and on a tap, and pauses when it's off screen. */
export function mountKedoRobot() {
  const box = document.getElementById("kedoRobot");
  const frame = box && box.querySelector("iframe");
  if (!frame || !("IntersectionObserver" in window)) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ready = false, met = false, shown = false;
  const send = (kedo) => { if (ready) frame.contentWindow.postMessage({ kedo }, "*"); };
  const hello = () => {
    if (!ready || !shown) return;
    if (!met) {
      met = true;
      send({ wake: true });
      if (calm) return;
      setTimeout(() => send({ wave: true }), 1100);
      setTimeout(() => send({ say: "Hi, I'm Kedo. I keep the network running, with every one of you.", emotion: "happy" }), 2600);
    } else {
      send({ resume: true });
      if (!calm) send({ wave: true });
    }
  };
  frame.addEventListener("load", () => { ready = true; box.classList.add("on"); if (shown) hello(); else send({ pause: true }); });
  new IntersectionObserver((es) => {
    const now = es[0].isIntersecting;
    if (now === shown) return;
    shown = now;
    if (now) hello(); else send({ pause: true });
  }, { threshold: 0.45 }).observe(box);
  box.addEventListener("click", () => send({ wave: true }));
}
