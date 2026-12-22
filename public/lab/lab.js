// Lab: shared scroll story. Writes the page in, tracks which screen is in view, and gives the
// scene a smooth position (0 = first screen ... 5 = last). Each option's scene reads window.LAB.
const CHAPTERS = [
  ["", "Below the surface", "Beneath our feet.", "A live network, upgrading to post-quantum."],
  ["right", "How it works", "Look closer.", "Join free. Drill once a day. Invite friends."],
  ["", "Daily drill", "Keep drilling.", "One tap starts your 24-hour drill.", '<p class="fine">Rewards stay provisional until the post-quantum network opens claims. <a href="/#faq">How rewards work</a></p>'],
  ["right", "Kedo", "Feel that?", "Kedo runs the network. Drillers move it.", '<span class="kedo"><img src="/kedo/kedo-mark.svg" alt="">Meet Kedo, the network’s AI operator</span>'],
  ["", "Roadmap", "How deep we are.", "", '<div class="road"><span class="live">Live now</span><span>Post-quantum · in development</span><span>Claims · planned</span></div>'],
  ["mid", "The Next Billion Network", "Let’s drill together.", "", '<a class="btn" href="https://app.alke.network/sign-up">Start drilling for free</a>'],
];
const OPTS = [["a", "A · Signal"], ["b", "B · Depth scan"], ["c", "C · Liquid gold"]];
const me = document.body.dataset.opt;
document.body.insertAdjacentHTML("afterbegin",
  `<canvas id="scene" aria-hidden="true"></canvas>
   <nav class="picker" aria-label="Options">${OPTS.map(([k, t]) => `<a href="/lab/option-${k}.html"${k === me ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
   <main>${CHAPTERS.map(([cls, l, h, p, extra], i) =>
     `<section class="ch ${cls}" data-i="${i}"><div><p class="lbl">${l}</p><h2>${h}</h2>${p ? `<p class="one">${p}</p>` : ""}${extra || ""}</div></section>`).join("")}</main>
   <p class="foot">Preview only: one direction for the lower page of alke.network. Art and words to be approved.</p>`);
const chs = [...document.querySelectorAll(".ch")];
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
window.LAB = { pos: 0, target: 0, reduced, mouse: [0.5, 0.5] };
const read = () => {
  const vh = innerHeight;
  let best = 0, bd = 1e9;
  chs.forEach((c, i) => {
    const r = c.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - vh / 2);
    if (d < bd) { bd = d; best = i; }
  });
  chs.forEach((c, i) => c.classList.toggle("now", i === best));
  const first = chs[0].getBoundingClientRect().top, step = chs[1].getBoundingClientRect().top - first;
  LAB.target = Math.max(0, Math.min(chs.length - 1, -first / step));
};
addEventListener("scroll", read, { passive: true });
addEventListener("resize", read);
addEventListener("pointermove", (e) => { LAB.mouse = [e.clientX / innerWidth, e.clientY / innerHeight]; });
read();
(function ease() { LAB.pos += (LAB.target - LAB.pos) * (reduced ? 1 : 0.08); requestAnimationFrame(ease); })();
