# alke.network redesign plan: the Lattice look

Branch: `redesign/lattice`. Nothing goes to `main` (a push to `main` is a live deploy).
Brief: `../alke-network-redesign-kit/CLAUDE.md`. Assets: `../alke-network-redesign-kit/design/`.

**One change to the brief:** this rebrand has no Africa references. The brief's footer line
"Born in Africa, for the world. Stewarded by the Alkebuleum Foundation." ships as
**"Stewarded by the Alkebuleum Foundation."** Nothing else from the kit mentions Africa (checked
the SVGs, the social image and the tokens).

## What the site is today

- Vite 8, plain HTML, CSS and JS (no framework). Three entry pages: `/` (`index.html` +
  `src/main.js` + `src/site.css`), `/brand/` (`brand/index.html` + `src/brand.js` + `src/brand.css`)
  and `/join/` (invite preview tags, then a redirect to `/?invite=CODE`).
- `public/404.html` sends unknown paths (`/join/CODE`) back to `/?redirect=…`.
- GitHub Pages deploy on push to `main` (`.github/workflows/deploy.yml`), which also zips
  `public/brand-kit/` into the build.
- Current look: violet hexagon tile logo, violet glows, Inter / Space Grotesk / JetBrains Mono /
  Chakra Petch, green ticks. About 40 hard-coded hex values across `index.html`, `site.css`,
  `brand/`, `phones.js`.

## Kept as they are (behaviour)

Routes and URLs (`/`, `/join/`, `/join/CODE`, `/brand/`, all `#section` anchors) · invite capture
and the `#email=…&invite=…` handoff to the app · the `alke_member` cookie "Welcome back" state and
"Not you?" · `VITE_APP_URL`, `VITE_SHOW_LIVE` · video series playback · `data-todo` placeholders ·
the mobile menu's Esc handling · all legal, risk and disclaimer text · SEO titles and descriptions
(except the Bitcoin line below). No analytics exist in the repo.

## Pages and states, and their new treatment

### Home `/`

| Part | Today | New |
| --- | --- | --- |
| Header | Violet hex lockup, 7 links, Log In, Join Free, burger | 76 px (desktop) / 64 px (phone), `--alke-ink-glass` over the lattice, `alke-mark-on-dark.svg` + live "ALKÉ NETWORK", links in mist, **Open ALKÉ** primary. Same 7 section links |
| Menu (phone) | Drop-down panel | Full-screen ink sheet with the lattice, large links, focus trap, Esc returns focus to the menu button |
| Hero | H1 with gold lead line, pitch, pool line, email form, drawn phones | `.alke-lattice` band, pitch 14. Eyebrow **BUILT FOR THE QUANTUM ERA** after a gold square, h1 *The Next / Billion Network.* in cream, subline in haze, **Start drilling for free** + **Meet Kedo**, data strip (pool · operator · steward). Right: `symbol-dots-desktop.svg` aligned to the dots, Kedo card (live face, 84 px). Phone: symbol band (`symbol-dots-phone.svg`), eyebrow, h1, Kedo card (64 px), pool row, full-width primary. Kept: "Start drilling for free ALKE Rewards.", "Invite friends to drill deeper…", trust line, fine print |
| Signed-in hero | Welcome-back card replaces the form | Value card (gold border, radius 12): "Welcome back, {name}." in cream 24 px, existing line in haze, full-width **Open ALKÉ →**, "Not you?" kept |
| Live activity (hidden) | Feed card with violet/green icons | Same, restyled with cards and a data strip; stays hidden |
| Series | Video cards | Ink cards, hairline borders, mono episode labels; thumbnails unchanged |
| How it works | Steps, Today vs Mainnet compare, note | Cards; mono step numbers; "When mainnet opens claims" card is a value card; ticks become cream check icons |
| Rewards | Ways list, invite phone, note | Cards with line icons in mist; the drawn phone keeps the real screenshot, glows go neutral (no violet) |
| Story (Bitcoin chapters) | Six chapters | Restyled only; copy unchanged (see question 4) |
| Community | Groups, Kedo panel, governance, games | Groups as cards; the Kedo panel becomes the **Kedo section** `#kedo` (target of **Meet Kedo**) with a Kedo card and the existing copy; game icons redrawn without hexagons or violet |
| Roadmap | Status chips incl. green "Live" | Chips 6 px radius: Live = cream + check icon, In development = gold outline, Planned / Future = mist |
| Whitepaper | Draft card | Card, mono "DRAFT" label |
| FAQ | `<details>` list | Hairline rows, Space Grotesk questions |
| Security | Four trust cards + doc links | Cards + secondary buttons |
| Join (bottom CTA) | Email form | Lattice band (a moment of change), form to the brief: label above field, 48 px, gold-light focus, danger text + icon for errors |
| Holders | Grey info box | Card |
| Footer | Violet lockup, three link columns, legal | Ink, new lockup, same links and legal, "Stewarded by the Alkebuleum Foundation." in fog |

