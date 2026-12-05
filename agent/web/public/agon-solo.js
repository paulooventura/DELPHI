/*
 * /agon, the only door that is open (Paulo, 2026-12-04): film, then a short title card, then the spoken guide, then the lobby.
 * The lobby is the Agon page itself (venue, promoter, backer, crew) standing in front of Delphi's amphitheatre.
 * Only runs on the direct link (html.agon-solo). The amphitheatre is drawn here as an SVG, so no image file is needed.
 */
(function () {
  var root = document.documentElement;
  if (!root.classList.contains("agon-solo")) return;

  function amphitheatre() {
    var W = 1600, H = 900, cx = 800, cy = 820;
    var s = [];
    s.push('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true">');
    s.push('<defs>' +
      '<linearGradient id="agsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05040c"/><stop offset=".55" stop-color="#17133a"/><stop offset="1" stop-color="#3b2a63"/></linearGradient>' +
      '<radialGradient id="agmoon" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#f4eeff" stop-opacity=".95"/><stop offset=".25" stop-color="#b9a8ff" stop-opacity=".35"/><stop offset="1" stop-color="#8a7bff" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="agfloor" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e9d39a" stop-opacity=".55"/><stop offset="1" stop-color="#e9d39a" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="agstone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6c6489"/><stop offset="1" stop-color="#2a2540"/></linearGradient>' +
      '</defs>');
    s.push('<rect width="' + W + '" height="' + H + '" fill="url(#agsky)"/>');
    // stars, placed by a fixed formula so the sky never changes between visits
    for (var i = 0; i < 90; i++) {
      var x = (i * 977) % W, y = (i * 389) % 360, r = 0.5 + ((i * 7) % 5) * 0.28;
      s.push('<circle cx="' + x + '" cy="' + y + '" r="' + r.toFixed(2) + '" fill="#efeaff" opacity="' + (0.25 + ((i * 13) % 6) * 0.1).toFixed(2) + '"/>');
    }
    s.push('<circle cx="1220" cy="150" r="190" fill="url(#agmoon)"/><circle cx="1220" cy="150" r="30" fill="#f7f2ff"/>');
    // Parnassus: two ridges behind the seats
    s.push('<path d="M0 470 L170 380 L300 430 L470 300 L620 390 L800 260 L980 370 L1130 300 L1300 400 L1450 330 L1600 420 L1600 900 L0 900Z" fill="#1d1844"/>');
    s.push('<path d="M0 560 L220 470 L380 520 L560 430 L760 520 L940 450 L1120 540 L1330 470 L1600 560 L1600 900 L0 900Z" fill="#141033"/>');
    // seating: tiers are bands between arcs, widening as they climb
    var rows = 17, x0 = 150, y0 = 36, dx = 41, dy = 33;
    function arc(k) {
      var rx = x0 + k * dx, ry = y0 + k * dy;
      return { rx: rx, ry: ry };
    }
    for (var k = rows - 1; k >= 0; k--) {
      var o = arc(k + 1), n = arc(k);
      var shade = 0.55 + 0.45 * (k / rows);
      var d = 'M' + (cx - o.rx) + ' ' + cy + ' A' + o.rx + ' ' + o.ry + ' 0 0 1 ' + (cx + o.rx) + ' ' + cy +
        ' L' + (cx + n.rx) + ' ' + cy + ' A' + n.rx + ' ' + n.ry + ' 0 0 0 ' + (cx - n.rx) + ' ' + cy + 'Z';
      s.push('<path d="' + d + '" fill="url(#agstone)" opacity="' + shade.toFixed(2) + '"/>');
      s.push('<path d="M' + (cx - o.rx) + ' ' + cy + ' A' + o.rx + ' ' + o.ry + ' 0 0 1 ' + (cx + o.rx) + ' ' + cy +
        '" fill="none" stroke="#b6a9ff" stroke-opacity="' + (0.10 + 0.22 * (1 - k / rows)).toFixed(2) + '" stroke-width="1.6"/>');
    }
    // stairways: eight wedges
    var outer = arc(rows), inner = arc(0);
    for (var a = 1; a < 8; a++) {
      var t = Math.PI * a / 8;
      var cs = Math.cos(t), sn = Math.sin(t);
      s.push('<line x1="' + (cx - inner.rx * cs).toFixed(1) + '" y1="' + (cy - inner.ry * sn).toFixed(1) + '" x2="' + (cx - outer.rx * cs).toFixed(1) +
        '" y2="' + (cy - outer.ry * sn).toFixed(1) + '" stroke="#0d0a22" stroke-opacity=".75" stroke-width="3"/>');
    }
    // cypress trees on the rim
    [[170, 600], [260, 520], [1340, 520], [1440, 600], [90, 700], [1510, 700]].forEach(function (p) {
      s.push('<path d="M' + p[0] + ' ' + p[1] + ' q-16 -70 0 -150 q16 80 0 150Z" fill="#0b0a1c"/>');
    });
    // orchestra: the dancing floor, lit
    s.push('<ellipse cx="' + cx + '" cy="' + (cy + 12) + '" rx="' + (inner.rx + 60) + '" ry="' + (inner.ry + 48) + '" fill="#0a0817"/>');
    s.push('<ellipse cx="' + cx + '" cy="' + (cy + 12) + '" rx="' + (inner.rx + 20) + '" ry="' + (inner.ry + 28) + '" fill="url(#agfloor)"/>');
    s.push('<ellipse cx="' + cx + '" cy="' + (cy + 12) + '" rx="' + (inner.rx - 40) + '" ry="' + (inner.ry - 10) + '" fill="none" stroke="#e9d39a" stroke-opacity=".5" stroke-width="2"/>');
    // the stage building: low wall and columns
    s.push('<rect x="' + (cx - 420) + '" y="' + (cy + 46) + '" width="840" height="60" fill="#120f26"/>');
    for (var c = 0; c < 12; c++) {
      var px = cx - 396 + c * 72;
      s.push('<rect x="' + px + '" y="' + (cy + 8) + '" width="14" height="96" fill="#4a4268"/><rect x="' + (px - 5) + '" y="' + (cy + 2) + '" width="24" height="8" fill="#6c6489"/>');
    }
    // torches
    [[cx - 470, cy - 30], [cx + 470, cy - 30], [cx - 250, cy - 110], [cx + 250, cy - 110]].forEach(function (p) {
      s.push('<circle cx="' + p[0] + '" cy="' + p[1] + '" r="34" fill="#e9d39a" opacity=".16"/><circle cx="' + p[0] + '" cy="' + p[1] + '" r="5" fill="#ffe9a8"/>');
    });
    s.push('</svg>');
    return s.join("");
  }

  function css() {
    var st = document.createElement("style");
    st.textContent =
      "#agon-amph{position:fixed;inset:0;z-index:0;pointer-events:none;background:#05040c}" +
      "#agon-amph svg{width:100%;height:100%;display:block}" +
      "#agon-amph::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,4,12,.55) 0%,rgba(5,4,12,.18) 40%,rgba(5,4,12,.62) 100%)}" +
      "html.agon-solo body,html.agon-solo #screen-tonal{background:transparent!important}" +
      "html.agon-solo #screen-tonal,html.agon-solo .screen-chrome{position:relative;z-index:2}" +
      "html.agon-splashing #screen-tonal,html.agon-splashing .screen-chrome{visibility:hidden}" +
      "#agon-splash{position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;" +
      "background:radial-gradient(120% 90% at 50% 45%,rgba(5,4,12,0),rgba(5,4,12,.55));color:#eeecfb;text-align:center;" +
      "opacity:0;transition:opacity 1s ease;cursor:pointer;padding:0 16px}" +
      "#agon-splash.on{opacity:1}#agon-splash.off{opacity:0;pointer-events:none}" +
      "#agon-splash .agsp-card{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;gap:10px;" +
      "width:min(92vw,520px);padding:38px 28px 30px;border-radius:16px;" +
      "background:linear-gradient(180deg,rgba(7,7,9,.42) 0%,rgba(7,7,9,.78) 62%,rgba(3,3,4,.92) 100%)," +
      "radial-gradient(120% 90% at 20% 0%,rgba(138,123,255,.38),transparent 60%),url('/allow-access-gem.jpg') center 35%/cover;" +
      "box-shadow:inset 0 1px 1px rgba(160,146,255,.34),inset 0 0 0 1px rgba(140,124,255,.40),inset 0 -14px 30px rgba(0,0,0,.55),0 18px 50px rgba(0,0,0,.6)}" +
      "#agon-splash .agsp-k{font:600 11px/1 'Geist Mono',ui-monospace,monospace;letter-spacing:.32em;text-transform:uppercase;color:#a99cff}" +
      "#agon-splash h1{margin:6px 0 0;font:500 clamp(48px,13vw,96px)/1 'Bodoni Moda',Georgia,serif;letter-spacing:.14em;text-indent:.14em}" +
      "#agon-splash .agsp-s{font:italic 400 clamp(15px,3.6vw,22px)/1.3 'Bodoni Moda',Georgia,serif;color:#d3d0e2;letter-spacing:.08em}" +
      "#agon-splash .agsp-t{margin-top:20px;font:400 11px/1 'Geist Mono',ui-monospace,monospace;letter-spacing:.2em;text-transform:uppercase;color:#8f8ca3}" +
      "#agon-splash.film{background:#000;padding:0;cursor:default}" +
      "#agon-splash.film video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#000;pointer-events:none}" +
      "#agon-splash .agsp-mark{position:absolute;left:0;right:0;bottom:max(48px,calc(18px + env(safe-area-inset-bottom,0px)));z-index:3;" +
      "font:500 clamp(28px,8vw,56px)/1 'Bodoni Moda',Georgia,serif;letter-spacing:.28em;text-indent:.28em;opacity:0;transition:opacity .7s ease}" +
      "#agon-splash.film.on .agsp-mark{opacity:1}" +
      "#agon-splash.film .agsp-t{position:absolute;left:0;right:0;bottom:max(112px,calc(82px + env(safe-area-inset-bottom,0px)));z-index:3;margin:0;color:rgba(255,248,240,.82)}" +
      "@media (prefers-reduced-motion:reduce){#agon-splash{transition:none}}";
    document.head.appendChild(st);
  }

  var SEEN_KEY = "delphi-agon-intro-seen";
  function markSeen() {
    try { sessionStorage.setItem(SEEN_KEY, "1"); } catch (e) { /* private mode */ }
  }
  function reduced() {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }
  function release() {
    root.classList.remove("agon-splashing");
    window.agonSplashDone = true;
    window.dispatchEvent(new Event("agon-splash-done"));
  }

  var CARD = '<div class="agsp-card"><span class="agsp-k">Pneuma Mundi &middot; Delphi</span><h1>AGON</h1>' +
    '<span class="agsp-s">Show Thyself</span></div>';

  function boot() {
    css();
    var bg = document.createElement("div");
    bg.id = "agon-amph";
    bg.innerHTML = amphitheatre();
    document.body.insertBefore(bg, document.body.firstChild);

    var sp = document.createElement("div");
    sp.id = "agon-splash";
    sp.setAttribute("role", "button");
    sp.setAttribute("tabindex", "0");
    document.body.appendChild(sp);

    // The film always plays first. A system "reduce motion" setting used to skip it and
    // open on the title card; that setting still skips the fade, not the movie.
    var stage = "film";
    var done = false;
    var timer = 0;
    function paintFilm() {
      sp.className = reduced() ? "film on" : "film";
      sp.removeAttribute("role");
      sp.setAttribute("aria-label", "Agon opening film.");
      sp.innerHTML = '<video autoplay muted playsinline webkit-playsinline preload="auto">' +
        '<source src="/agon-intro-g.mp4" type="video/mp4"></video>' +
        '<div class="agsp-mark">AGON</div>';
      var video = sp.querySelector("video");
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      function armEnd() {
        if (stage !== "film") return;
        var d = video.duration;
        if (!(d > 0.4) || !isFinite(d)) return;
        clearTimeout(timer);
        timer = setTimeout(toCard, Math.ceil(d * 1000) + 300);
      }
      video.addEventListener("loadedmetadata", armEnd);
      video.addEventListener("durationchange", armEnd);
      video.addEventListener("ended", toCard);
      function tryPlay() {
        var started = video.play();
        if (started && started.catch) started.catch(function () { /* keep the film up; ended or the cap moves on */ });
      }
      video.addEventListener("canplay", tryPlay);
      tryPlay();
      if (!reduced()) requestAnimationFrame(function () { sp.classList.add("on"); });
      timer = setTimeout(toCard, 12000);
    }
    function paintCard() {
      sp.className = "on";
      sp.setAttribute("role", "button");
      sp.setAttribute("aria-label", "Agon. Show Thyself.");
      sp.innerHTML = CARD;
      timer = setTimeout(leave, 2400);
    }
    function toCard() {
      if (stage !== "film") return;
      stage = "card";
      clearTimeout(timer);
      paintCard();
    }
    function leave() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      markSeen();
      sp.classList.remove("on");
      sp.classList.add("off");
      release();
      setTimeout(function () { if (sp.parentNode) sp.remove(); }, 1200);
    }
    function advance() {
      if (stage === "film") return;
      leave();
    }
    sp.addEventListener("pointerdown", advance);
    sp.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") { e.preventDefault(); advance(); }
    });
    paintFilm();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
