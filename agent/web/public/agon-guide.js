/*
 * Agon's spoken guide (Paulo, 2026-12-02: "We also need a vocalized guidance for when people get
 * in the Agon, so users know how to navigate it.").
 *
 * The pilgrimage's narrator (scripts/make_guide_voice.py → /voice/agon-guide-pythia.m4a, −20 LUFS)
 * speaks once, the first time the Agon screen opens, including /agon opened from a shared link.
 * A Skip control stops it; the "Hear the guide" button beside Share plays it again. It honours the
 * app's voice setting (localStorage pm-guide-voice = "off") and, when the browser blocks autoplay,
 * waits for the visitor's first tap or key.
 */
(function () {
  var SEEN_KEY = "pm-agon-guide-seen";
  var CLIP = "/voice/agon-guide-pythia.m4a";
  var LINES = [
    "Welcome to Agon, the gathering.",
    "Venues, promoters, backers and crew show themselves here. Choose the box that fits you, and fill in a short form to enroll. Nothing is shared until you send it.",
    "To bring someone in, tap Share this link. The guide button plays this again.",
  ];

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function voiceOn() { return get("pm-guide-voice") !== "off"; }

  var audio = null;
  var bar = null;
  var waitingForGesture = false;

  function css() {
    if (document.getElementById("agon-guide-css")) return;
    var s = document.createElement("style");
    s.id = "agon-guide-css";
    s.textContent =
      ".agguide{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);" +
      "z-index:60;width:min(92vw,520px);display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border-radius:12px;" +
      "background:rgba(14,12,24,.92);border:1px solid rgba(201,162,74,.45);color:#ece6d6;backdrop-filter:blur(6px);" +
      "font:400 14px/1.45 Georgia,'Times New Roman',serif;box-shadow:0 8px 30px rgba(0,0,0,.5)}" +
      ".agguide p{margin:0;flex:1}" +
      ".agguide button{flex:none;min-height:36px;padding:0 12px;border-radius:8px;border:1px solid rgba(201,162,74,.55);" +
      "background:transparent;color:#e9d39a;font:600 11px/1 'Geist Mono',ui-monospace,monospace;letter-spacing:.14em;" +
      "text-transform:uppercase;cursor:pointer}" +
      ".agguidebtn{margin-top:4px;background:none;border:0;color:var(--ag-ink-soft,#bdb6a4);cursor:pointer;" +
      "font:400 11px/1.2 'Geist Mono',ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;min-height:32px}" +
      ".agguidebtn:hover{color:var(--ag-ink-bright,#fff)}";
    document.head.appendChild(s);
  }

  function hideBar() {
    if (bar) { bar.remove(); bar = null; }
  }

  function stop(markSeen) {
    if (audio) { audio.pause(); audio = null; }
    hideBar();
    if (markSeen) set(SEEN_KEY, "1");
  }

  function showBar() {
    css();
    hideBar();
    bar = document.createElement("div");
    bar.className = "agguide";
    bar.setAttribute("role", "status");
    bar.setAttribute("aria-live", "polite");
    var p = document.createElement("p");
    p.textContent = LINES[0];
    var skip = document.createElement("button");
    skip.type = "button";
    skip.textContent = "Skip";
    skip.addEventListener("click", function (e) { e.stopPropagation(); stop(true); });
    bar.appendChild(p);
    bar.appendChild(skip);
    document.body.appendChild(bar);
    return p;
  }

  function play() {
    stop(false);
    var p = showBar();
    audio = new Audio(CLIP);
    audio.preload = "auto";
    var a = audio;
    // Caption follows the three spoken sentences by their share of the clip.
    a.addEventListener("timeupdate", function () {
      if (!a.duration) return;
      var f = a.currentTime / a.duration;
      p.textContent = LINES[f < 0.13 ? 0 : f < 0.72 ? 1 : 2];
    });
    a.addEventListener("ended", function () { if (audio === a) stop(true); });
    var started = a.play();
    if (started && started.catch) {
      started.catch(function () {
        // Autoplay blocked: keep the caption, speak on the first tap or key.
        if (audio !== a) return;
        if (waitingForGesture) return;
        waitingForGesture = true;
        var go = function (e) {
          if (bar && e && e.target && bar.contains(e.target)) return;
          window.removeEventListener("pointerdown", go, true);
          window.removeEventListener("keydown", go, true);
          waitingForGesture = false;
          if (audio === a) a.play().catch(function () { stop(false); });
        };
        window.addEventListener("pointerdown", go, true);
        window.addEventListener("keydown", go, true);
      });
    }
  }

  function addReplayButton() {
    var share = document.querySelector("#screen-tonal .agshare");
    if (!share || document.getElementById("agguide-btn")) return;
    css();
    var b = document.createElement("button");
    b.type = "button";
    b.id = "agguide-btn";
    b.className = "agguidebtn";
    b.innerHTML = '<span aria-hidden="true">&#x266A;</span> Hear the guide';
    b.addEventListener("click", function () { play(); });
    share.appendChild(b);
  }

  function onAgon() {
    addReplayButton();
    // /agon opens with a splash; the guide speaks after it, not under it.
    if (document.documentElement.classList.contains("agon-solo") && !window.agonSplashDone) {
      window.addEventListener("agon-splash-done", onAgon, { once: true });
      return;
    }
    if (get(SEEN_KEY) === "1" || !voiceOn()) return;
    play();
  }

  function watch() {
    var scr = document.getElementById("screen-tonal");
    if (!scr) return;
    var was = scr.classList.contains("active");
    if (was) onAgon();
    new MutationObserver(function () {
      var now = scr.classList.contains("active");
      if (now && !was) onAgon();
      if (!now && was) stop(false);
      was = now;
    }).observe(scr, { attributes: true, attributeFilter: ["class"] });
  }

  window.agonGuide = { play: play, stop: function () { stop(false); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
  else watch();
})();