### Brand kit `/brand/`

Today it publishes the **old** kit: violet logos, hexagon backgrounds, Inter, the "One dark world,
violet light" colour story, and a zip of `public/brand-kit/`. See question 3.

### Join `/join/` and `public/404.html`

Redirect-only pages. Update `theme-color`, favicon and the inline fallback colours to the tokens.
The invite preview card (`public/og/join.png`, drawn by `tools/og-join-card.html`) is the old look:
see question 3.

### Other states

- **404:** GitHub Pages serves `404.html`, which redirects to `/`; there is no visible 404 page,
  and none is needed while every unknown path is treated as an invite.
- **500:** static site; none.
- **Loading:** fonts swap; the hero symbol is a static SVG (no layout shift). The symbol lights from
  the spine outwards once (`.reveal()`), end state with reduced motion.
- **Empty states, cookie banner, emails:** none in this repo.
- **Form errors:** the existing message, restyled as above.

## Foundation

- `src/tokens.css` copied from the kit, imported once from `site.css` and `brand.css`. All colours go
  through tokens.
- Fonts self-hosted woff2 in `public/fonts/`: Space Grotesk 400/500/600 and IBM Plex Mono 400/500
  (from `@fontsource`, copied once, not a runtime dependency). Preload the two main files. Drop
  JetBrains Mono and Inter from the site; Chakra Petch stays only if the drawn phones still need it.
- Logo, favicons, `apple-touch-icon`, `site.webmanifest` (192, 512, maskable 512), `theme-color`
  `#0B0F14`, Open Graph and Twitter image = `og-image-1200x630.png`.
- Kit scripts in `src/vendor/`: `lattice.js` (13 KB) and `kedo-presenter.mjs` (61 KB, about 20 KB
  gzipped), the latter loaded lazily after first paint, only where Kedo appears.
- Small JS helpers instead of framework components: `Lattice` (mount/destroy), `DotSymbol` (aligned
  SVG), `KedoFace` (live or still, `role="img"`, labelled), `LedBars` (only with real data; none
  on the home page today).

## Risks

- The hero loses the drawn phones. They come back lower down only as real screenshots (Rewards).
- App screenshots and series thumbnails show the app's current (violet) look until the app is
  redesigned.
- Kedo's live face costs one canvas and one animation loop; it pauses off-screen and honours
  reduced motion. The Kedo engine's browser voice only runs after **Meet Kedo** is pressed, with
  captions and an "AI voice" note.

## Copy changes (all from the brief; nothing new invented)

- Removed: og:description "You missed Bitcoin. Don't miss the Next Billion Network." Replaced with
  the page's existing meta description.
- Added: Kedo card "KEDO · AI OPERATOR" / "Hello, I'm Kedo. I run ALKÉ day to day, in the open.";
  buttons **Start drilling for free**, **Meet Kedo**; data strip; footer steward line (no Africa).
- Sentence case for buttons and headings ("Join Free" → "Join free", "How It Works" → "How it works").

## Open questions (in the brief, not decided in code)

The coin's home after migration · whether ALKÉ signs with a lattice scheme (until then, no
"lattice cryptography") · Kedo's production voice · legal review of marketing copy.

## Commands

- Install: `npm install`
- Dev server: `npm run dev` (with a local app: `VITE_APP_URL=http://localhost:5174 npm run dev`)
- Build: `npm run build`
- Lint: `npm run lint` (no tests, no type-check)
- Preview and screenshots: `npm run preview`, then Playwright (browsers are installed locally) at
  360×800, 390×844, 768×1024, 1280×800, 1440×900

## Decisions (2026-12-02)

1. Hero keeps the email field; its button is **Start drilling for free**, with **Meet Kedo** beside it.
2. **Open ALKÉ** goes to the app's sign-in when signed out, the app when signed in.
3. `/brand`, its zip and the invite card are rebuilt in this pass (`tools/brand-kit/`).
4. The Bitcoin chapter, its FAQ and the story disclaimer are dropped; the legal "not affiliated" line stays.

## Questions asked before building

1. **Hero sign-up.** The reference hero has two buttons and no email field, but today's hero
   form is what hands the email to the app. Keep the email field in the hero (button labelled
   **Start drilling for free**), or make the button jump to the form further down?
2. **Open ALKÉ when signed out.** A signed-out visitor sent to the app comes straight back here.
   Proposal: the nav button says **Open ALKÉ** and goes to the app's sign-in when signed out and
   to the app when signed in; "Log in" stays in the menu.
3. **Brand kit page and invite card.** `/brand/` and its downloadable zip, plus the invite preview
   card (`og/join.png`), are the old violet look. Rebuild them in this pass, or park them?
4. **Bitcoin chapters.** The brief bans comparisons with other coins. The Story section ("Bitcoin
   showed the way") is about how networks grow, not price, and carries a disclaimer. Keep it as is?
