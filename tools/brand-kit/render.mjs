// Rebuilds the drawn files of the public brand kit (public/brand-kit/) and the invite card (public/og/join.png)
// from tools/brand-kit/render.html, which uses the site's own tokens, lattice and Kedo engine.
//
//   npm i --no-save playwright && npx playwright install chromium
//   node tools/brand-kit/render.mjs              (CHROME=path/to/chrome.exe to use a browser you already have)
//
// Copied files (logo SVGs, fonts, Kedo's mark) come straight from the redesign kit and aren't drawn here.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createServer } from "vite";

const { chromium } = await import("playwright");
const root = resolve(import.meta.dirname, "..", "..");
const kit = join(root, "public", "brand-kit");

const out = {
  "alke-mark": "01-logos/alke-mark.png",
  "alke-mark-on-dark": "01-logos/alke-mark-on-dark.png",
  "alke-app-icon": "01-logos/alke-app-icon.png",
  "alke-lockup-dark-bg": "01-logos/alke-lockup-dark-bg.png",
  "alke-lockup-light-bg": "01-logos/alke-lockup-light-bg.png",
  "alke-colours": "03-colours/alke-colours.png",
  "ALKE-brand-sheet": "ALKE-brand-sheet.png",
  "kedo-mark": "07-kedo/kedo-mark.png",
  "kedo-card": "07-kedo/kedo-card.png",
  "og-join": "../og/join.png",
};
for (const r of ["16x9", "9x16"]) {
  for (const b of ["lattice", "lattice-symbol", "paper"]) out[`alke-bg-${b}-${r}`] = `04-backgrounds/alke-bg-${b}-${r}.png`;
  out[`alke-end-card-${r}`] = `05-end-cards/alke-end-card-${r}.png`;
}
const videos = { "alke-logo-intro-16x9": "06-logo-intro/alke-logo-intro-16x9", "alke-logo-intro-9x16": "06-logo-intro/alke-logo-intro-9x16" };

const server = await createServer({ root, logLevel: "error", server: { port: 5199 } });
await server.listen();
const base = "http://localhost:5199/tools/brand-kit/render.html";
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 2000, height: 2000 }, deviceScaleFactor: 1 });
const open = async (asset) => {
  await page.goto(`${base}?asset=${asset}`);
  await page.waitForFunction(() => window.ready);
  const r = await page.evaluate(() => window.ready);
  if (r !== true) throw new Error(`${asset}: ${r}`);
};

await open("");
const kedo = (await page.evaluate(() => window.assets)).filter((a) => a.startsWith("kedo-") && !["kedo-mark", "kedo-card"].includes(a));
for (const k of kedo) out[k] = `07-kedo/${k}.png`;

for (const [asset, file] of Object.entries(out)) {
  await open(asset);
  const path = join(kit, file);
  mkdirSync(resolve(path, ".."), { recursive: true });
  await page.locator("#stage").screenshot({ path, omitBackground: true });
  console.log("  ", file);
}
for (const [asset, file] of Object.entries(videos)) {
  await open(asset);
  const { type, data } = await page.evaluate(() => window.record());
  const path = join(kit, file + (type.startsWith("video/mp4") ? ".mp4" : ".webm"));
  mkdirSync(resolve(path, ".."), { recursive: true });
  writeFileSync(path, Buffer.from(data, "base64"));
  console.log("  ", path.slice(kit.length + 1), type);
}
await browser.close();
await server.close();
