# dhvl1992 — Design rules

Every app in this project follows ONE look: **Stage** — a deep colour field, warm white text, soft glass cards and one bright accent.
Clean, breathable, soothing to the eyes, day and night. It began as the Quiet Reader's reading stage.
The values live in [`theme.css`](theme.css). Do not invent new colors, fonts or sizes in an app.

**Each app has its own colour.** Every colour in `theme.css` is made from one number, the hue `--h` (0–360).
An app's hue is set in `apps.js` (`hue:`) and on its own `<html lang="en" style="--h:…">` (so the first paint is right).
Current hues: hub 230 · MyBrain 265 · Investing 196 · Expenses 28 · Quiet Reader 218 · PDF to JPG 338 · ReelScribe 300 · Game Time 148 · Timetable 88.
Pick a new app's hue far from the others.

**Depth and particles — a nudge of 3D, not more.**
- `/particles.js` (loaded by `/topbar.js`, so every app gets it): slow particles in three depth layers, in the app's accent colour,
  with a little parallax on scroll / mouse. They sit behind everything, pause when hidden or in full-screen modes, and stay still for reduced motion.
  For them to show, the deep field is painted on `<html>` and `<body>` stays transparent — don't give `body` a background.
  An app can opt out with `window.__noParticles = true` before `/topbar.js`.
- Cards are lit from above (`--sheen`) with a soft shadow underneath (`--shadow`); `--lift` for something raised further.
  Primary buttons glow softly in the hue; fields look gently pressed in.

**Colour shifts.** Like the reader's scenes, the colour moves: every tap moves the page to a new hue from the series
`218 265 176 338 28 148 196 300 8 122 240 46` (done in `/particles.js`, faded smoothly through a registered `--h`).
Readability never changes: the field is always deep (12% light) and text is always warm white `#f7f3ea`.
Full-screen modes (topbar:off) keep their own colours. Opt out per app with `window.__noHueShift = true`.

**Hub = Scenes.** The home page shows one thing at a time, full screen, snapping as you scroll:
Today → one scene per app (big floating icon, name in Literata, Open button, "Up next") → Utility → Curiosity Feed.
Small tools (`group: "utility"` in `apps.js`: PDF to JPG, ReelScribe) share the one Utility scene, so the home page stays short.
Arriving in a scene moves the page to that scene's hue; a dot rail on the right jumps between scenes.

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

Offline apps (with their own service worker, like Reader and MyBrain) may copy the token formulas
into their own CSS instead of linking — but they must match `theme.css`, and also define the names the top bar reads
(`--ink`, `--surface`, `--soft`, `--line`, `--edge`, `--bar`, `--accent`, `--on-accent`).

## The rules
**The feel:** a quiet stage — premium because it is calm, clear and consistent, not because it is decorated.
Always the deep look (no light mode): the page is a dark field of the app's hue with a soft glow at the top.

1. **Colors** — page `hsl(h 42% 12%)`, cards `hsl(h 30% 18%)` with a thin glass edge, warm white text `#f7f3ea`, muted text tinted by the hue.
   **One accent only: a bright version of the app's hue** (`--accent`, text on it is dark: `--on-accent`). Never white text on the accent.
   Green (`--good`) only for positive numbers, soft red (`--warn`) only for problems. Pages declare `color-scheme: dark`.
2. **Font** — the phone's own font (`--font`) for everything you tap and scan. **Literata** (`--serif`, hosted in `/fonts/`) for big page titles and long reading.
   - Large page title 34px Literata 600 (`.title`). Section titles 22px bold. Body 17px regular. Secondary 15px. Labels 13px.
   - Hierarchy comes from **weight and size**, not color or capitals. Use CAPS only for small grouped-list labels (`.label`).
3. **Grouped lists** — content sits in rounded glass cards on the deep page. Rows are split by a thin hairline (`--line`), not boxes.
4. **Space** — 8-point scale: 8 / 16 / 24 / 32 / 48 / 72. 20px side margins on phones.
5. **Shape** — soft rounded corners: cards 18px, buttons 12px, fields 10px, switches 10px. No drop shadows; a 1px glass edge (`--edge`) instead.
6. **Controls** — buttons are filled and 50px tall (`.btn-primary` bright accent with dark text, `.btn` soft fill with accent text). Switches are the segmented control (`.seg`).
   Fields are soft fills with a glass edge (`.input`). Every tap target is at least 44px.
7. **Few things per screen.** One title, one short line of help, then the content.
8. **Icons** — soft rounded tile in the app's hue, warm-white shapes, at most one accent shape. Drawn as inline SVG (`HUB.tile(icon, cls, hue)`).
9. **Every app loads `/topbar.js`.** The frosted top bar is the way home — no separate "← All apps" link.
10. **One app, not many.** Apps link `/manifest.json` (the hub's). No app has its own manifest, so the phone installs only "dhvl1992".
11. **No third-party scripts or fonts** (no CDNs, ads, analytics). All apps share this website, so any script could read your MyBrain login.
    Copy libraries into the repo instead (like `mybrain/vendor/`).
12. **Offline apps** (with a caching service worker) must also cache `/theme.css`, `/topbar.js` and `/apps.js`.

## Adding a new app
1. Make its own repo **with a lowercase name** (web addresses are case-sensitive: `Reelscribe` ≠ `reelscribe`), turn on GitHub Pages (Settings → Pages → `main` / root).
2. Copy `_template/index.html` from this repo as its starting page (theme, manifest and top bar already linked).
3. Add one line to `HUB.apps` in this repo's `apps.js` (+ an icon in `HUB.icons`) **with its own `hue`**, and put the same hue on the app's `<html style="--h:…">`. It then shows on the home page AND in the top bar.
   For a small tool add `group: "utility"` and it goes into the Utility scene instead of getting its own.
