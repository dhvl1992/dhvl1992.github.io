# dhvl1992 — Design rules

Every app in this project follows ONE look: iPhone-style — premium, calm, easy on the eyes, light or dark with the phone.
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
**The feel:** like a good iPhone app — premium because it is calm, clear and consistent, not because it is decorated.
Easy on the eyes every day: light in the day, dark at night, **following the phone's own setting**.

1. **Colors** — iOS system palette. Light: grey page `#f2f2f7`, white cards, text `#1c1c1e` (soft, not pure black), grey `#6e6e73`.
   Dark: black page, `#1c1c1e` cards, text `#f2f2f7`. **One accent only: iOS blue** (`#007aff` / `#0a84ff` dark).
   Green (`--good`) only for positive numbers, red (`--warn`) only for problems. Pages declare `color-scheme: light dark`.
2. **Font** — the phone's own font (`--font`): San Francisco on iPhone, Roboto on Android. Nothing to download.
   - Large page title 34px bold (`.title`). Section titles 22px bold. Body 17px regular. Secondary 15px. Labels 13px.
   - Hierarchy comes from **weight and size**, not color or capitals. Use CAPS only for small grouped-list labels (`.label`).
3. **Grouped lists** — content sits in white rounded cards on the grey page (iOS "inset grouped"). Rows are split by a thin hairline (`--line`), not boxes.
4. **Space** — 8-point scale: 8 / 16 / 24 / 32 / 48 / 72. 20px side margins on phones.
5. **Shape** — soft rounded corners: cards 16px, buttons 12px, fields 10px, switches 9px. Shadows almost invisible (none in dark mode).
6. **Controls** — buttons are filled and 50px tall (`.btn-primary` blue, `.btn` grey with blue text). Switches are the iOS segmented control (`.seg`).
   Fields are soft grey fills (`.input`). Every tap target is at least 44px.
7. **Few things per screen.** One title, one short line of help, then the content.
8. **Icons** — soft rounded tile, dark shapes, at most one blue shape. Drawn as inline SVG.
9. **Every app loads `/topbar.js`.** The frosted top bar is the way home — no separate "← All apps" link.
10. **One app, not many.** Apps link `/manifest.json` (the hub's). No app has its own manifest, so the phone installs only "dhvl1992".
11. **No third-party scripts or fonts** (no CDNs, ads, analytics). All apps share this website, so any script could read your MyBrain login.
    Copy libraries into the repo instead (like `mybrain/vendor/`).
12. **Offline apps** (with a caching service worker) must also cache `/theme.css`, `/topbar.js` and `/apps.js`.

## Adding a new app
1. Make its own repo **with a lowercase name** (web addresses are case-sensitive: `Reelscribe` ≠ `reelscribe`), turn on GitHub Pages (Settings → Pages → `main` / root).
2. Copy `_template/index.html` from this repo as its starting page (theme, manifest and top bar already linked).
3. Add one line to `HUB.apps` in this repo's `apps.js` (+ an icon in `HUB.icons`). It then shows on the home page AND in the top bar.
