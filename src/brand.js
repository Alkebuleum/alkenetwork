import "./tokens.css";
import "./site.css";
import "./brand.css";
import { setupMenu } from "./menu.js";
import { mountKedo } from "./kedo-face.js";

setupMenu();

/* Kedo: his live face, and a picker for the states and expressions that are in the kit as PNGs.
   He never speaks here. */
const STATES = [["rest", "Rest"], ["speaking", "Speaking"], ["listening", "Listening"], ["thinking", "Thinking"], ["working", "Working"]];
const EMOTIONS = ["happy", "delighted", "wink", "curious", "surprised", "concerned", "confused", "focused", "sleepy", "determined"];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const picks = document.getElementById("kdPicks"), now = document.getElementById("kdNow");
if (picks) {
  const items = [...STATES.map(([id, name]) => ({ id, name, state: id })), ...EMOTIONS.map((id) => ({ id, name: cap(id), emotion: id }))];
  picks.innerHTML = items.map((it, i) => `<li><button type="button" class="chip kd-pick" data-i="${i}" aria-pressed="${i === 0}">${it.name}</button><a class="kd-png" href="/brand-kit/07-kedo/kedo-${it.id}.png" download aria-label="Download ${it.name} as PNG">PNG</a></li>`).join("");
  mountKedo(Array.from(document.querySelectorAll("canvas[data-kedo]"))).then(([kedo]) => {
    if (!kedo) return;
    picks.addEventListener("click", (e) => {
      const b = e.target.closest(".kd-pick");
      if (!b) return;
      const it = items[+b.dataset.i];
      kedo.wakeNow();
      kedo.clearEmotions();
      if (it.state === "rest") kedo.sleep();
      else if (it.state) kedo.setState(it.state);
      else { kedo.setState("idle"); kedo.setEmotion(it.emotion, 0.8); }
      picks.querySelectorAll(".kd-pick").forEach((p) => p.setAttribute("aria-pressed", String(p === b)));
      now.textContent = it.name;
    });
  });
}

/* Press a swatch to copy its hex code. */
const toast = document.getElementById("toast");
let timer;
function say(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => toast.classList.remove("show"), 1600);
}
document.querySelectorAll("[data-copy]").forEach((el) => {
  el.addEventListener("click", async () => {
    const hex = el.dataset.copy;
    try { await navigator.clipboard.writeText(hex); say(`Copied ${hex}`); }
    catch { say(hex); }
  });
});
