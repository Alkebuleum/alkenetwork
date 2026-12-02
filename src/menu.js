/* The menu sheet on phones and tablets: full-screen, traps focus, closes with Esc or a link,
   and returns focus to the menu button. Inline links from 1180 px up. */
export function setupMenu() {
  const btn = document.getElementById("navToggle"), menu = document.getElementById("menu");
  if (!btn || !menu) return;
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
}
