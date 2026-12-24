/*
 * /agon, the only door that is open (Paulo, 2026-12-04): film, then a short title card, then the spoken guide, then the lobby.
 * The lobby is the Agon page itself (venue, promoter, backer, crew) standing on the film's last frame.
 * Only runs on the direct link (html.agon-solo).
 */
(function () {
  var root = document.documentElement;
  if (!root.classList.contains("agon-solo")) return;


  function css() {
    var st = document.createElement("style");
    st.textContent =
      "#agon-amph{position:fixed;inset:0;z-index:0;pointer-events:none;background:#05040c}" +
      "#agon-amph img{width:100%;height:100%;object-fit:cover;object-position:center center;display:block}" +
      "#agon-amph::after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,rgba(5,4,12,.34) 0%,rgba(5,4,12,.08) 42%,rgba(5,4,12,.40) 100%)}" +
      "html.agon-solo body,html.agon-solo #screen-tonal{background:transparent!important}" +
      "html.agon-solo #screen-tonal{position:relative;z-index:2}" +
      "html.agon-solo .backhome{display:none!important}" +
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
    bg.innerHTML = '<img src="/agon-last-frame.jpg?v=2026-12-05h" alt="">';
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
      sp.innerHTML = '<video autoplay muted playsinline webkit-playsinline preload="auto" poster="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">' +
        '<source src="/agon-intro-g.mp4?v=2026-12-05h" type="video/mp4"></video>' +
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
