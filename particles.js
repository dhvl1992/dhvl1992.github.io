// =========================================================
// dhvl1992 — slow particles + colour shifts behind every app (single source of truth)
// Loaded by /topbar.js, so every app gets it. Change this file once → every app changes.
//
// - Three depth layers (far / middle / near): far ones are tiny and slow, near ones bigger and softer.
// - A gentle parallax: layers shift a little with scroll (phones) and the mouse (computers) → a nudge of 3D.
// - Colour = the page's own accent (each app's hue), read again when the hue changes.
// - Sits behind everything (z-index:-1, no clicks). Pauses when the tab is hidden or an app goes
//   full screen (topbar:off). If the phone asks for reduced motion, they still drift, at half speed.
// - Colour shifts: every tap/click moves the whole page to a new hue from the reader's colour series,
//   fading smoothly. Text stays warm white on a deep field, so it is always easy to read.
// - An app can opt out:  window.__noParticles = true  (no particles) or  window.__noHueShift = true  (no colour shifts),
//   set before /topbar.js.
// =========================================================
(function () {
  if (window.__particles) return;
  window.__particles = true;

  // ---------- Colour shifts ----------
  // Register --h as a number so the browser can fade it: every colour in theme.css follows smoothly.
  try { CSS.registerProperty({ name: "--h", syntax: "<number>", inherits: true, initialValue: "230" }); } catch (e) {}
  const root = document.documentElement;
  root.style.setProperty("transition", "--h 1.4s ease");
  const SERIES = [218, 265, 176, 338, 28, 148, 196, 300, 8, 122, 240, 46]; // same series as Quiet Reader's scenes
  const hueNow = () => parseFloat(getComputedStyle(root).getPropertyValue("--h")) || 230;
  function shiftHue() {
    const now = hueNow();
    const far = SERIES.filter((h) => Math.min(Math.abs(h - now), 360 - Math.abs(h - now)) > 45);
    root.style.setProperty("--h", far[Math.floor(Math.random() * far.length)]);
  }
  window.__shiftHue = shiftHue;
  if (!window.__noHueShift) document.addEventListener("click", (e) => {
    if (window.__topbarOff) return;                                         // full-screen modes keep their own colours
    if (e.target.closest && e.target.closest("input, textarea, select, [contenteditable]")) return;
    shiftHue();
  });
  if (window.__noParticles) return;

  const slow = matchMedia("(prefers-reduced-motion: reduce)").matches ? .5 : 1; // calmer, but never frozen
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  const lock = { position: "fixed", inset: "0", width: "100vw", height: "100vh", "z-index": "-1", "pointer-events": "none",
                 display: "block", opacity: "0", transition: "opacity 1.6s ease" };
  for (const [k, v] of Object.entries(lock)) cv.style.setProperty(k, v, "important");
  document.body.prepend(cv);
  const ctx = cv.getContext("2d");

  // Accent colour of this page (works for hsl(var(--h) …) formulas too)
  const probe = document.createElement("i");
  probe.style.display = "none"; document.body.appendChild(probe);
  let rgb = [190, 200, 255];
  function readColour() {
    probe.style.color = "var(--accent, #bcc8ff)";
    const m = getComputedStyle(probe).color.match(/[\d.]+/g);
    if (m) rgb = m.slice(0, 3).map(Number);
  }
  readColour();  // read again every few frames, so the particles follow a hue while it fades

  // depth: z = 0 (far) … 1 (near)
  const LAYERS = [{ z: .15, share: .55 }, { z: .5, share: .3 }, { z: 1, share: .15 }];
  let W = 0, H = 0, dpr = 1, dots = [];
  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.max(28, Math.min(90, (W * H) / 16000)));
    if (dots.length !== n) {
      dots = [];
      for (let i = 0; i < n; i++) {
        let r = Math.random(), L = LAYERS[0];
        for (const l of LAYERS) { if (r < l.share) { L = l; break; } r -= l.share; }
        dots.push({
          x: Math.random() * W, y: Math.random() * H, z: L.z,
          r: .7 + L.z * 2 + Math.random() * .6,           // radius in px
          vy: -(12 + L.z * 30) * (.6 + Math.random() * .8), // px per second, upward (slow, but clearly moving)
          wob: Math.random() * Math.PI * 2, wobS: .15 + Math.random() * .25,
          tw: Math.random() * Math.PI * 2, twS: .4 + Math.random() * .8,
          a: .22 + L.z * .42                              // brightness
        });
      }
    }
  }
  size();
  addEventListener("resize", size);

  // parallax targets
  let mx = 0, my = 0, px = 0, py = 0;
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") { mx = (e.clientX / W - .5); my = (e.clientY / H - .5); } }, { passive: true });

  let last = performance.now(), running = false, off = false, tick = 0;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(.05, (now - last) / 1000) * slow; last = now;
    if (++tick % 6 === 0) readColour();
    draw(dt);
    requestAnimationFrame(frame);
  }
  function draw(dt) {
    px += (mx - px) * .03; py += (my - py) * .03;
    const sy = (window.scrollY || 0);
    ctx.clearRect(0, 0, W, H);
    const [r, g, b] = rgb;
    for (const d of dots) {
      d.y += d.vy * dt; d.wob += d.wobS * dt; d.tw += d.twS * dt;
      if (d.y < -10) { d.y = H + 10; d.x = Math.random() * W; }
      const shiftX = -px * 26 * d.z + Math.sin(d.wob) * 14 * d.z;
      const shiftY = -py * 18 * d.z - ((sy * .06 * d.z) % (H + 20));
      let y = d.y + shiftY; if (y < -10) y += H + 20;
      const x = d.x + shiftX;
      const a = d.a * (.65 + .35 * Math.sin(d.tw));
      if (d.z > .9) {          // near: soft glow
        const gr = ctx.createRadialGradient(x, y, 0, x, y, d.r * 4);
        gr.addColorStop(0, `rgba(${r},${g},${b},${a})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, d.r * 4, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = `rgba(${r},${g},${b},${a})`;
        ctx.beginPath(); ctx.arc(x, y, d.r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  function start() {
    if (off || document.hidden) return;
    cv.style.setProperty("opacity", "1", "important");
    if (running) return;
    running = true; last = performance.now(); requestAnimationFrame(frame);
  }
  function stop() { running = false; }
  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  // Full-screen modes (reader, games) cover the page: no need to animate behind them
  document.addEventListener("topbar:off", () => { off = true; stop(); cv.style.setProperty("opacity", "0", "important"); });
  document.addEventListener("topbar:on", () => { off = false; start(); });
  if (window.__topbarOff) off = true;
  start();
})();
