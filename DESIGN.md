# dhvl1992 — Design rules

Every app in this project follows ONE look: thin gold on charcoal — quiet, premium, still easy to read.
The values live in [`theme.css`](theme.css). Do not invent new colors, fonts or sizes in an app.

## How an app uses it — two shared files, one line each
```html
<link rel="stylesheet" href="/theme.css">      <!-- in <head>: colors, font, spacing, shapes -->
<link rel="manifest" href="/manifest.json">    <!-- in <head>: ONE installable app (dhvl1992) for everything -->
...
<script src="/topbar.js"></script>             <!-- end of <body>: the shared top bar -->
```
`/topbar.js` adds the bar (logo + "dhvl1992 › App name" → home, account menu). It reads the app list from `/apps.js`.
Fixed parts of an app (bottom tabs, side panels) should start below the bar: `top: var(--topbar-h)`.
Full-screen modes (reading a book, a game): `window.__topbarOff = true; document.dispatchEvent(new Event("topbar:off"))`,
and `topbar:on` to bring the bar back. `--topbar-h` becomes `0px` while it is off.
Start every new app from [`_template/index.html`](_template/index.html).
Then use the tokens (`var(--bg)`, `var(--accent)` …) and the ready classes:
`.wrap` `.title` `.sub` `.label` `.card` `.btn` `.btn-primary` `.seg` `.input` `.back` `.note` `.muted`.

Offline apps (with their own service worker, like Reader) may copy the token values
into their own CSS instead of linking — but the values must match `theme.css`.

## The rules
**The mood:** a thin gold line on charcoal — like a watch brand or a black-card banking app. Calm comes from empty space.
It must still be a working UI: easy to read, easy to tap.

1. **Colors** — charcoal page with a soft top-light gradient (`--page`), warm ivory text `#ece7dd` (not pure white),
   grey secondary text `#958f85`. **One accent only: soft gold `#c9a96e`**, for the single main action and the signature line.
   Positive numbers may use `--good`, problems `--warn` — nothing else gets color. **Always dark** — pages declare `color-scheme: dark`.
2. **Font** — Montserrat (thin geometric sans), self-hosted at `/fonts/montserrat.woff`.
   - **CAPS + wide letter spacing** only for titles, section labels, buttons, tabs (`--track` .24em, `--track-sm` .18em). The spacing is what reads "premium".
   - **Body text stays normal case, weight 400**, 16px, line height 1.65 — thin caps are a mood, not something to read paragraphs in.
   - Page title 20px weight 300 caps; labels/buttons 11px weight 500 caps.
3. **The gold line** — is both decoration and the input field. A title has a 32px gold line under it (`.title`).
   An input is just a line you write on (`.input`): no box, a gold hairline that brightens on focus.
4. **Space** — 8-point scale: 8 / 16 / 24 / 32 / 48 / 72. Most of the screen is empty on purpose. When unsure, add more space.
5. **Shape** — fine, nearly square edges (2–3px). No pills, no heavy shadows. Separate things with a hairline (`--line`, gold at 16%) or space.
6. **Buttons** — hairline frame, caps. The main button is gold outline + gold text (`.btn-primary`), never a big gold block.
7. **Few things per screen.** One title, one short line of help, then the content.
8. **Icons** — no tile of their own (the card is the frame), quiet grey shapes, at most one gold shape. Drawn as inline SVG.
9. **Every app loads `/topbar.js`.** The bar is the way home — no separate "← All apps" link.
10. **One app, not many.** Apps link `/manifest.json` (the hub's). No app has its own manifest, so the phone installs only "dhvl1992".
11. **No third-party scripts or fonts** (no CDNs, ads, analytics). All apps share this website, so any script could read your MyBrain login.
    Copy libraries and fonts into the repo instead (like `mybrain/vendor/`, `/fonts/`).
12. **Offline apps** (with a caching service worker) must also cache `/theme.css`, `/topbar.js`, `/apps.js` and `/fonts/montserrat.woff`.

## Adding a new app
1. Make its own repo **with a lowercase name** (web addresses are case-sensitive: `Reelscribe` ≠ `reelscribe`), turn on GitHub Pages (Settings → Pages → `main` / root).
2. Copy `_template/index.html` from this repo as its starting page (theme, manifest and top bar already linked).
3. Add one line to `HUB.apps` in this repo's `apps.js` (+ an icon in `HUB.icons`). It then shows on the home page AND in the top bar.
