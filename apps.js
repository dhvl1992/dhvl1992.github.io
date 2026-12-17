// =========================================================
// dhvl1992 — the ONE list of apps (single source of truth)
// Used by the home page grid AND the shared top bar (/topbar.js).
// Add a new app = add one line to HUB.apps below (+ an icon in HUB.icons).
// group: "utility" = small tools. They share ONE "Utility" scene on the home page instead of a full scene each.
// =========================================================
(function () {
  // Shapes use the tile's own colours (--ti ink, --ta accent) so each app tile shows its own hue.
  const K = "var(--ti, var(--ink, #f7f3ea))", A = "var(--ta, var(--accent, #9fb4ff))", S = "var(--tb, var(--soft, rgba(255,255,255,.08)))";
  window.HUB = {
    name: "dhvl1992",
    home: "/",
    // Logo: 4 rounded squares on a deep gradient in the page's own hue
    logo: `<defs><linearGradient id="dlg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(var(--h, 230) 70% 62%)"/><stop offset="1" stop-color="hsl(var(--h, 230) 60% 34%)"/></linearGradient></defs>
      <rect width="64" height="64" rx="15" fill="url(#dlg)"/>
      <rect x="16" y="16" width="14" height="14" rx="4" fill="#fff"/><rect x="34" y="16" width="14" height="14" rx="4" fill="#fff" opacity=".55"/>
      <rect x="16" y="34" width="14" height="14" rx="4" fill="#fff" opacity=".55"/><rect x="34" y="34" width="14" height="14" rx="4" fill="#fff"/>`,
    // Icons: soft rounded tile in the app's hue, warm-white shapes, at most one accent shape (see DESIGN.md)
    icons: {
      brain: `<rect x="14" y="15" width="8" height="8" rx="2" fill="${A}"/><rect x="26" y="17" width="24" height="4" rx="2" fill="${K}"/>
              <rect x="14" y="28" width="8" height="8" rx="2" fill="${A}"/><rect x="26" y="30" width="24" height="4" rx="2" fill="${K}"/>
              <rect x="14" y="41" width="8" height="8" rx="2" fill="${K}"/><rect x="26" y="43" width="16" height="4" rx="2" fill="${K}"/>`,
      sip:   `<rect x="14" y="36" width="9" height="14" rx="2.5" fill="${K}"/><rect x="27.5" y="27" width="9" height="23" rx="2.5" fill="${K}"/>
              <rect x="41" y="16" width="9" height="34" rx="2.5" fill="${A}"/>`,
      book:  `<path d="M12 19 Q22 15 31 19 V48 Q22 44 12 48 Z" fill="${K}"/><path d="M33 19 Q42 15 52 19 V48 Q42 44 33 48 Z" fill="${A}"/>`,
      pdf:   `<rect x="12" y="11" width="24" height="31" rx="4" fill="${K}"/>
              <rect x="26" y="26" width="27" height="27" rx="5" fill="${A}" stroke="var(--tb, var(--surface, #2a2f45))" stroke-width="3"/>
              <path d="M31 48 L38 39 L42 44 L45 41 L49 48 Z" fill="${K}"/>`,
      // play → lines of text
      reel:  `<path d="M13 20.5 Q13 17 16 18.7 L28 25.7 Q31 27.5 28 29.3 L16 36.3 Q13 38 13 34.5 Z" fill="${K}"/>
              <rect x="34" y="19" width="17" height="5" rx="2.5" fill="${A}"/><rect x="34" y="27" width="17" height="5" rx="2.5" fill="${K}"/>
              <rect x="34" y="35" width="11" height="5" rx="2.5" fill="${K}"/><rect x="13" y="43" width="38" height="5" rx="2.5" fill="${K}"/>`,
      // wallet with a blue clasp
      wallet: `<rect x="11" y="17" width="42" height="32" rx="7" fill="${K}"/><rect x="34" y="26" width="19" height="14" rx="5" fill="${A}"/>
              <circle cx="41" cy="33" r="2.5" fill="var(--tb, var(--surface, #2a2f45))"/>`,
      // week grid, one filled slot
      table: `<rect x="12" y="14" width="40" height="7" rx="3" fill="${K}"/><rect x="12" y="25" width="11" height="11" rx="3" fill="${K}"/>
              <rect x="26.5" y="25" width="11" height="25" rx="3" fill="${A}"/><rect x="41" y="25" width="11" height="11" rx="3" fill="${K}"/>
              <rect x="12" y="39" width="11" height="11" rx="3" fill="${K}"/><rect x="41" y="39" width="11" height="11" rx="3" fill="${K}"/>`,
      // pentagon of five dots, one blue
      game:  `<path d="M32 12 L51 26 L44 49 L20 49 L13 26 Z" fill="none" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>
              <circle cx="32" cy="12" r="5" fill="${K}"/><circle cx="51" cy="26" r="5" fill="${A}"/><circle cx="44" cy="49" r="5" fill="${K}"/>
              <circle cx="20" cy="49" r="5" fill="${K}"/><circle cx="13" cy="26" r="5" fill="${K}"/>`,
    },
    // hue = the app's own colour (0–360). theme.css builds every colour from it.
    hue: 230,
    apps: [
      { name: "MyBrain",        desc: "To-do + notes",        icon: "brain", url: "/mybrain/",   hue: 265 },
      { name: "Investing",      desc: "ETF SIP + momentum",   icon: "sip",   url: "/sipcalc/",   hue: 196 },
      { name: "Expenses",       desc: "Where money goes",     icon: "wallet", url: "/expenses/", hue: 28 },
      { name: "Quiet Reader",   desc: "Markdown book reader", icon: "book",  url: "/reader/",    hue: 218 },
      { name: "Timetable",      desc: "Plan the college week", icon: "table", url: "/timetable/", hue: 88 },
      { name: "PDF to JPG",     desc: "Pages to images",      icon: "pdf",   url: "/pdf2jpg/",   hue: 338, group: "utility" },
      { name: "ReelScribe",     desc: "Reel / voice → text",  icon: "reel",  url: "/Reelscribe/", hue: 300, group: "utility" }, // repo name has a capital R; web addresses are case-sensitive
      { name: "Game Time",      desc: "Calm, clever games",   icon: "game",  url: "/games/",     hue: 148 },
    ],
  };
  // Which app is this page? (longest matching address wins)
  const path = location.pathname.toLowerCase(); // ignore capital letters (repo "Reelscribe" vs link "/reelscribe/")
  HUB.current = HUB.apps.filter((a) => path.startsWith(a.url.toLowerCase())).sort((a, b) => b.url.length - a.url.length)[0] || null;
  // An icon tile. With a hue it is drawn in that app's colours (home grid); without, in the page's own.
  HUB.tile = (k, cls = "ico", hue) => {
    const st = hue == null ? "" : ` style="--tb:hsl(${hue} 40% 26%);--ti:#f7f3ea;--ta:hsl(${hue} 92% 74%)"`;
    return `<svg class="${cls}" viewBox="0 0 64 64"${st}><rect width="64" height="64" rx="15" fill="${S}"/>${HUB.icons[k] || ""}</svg>`;
  };
  // Paint this page in its app's hue (apps may already set it on <html style="--h:…"> for the first paint)
  const hue = HUB.current ? HUB.current.hue : (path === "/" || path === "/index.html" ? HUB.hue : null);
  if (hue != null && !document.documentElement.style.getPropertyValue("--h")) document.documentElement.style.setProperty("--h", hue);
})();
