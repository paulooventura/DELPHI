/*
 * Agon's guided tour (Paulo, 2026-12-04): the Pythia speaks, a cursor walks the page, and the box or area she is
 * describing lights up while each spoken word is highlighted. She "creates" a made-up venue, promoter, backer and
 * crew member in the real forms (nothing is sent: the tour never presses Submit, and the draft is thrown away),
 * then brings you back to the lobby.
 *
 * Script and cues: /agon-tour.json (also read by scripts/make_guide_voice.py to cut the voice).
 * Clips: /voice/agon-tour-<id>-pythia.m4a + .words.json (word timings).
 * Honours the app's voice setting (localStorage pm-guide-voice = "off"): then it only runs from the guide button.
 * Starts once, after the film and title card on /agon. Finishing it, or Skip, stores that this browser has heard it,
 * so the next visit plays the film and title card and then opens the lobby quietly. "Hear the guide" plays it again.
 */
(function () {
  "use strict";
  var SEEN_KEY = "pm-agon-tour-seen";
  var ORDER = ["lobby", "client", "venue", "promoter", "backer", "crew", "role", "privacy", "wrap"];
  try { // test aid: /agon?tourclips=crew,wrap plays only those parts
    var only = new URLSearchParams(location.search).get("tourclips");
    if (only) ORDER = only.split(",").filter(function (x) { return ORDER.indexOf(x) >= 0; });
  } catch (e) { /* ignore */ }

  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function voiceOn() { return get("pm-guide-voice") !== "off"; }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var RATES = [1, 1.2, 1.5, 1.75, 2];
  var RATE_KEY = "pm-guide-rate";
  /** 1× is the recorded pace. Faster steps keep her pitch; the transcript follows the audio clock. */
  function guideRate() {
    var n = parseFloat(get(RATE_KEY));
    for (var i = 0; i < RATES.length; i++) if (Math.abs(RATES[i] - n) < 0.001) return RATES[i];
    return 1;
  }
  function rateLabel(n) { return String(n) + "\u00d7"; }
  function clock(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var s = Math.floor(sec + 0.05);
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }
  var applyingRate = false;
  function applyRate(audio) {
    if (!audio || applyingRate) return;
    applyingRate = true;
    var n = guideRate();
    try {
      audio.preservesPitch = true;
      audio.mozPreservesPitch = true;
      audio.webkitPreservesPitch = true;
      // Seeking resets playbackRate to defaultPlaybackRate, which starts at 1.
      audio.defaultPlaybackRate = n;
      audio.playbackRate = n;
    } catch (e) { /* older browsers still change speed */ }
    applyingRate = false;
  }
  function wait(ms) {
    var n = guideRate();
    return new Promise(function (r) { setTimeout(r, n > 0 ? ms / n : ms); });
  }
  function norm(w) { return String(w).toLowerCase().replace(/[^a-z0-9']/g, ""); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function digits(n) { var s = ""; for (var i = 0; i < n; i++) s += Math.floor(Math.random() * 10); return s; }
  function reduced() { try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } }

  /* ---------- made-up people: drawn from neutral word lists, never real names ---------- */
  var ADJ = ["Quiet", "Copper", "Paper", "Hollow", "Velvet", "Northern", "Glass", "Amber", "Silver", "Low", "Second", "Open"];
  var POOLS = {
    venue: function () { return pick(ADJ) + " " + pick(["Room", "Hall", "Yard", "Loft", "Garden", "Works", "Court", "House", "Ballroom", "Pavilion", "Center", "Arena"]); },
    clientorg: function () { return pick(ADJ) + " " + pick(["Harbor", "Compass", "Meridian", "Summit", "Orchard"]) + " " + pick(["Society", "Association", "Group", "Foundation", "Company"]); },
    when: function () { return pick(["Early next year, dates flexible", "A weekend in spring", "Sometime this autumn", "March, exact days to be set"]); },
    aboutClient: function () { return pick(["A two-day gathering for a few hundred people, with a main room, a few smaller rooms and a live stream.", "A yearly meeting for our members. We need sound, video and a crew to run the rooms.", "A one-night event for our neighborhood, with a small stage and a bar."]); },
    company: function () { return pick(ADJ) + " " + pick(["Lantern", "Signal", "Harbor", "Kite", "Orbit", "Compass"]) + " " + pick(["Collective", "Presents", "Productions", "Staffing", "Event Services"]); },
    alias: function () { return pick(ADJ) + " " + pick(["Heron", "Pebble", "Comet", "Willow", "Anchor", "Lantern"]); },
    person: function () { return "Sample Crew " + digits(4); },
    city: function () { return pick(["Sample City", "Example Town", "Anytown"]); },
    capacity: function () { return pick(["120", "250", "400", "600", "900"]); },
    link: function () { return "example.com/sample"; },
    email: function () { return "sample" + digits(3) + "@example.com"; },
    phone: function () { return "555-01" + digits(2); },
    aboutVenue: function () { return pick(["A hotel ballroom that seats several hundred, with breakout rooms down the hall and a loading dock behind.", "A convention hall with a main stage, a freight elevator and room for a few thousand.", "A small room with a stage at one end and a bar at the other. Open most evenings.", "A converted warehouse with a good sound system and a loading door that opens to the street."]); },
    aboutPromoter: function () { return pick(["We staff conferences and live events: audio, video and stage crews, with a steward on site to keep everyone on time.", "A producer for corporate meetings and the odd festival, with a trusted list of crew.", "A small team that puts on nights for the local scene, mostly live music and dance.", "We organize one night a month, with local acts and a short list of friends on the door."]); },
    aboutCrew: function () { return pick(["Years of conferences and concerts. Audio lead, stage and video, and happy to steward a crew.", "Several years of live shows, mostly sound and stage. I bring my own cables and a steady head.", "I have worked doors, bars and lights for small rooms and the odd festival."]); },
    vision: function () { return pick(["A conference that brings a whole field together, with a crew that is treated well.", "A great gathering, open to everyone, that happens every few years.", "A night where local artists play for their own neighborhood.", "A free afternoon for young players to try a real stage."]); }
  };

  var script = null;
  var ui = null;        // { shield, cursor, bar, title, text, skip, pause }
  var run = null;       // the running tour: { aborted, audio, raf }
  var realConfirm = null;

  /* ---------- finding things on the page ---------- */
  var KIND_LABEL = { client: "Client", venue: "Venue", promoter: "Promoter", backer: "Backer", crew: "Crew" };
  function cardFor(kind) {
    return $$(".agenrollfirst .evccard").filter(function (c) {
      var h = $("h4", c);
      return h && h.textContent.trim() === KIND_LABEL[kind];
    })[0] || null;
  }
  function secFor(prefix) {
    return $$("#modalHost .ensec").filter(function (s) {
      var h = $(".ensechead", s);
      return h && h.textContent.trim().toLowerCase().indexOf(prefix.toLowerCase()) === 0;
    })[0] || null;
  }
  function resolve(spec) {
    if (!spec || spec === "none") return null;
    var k = spec.split(":")[0], v = spec.slice(k.length + 1);
    if (k === "lobby") return $("#tonal-root h1.ttitle") || $("#screen-tonal h1");
    if (k === "cards") return $(".agenrollfirst");
    if (k === "card") return cardFor(v);
    if (k === "share") return $("#agshare-btn");
    if (k === "privacy") return $(".agpriv");
    if (k === "guidebtn") return $("#agguide-btn");
    if (k === "f") { var el = $('#modalHost [data-f="' + v + '"]'); return el ? (el.closest("label") || el) : null; }
    if (k === "sec") return secFor(v);
    if (k === "label") return $$("#modalHost label").filter(function (l) { return l.textContent.indexOf(v) >= 0; })[0] || null;
    if (k === "pres") return $('#modalHost [data-presence="' + v + '"]');
    if (k === "consent") { var c = $('#modalHost input[data-f="consent"]'); return c ? (c.closest("label") || c) : null; }
    if (k === "submit") return $('#modalHost button[type="submit"]');
    if (k === "css") return $(v);
    return null;
  }

  /* ---------- the stage: shield, cursor, caption ---------- */
  function css() {
    if (document.getElementById("agtour-css")) return;
    var s = document.createElement("style");
    s.id = "agtour-css";
    s.textContent =
      "#agtour-shield{position:fixed;inset:0;z-index:100000;background:transparent;cursor:default}" +
      "#agtour-cursor{position:fixed;left:0;top:0;z-index:100002;width:26px;height:26px;pointer-events:none;opacity:0;" +
      "transition:transform .55s cubic-bezier(.4,.1,.2,1),opacity .3s;will-change:transform;filter:drop-shadow(0 2px 4px rgba(0,0,0,.6))}" +
      "#agtour-cursor.pulse::after{content:'';position:absolute;left:-14px;top:-14px;width:30px;height:30px;border-radius:50%;" +
      "border:2px solid #e9d39a;animation:agtourpulse .5s ease-out}" +
      "@keyframes agtourpulse{from{transform:scale(.3);opacity:1}to{transform:scale(1.5);opacity:0}}" +
      ".agtour-hl{position:relative;outline:2px solid #e9d39a!important;outline-offset:4px;border-radius:12px;" +
      "box-shadow:0 0 0 6px rgba(233,211,154,.14),0 0 32px 6px rgba(138,123,255,.55)!important;transition:box-shadow .3s,outline-color .3s}" +
      "#agtour{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:100003;" +
      "width:min(94vw,660px);padding:12px 14px 12px;border-radius:14px;color:#ece6d6;" +
      "background:linear-gradient(180deg,rgba(7,7,9,.86),rgba(3,3,4,.95)),radial-gradient(120% 90% at 20% 0%,rgba(138,123,255,.4),transparent 60%);" +
      "border:1px solid rgba(201,162,74,.5);box-shadow:0 10px 36px rgba(0,0,0,.65);backdrop-filter:blur(6px)}" +
      "#agtour .agt-top{display:flex;align-items:center;gap:10px;margin-bottom:6px}" +
      "#agtour .agt-title{flex:1;font:600 10px/1.2 'Geist Mono',ui-monospace,monospace;letter-spacing:.2em;text-transform:uppercase;color:#a99cff}" +
      "#agtour .agt-speed{min-width:52px;letter-spacing:.06em}" +
      "#agtour .agt-scrub{display:flex;align-items:center;gap:10px;margin:2px 0 4px}" +
      "#agtour .agt-track{position:relative;flex:1;min-width:0}" +
      "#agtour .agt-track input{width:100%;height:28px;margin:0;accent-color:#e9d39a;cursor:pointer}" +
      "#agtour .agt-marks{position:absolute;left:8px;right:8px;top:0;bottom:0;pointer-events:none}" +
      "#agtour .agt-marks i{position:absolute;top:9px;width:1px;height:10px;background:rgba(233,211,154,.75)}" +
      "#agtour .agt-clock{flex:none;min-width:9.4em;text-align:right;font:600 11px/1 'Geist Mono',ui-monospace,monospace;" +
      "letter-spacing:.04em;color:#e9d39a;font-variant-numeric:tabular-nums}" +
      "#agtour .agt-parts{display:flex;gap:10px;overflow-x:auto;margin:0 0 8px;scrollbar-width:none}" +
      "#agtour .agt-parts button{flex:none;min-height:22px;padding:2px 0;border:0;background:transparent;color:#8a8494;" +
      "letter-spacing:.08em;font-size:9px}" +
      "#agtour .agt-parts button.on{color:#e9d39a}" +
      "#agtour button{flex:none;min-height:30px;padding:0 12px;border-radius:8px;border:1px solid rgba(201,162,74,.55);background:transparent;" +
      "color:#e9d39a;font:600 10px/1 'Geist Mono',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}" +
      "#agtour .agt-text{margin:0;font:400 16px/1.5 Georgia,'Times New Roman',serif;color:#b9b3a3}" +
      "#agtour .agt-text span{transition:color .12s,background-color .12s;border-radius:4px;padding:0 1px}" +
      "#agtour .agt-text span.said{color:#e9d39a}" +
      "#agtour .agt-text span.now{color:#0b0b10;background:#e9d39a}" +
      "html.agon-touring #modalHost{padding-bottom:230px}" +
      ".agguidebtn{margin-top:4px;background:none;border:0;color:var(--ag-ink-soft,#bdb6a4);cursor:pointer;" +
      "font:400 11px/1.2 'Geist Mono',ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;min-height:32px}" +
      ".agguidebtn:hover{color:var(--ag-ink-bright,#fff)}";
    document.head.appendChild(s);
  }

  var ARROW = '<svg viewBox="0 0 26 26" width="26" height="26"><path d="M3 2 L3 21 L8 16.5 L11.5 24 L15 22.5 L11.5 15 L18.5 15 Z" fill="#fff" stroke="#0b0b10" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  function buildUi() {
    css();
    var shield = document.createElement("div");
    shield.id = "agtour-shield";
    var cursor = document.createElement("div");
    cursor.id = "agtour-cursor";
    cursor.innerHTML = ARROW;
    var bar = document.createElement("div");
    bar.id = "agtour";
    bar.setAttribute("role", "status");
    bar.setAttribute("aria-live", "off");
    bar.innerHTML = '<div class="agt-top"><span class="agt-title"></span>' +
      '<button type="button" class="agt-speed"></button>' +
      '<button type="button" class="agt-pause">Pause</button><button type="button" class="agt-skip">Skip tour</button></div>' +
      '<div class="agt-scrub"><div class="agt-track"><div class="agt-marks"></div>' +
      '<input type="range" class="agt-range" min="0" max="0" step="0.1" value="0" aria-label="Position in the guide"></div>' +
      '<span class="agt-clock">0:00 / 0:00</span></div>' +
      '<div class="agt-parts"></div>' +
      '<p class="agt-text"></p>';
    document.body.appendChild(shield);
    document.body.appendChild(cursor);
    document.body.appendChild(bar);
    ui = { shield: shield, cursor: cursor, bar: bar, title: $(".agt-title", bar), text: $(".agt-text", bar), skip: $(".agt-skip", bar), pause: $(".agt-pause", bar), speed: $(".agt-speed", bar), range: $(".agt-range", bar), clock: $(".agt-clock", bar), marks: $(".agt-marks", bar), parts: $(".agt-parts", bar) };
    ui.range.disabled = true;
    ui.speed.textContent = rateLabel(guideRate());
    ui.speed.setAttribute("aria-label", "Guide speed");
    ui.cursor.style.transitionDuration = (0.55 / guideRate()) + "s";
    ui.speed.addEventListener("click", function (e) {
      e.stopPropagation();
      var now = guideRate(), next = RATES[(RATES.indexOf(now) + 1) % RATES.length];
      set(RATE_KEY, String(next));
      ui.speed.textContent = rateLabel(next);
      ui.cursor.style.transitionDuration = (0.55 / next) + "s";
      if (run && run.audio) applyRate(run.audio);
    });
    ui.range.addEventListener("pointerdown", function () { if (run) run.scrubbing = true; });
    ui.range.addEventListener("input", function () {
      if (run && run.seek) run.seek(parseFloat(ui.range.value));
    });
    var endScrub = function () { if (run) run.scrubbing = false; };
    ui.range.addEventListener("pointerup", endScrub);
    ui.range.addEventListener("pointercancel", endScrub);
    ui.range.addEventListener("change", endScrub);
    ui.skip.addEventListener("click", function () { stop(true); });
    ui.pause.addEventListener("click", function () {
      if (!run || !run.audio) return;
      if (run.audio.paused) { run.playing = true; run.audio.play().catch(function () { }); ui.pause.textContent = "Pause"; }
      else { run.playing = false; run.audio.pause(); ui.pause.textContent = "Resume"; }
    });
    shield.addEventListener("pointerdown", function (e) { e.preventDefault(); e.stopPropagation(); });
  }

  function destroyUi() {
    if (!ui) return;
    ui.shield.remove(); ui.cursor.remove(); ui.bar.remove();
    ui = null;
  }

  /* ---------- highlight, cursor, typing ---------- */
  function clearHl() {
    $$(".agtour-hl").forEach(function (e) { e.classList.remove("agtour-hl"); });
  }
  function hl(spec) {
    clearHl();
    var el = resolve(spec);
    if (!el) return null;
    if (!inView(el)) { try { el.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" }); } catch (e) { /* old browsers */ } }
    el.classList.add("agtour-hl");
    return el;
  }
  function inView(el) {
    var r = el.getBoundingClientRect();
    return r.top >= 70 && r.bottom <= window.innerHeight - 190;
  }
  function moveTo(el, nearLeft) {
    if (!el || !ui) return wait(0);
    var scrolled = !inView(el);
    if (scrolled) { try { el.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" }); } catch (e) { /* old browsers */ } }
    return wait(reduced() || !scrolled ? 0 : 420).then(function () {
      if (!ui) return;
      var r = el.getBoundingClientRect();
      var x = nearLeft ? r.left + Math.min(40, r.width / 2) : r.left + r.width / 2;
      var y = r.top + r.height / 2;
      ui.cursor.style.opacity = "1";
      ui.cursor.style.transform = "translate(" + Math.round(x) + "px," + Math.round(y) + "px)";
      return wait(reduced() ? 0 : 560);
    });
  }
  function pulse() {
    if (!ui) return;
    ui.cursor.classList.remove("pulse");
    void ui.cursor.offsetWidth;
    ui.cursor.classList.add("pulse");
  }
  function fire(el, type) { el.dispatchEvent(new Event(type, { bubbles: true })); }
  function typeInto(el, text, ms) {
    el.value = "";
    var n = text.length, step = Math.max(8, Math.min(60, (ms / Math.max(n, 1)) / guideRate()));
    return new Promise(function (done) {
      var i = 0;
      (function tick() {
        if (!run || run.aborted || !document.body.contains(el)) return done();
        i++;
        el.value = text.slice(0, i);
        fire(el, "input");
        if (i < n) setTimeout(tick, step); else { fire(el, "change"); done(); }
      })();
    });
  }

  /* ---------- cue actions ---------- */
  function field(name) { return $('#modalHost [data-f="' + name + '"]'); }
  var ACTIONS = {
    hl: function (c) { hl(c.to); return wait(0); },
    move: function (c) {
      var el = resolve(c.to);
      if (c.hl) hl(c.hl);
      return moveTo(el);
    },
    click: function (c) {
      var el = resolve(c.to);
      if (!el) return wait(0);
      hl(c.to);
      return moveTo(el).then(function () {
        pulse();
        return wait(180).then(function () { el.click(); return wait(350); });
      });
    },
    type: function (c) {
      var el = field(c.f);
      if (!el) return wait(0);
      hl(c.hl || ("f:" + c.f));
      var text = (POOLS[c.pool] || function () { return "Sample"; })();
      return moveTo(el, true).then(function () { return typeInto(el, text, 900); });
    },
    select: function (c) {
      var el = field(c.f);
      if (!el) return wait(0);
      hl("f:" + c.f);
      var opts = $$("option", el).filter(function (o) { return o.value; });
      if (!opts.length) return wait(0);
      var o = pick(opts);
      return moveTo(el, true).then(function () {
        pulse();
        return wait(260).then(function () { el.value = o.value; fire(el, "change"); return wait(250); });
      });
    },
    chips: function (c) {
      if (c.hl) hl(c.hl);
      var left = c.n || 1;
      function one() {
        if (left <= 0 || !run || run.aborted) return wait(0);
        var pool = $$('#modalHost [data-multi="' + c.name + '"]').filter(function (b) { return !b.classList.contains("on"); });
        if (!pool.length) return wait(0);
        var b = pick(pool);
        left--;
        return moveTo(b).then(function () { pulse(); return wait(120).then(function () { b.click(); return wait(260); }); }).then(one);
      }
      return one();
    },
    days: function (c) {
      var left = c.n || 3;
      function one() {
        if (left <= 0 || !run || run.aborted) return wait(0);
        var sec = secFor("Hours"); // the form redraws after each tick, so look again every time
        if (!sec) return wait(0);
        var boxes = $$('input[type="checkbox"]', sec).filter(function (i) {
          var t = (i.closest("label") || i.parentNode).textContent;
          return !i.checked && t.indexOf("24/7") < 0 && t.toLowerCase().indexOf("appointment") < 0;
        });
        if (!boxes.length) return wait(0);
        var b = pick(boxes);
        left--;
        var tgt = b.closest("label") || b;
        return moveTo(tgt).then(function () { pulse(); return wait(120).then(function () { b.click(); return wait(220); }); }).then(one);
      }
      return one();
    },
    slots: function (c) {
      var left = c.n || 3;
      function one() {
        if (left <= 0 || !run || run.aborted) return wait(0);
        var pool = $$("#modalHost .enslot").filter(function (b) { return !b.classList.contains("on"); });
        if (!pool.length) return wait(0);
        var b = pick(pool);
        left--;
        return moveTo(b).then(function () { pulse(); return wait(110).then(function () { b.click(); return wait(200); }); }).then(one);
      }
      return one();
    },
    rolepanel: function () {
      var d = $("#modalHost .enrole");
      if (!d) return wait(0);
      hl("css:#modalHost .enrole");
      return moveTo($("summary", d) || d).then(function () { pulse(); d.open = true; return wait(600); });
    },
    closeForm: function () { return closeForm(); }
  };

  function clearDraft() { try { sessionStorage.removeItem("pm-enroll-draft"); } catch (e) { /* private mode */ } }
  function closeForm() {
    clearHl();
    if (!$("#modalHost .enform")) { clearDraft(); return wait(0); }
    // One close only: closing steps the page's history back one entry, and a second one would leave the page.
    var cancel = $('#modalHost [data-act="cancel"]');
    if (cancel) cancel.click();
    else { try { if (typeof window.closeModal === "function") window.closeModal(); } catch (e) { /* ignore */ } }
    clearDraft();
    if (ui) ui.cursor.style.opacity = "0";
    return wait(450);
  }

  /* ---------- playing one clip ---------- */
  function clipUrl(id, ext) { return "/voice/agon-tour-" + id + "-pythia." + ext; }
  function loadWords(id) {
    return fetch(clipUrl(id, "words.json"), { cache: "force-cache" }).then(function (r) {
      if (!r.ok) throw new Error("words " + r.status);
      return r.json();
    });
  }

  /** Cue times: a cue with `w` fires on that spoken word (first match after the previous one), else at its segment's start. */
  function plan(clip, words) {
    var cues = [], segs = [], offset = 0;
    clip.segments.forEach(function (seg) {
      var toks = seg.t.split(/\s+/).filter(Boolean);
      var first = words[Math.min(offset, words.length - 1)];
      segs.push({ start: first ? first.s : 0, from: offset, count: toks.length, toks: toks });
      var at = 0;
      (seg.cues || []).forEach(function (cue) {
        var idx = 0;
        if (cue.w) {
          var want = norm(cue.w), found = -1, k;
          for (k = at; k < toks.length; k++) { if (norm(toks[k]) === want) { found = k; break; } }
          if (found < 0) for (k = 0; k < toks.length; k++) { if (norm(toks[k]) === want) { found = k; break; } }
          idx = found < 0 ? 0 : found;
          at = idx;
        }
        var w = words[Math.min(offset + idx, words.length - 1)];
        cues.push({ t: Math.max(0, (w ? w.s : 0) - 0.05), cue: cue, done: false });
      });
      offset += toks.length;
    });
    cues.sort(function (a, b) { return a.t - b.t; });
    return { cues: cues, segs: segs };
  }

  function renderSeg(seg) {
    ui.text.innerHTML = "";
    seg.toks.forEach(function (tok, i) {
      var sp = document.createElement("span");
      sp.textContent = tok;
      ui.text.appendChild(sp);
      if (i < seg.toks.length - 1) ui.text.appendChild(document.createTextNode(" "));
    });
  }

  /** One timeline for the whole guide. Part names sit under it and jump to that part's start. */
  function retimeline(parts) {
    var t = 0;
    parts.forEach(function (p) { p.start = t; t += p.dur; });
    return t;
  }
  function partAt(parts, total, g) {
    var i;
    for (i = 0; i < parts.length; i++) {
      if (g < parts[i].start + parts[i].dur - 0.001) return parts[i];
    }
    return parts[parts.length - 1] || null;
  }
  function playAll(parts) {
    var me = run;
    if (!parts.length) { stop(true); return; }
    var total = retimeline(parts);
    me.parts = parts;
    me.total = total;
    me.partIndex = -1;
    me.curSeg = -1;
    me.lastWord = -1;
    me.shown = -1;
    me.chain = Promise.resolve();
    me.seekGen = 0;
    me.playing = true;
    me.wantPlay = true;
    me.ignoreEnd = false;
    me.pendingOffset = null;
    var audio = new Audio();
    audio.preload = "auto";
    applyRate(audio);
    me.audio = audio;
    ui.parts.innerHTML = "";
    parts.forEach(function (p) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = p.title;
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        if (run && run.seek) run.seek(p.start);
      });
      ui.parts.appendChild(b);
    });
    function drawMarks() {
      ui.marks.innerHTML = "";
      if (!(me.total > 0)) return;
      parts.forEach(function (p, i) {
        if (i === 0) return;
        var tick = document.createElement("i");
        tick.style.left = (p.start / me.total * 100) + "%";
        ui.marks.appendChild(tick);
      });
    }
    drawMarks();
    function noteDuration(part) {
      var d = audio.duration;
      if (!isFinite(d) || d <= 0 || Math.abs(d - part.dur) < 0.05) return;
      part.dur = d;
      me.total = retimeline(parts);
      drawMarks();
    }
    function paintWords(part, local) {
      if (!part || !ui) return;
      if (me.shown !== part.index) { me.shown = part.index; me.curSeg = -1; me.lastWord = -1; }
      ui.title.textContent = part.title + "  ·  " + (part.index + 1) + " of " + parts.length;
      var buttons = ui.parts.querySelectorAll("button");
      for (var b = 0; b < buttons.length; b++) buttons[b].classList.toggle("on", b === part.index);
      var segs = part.plan.segs, words = part.words, si = 0;
      for (var s = 0; s < segs.length; s++) if (segs[s].start - 0.05 <= local) si = s;
      if (si !== me.curSeg) { me.curSeg = si; me.lastWord = -1; renderSeg(segs[si]); }
      var seg = segs[si], wi = -1;
      for (var k = 0; k < seg.count; k++) { var w = words[seg.from + k]; if (w && w.s <= local) wi = k; }
      if (wi !== me.lastWord) {
        var spans = ui.text.querySelectorAll("span");
        for (var q = 0; q < spans.length; q++) spans[q].className = q < wi ? "said" : q === wi ? "now" : "";
        me.lastWord = wi;
      }
    }
    function paintClock(g) {
      if (!ui) return;
      var d = me.total;
      ui.range.max = String(d > 0 ? d : 0);
      ui.range.disabled = !(d > 0);
      if (!me.scrubbing) ui.range.value = String(Math.min(Math.max(g, 0), d || 0));
      ui.clock.textContent = clock(g) + " / " + clock(d);
      var part = parts[me.partIndex] || parts[0];
      ui.range.setAttribute("aria-valuetext", clock(g) + " of " + clock(d) + (part ? ", " + part.title : ""));
    }
    function globalNow() {
      var part = parts[me.partIndex];
      if (!part) return 0;
      return part.start + (audio.currentTime || 0);
    }
    function settle(g) {
      parts.forEach(function (p) {
        p.plan.cues.forEach(function (c) {
          if (p.start + c.t <= g + 0.02) c.done = true;
        });
      });
    }
    function fireDue(part, local) {
      part.plan.cues.forEach(function (c) {
        if (c.done || c.t > local) return;
        c.done = true;
        var cue = c.cue;
        me.chain = me.chain.then(function () {
          if (!run || run.aborted) return null;
          var fn = ACTIONS[cue.a];
          return fn ? fn(cue) : null;
        }).catch(function () { });
      });
    }
    function needTap() {
      if (me.aborted || !ui) return;
      ui.shield.style.pointerEvents = "none";
      if (!ui.text.querySelector("span")) ui.text.textContent = "Tap anywhere to begin the guide.";
      var begin = function () {
        window.removeEventListener("pointerdown", begin, true);
        window.removeEventListener("keydown", begin, true);
        if (me.aborted) return;
        ui.shield.style.pointerEvents = "";
        me.playing = true;
        me.wantPlay = true;
        audio.play().catch(function () { });
      };
      window.addEventListener("pointerdown", begin, true);
      window.addEventListener("keydown", begin, true);
    }
    function arm(part, offset, shouldPlay) {
      if (!part || me.aborted) return;
      offset = Math.max(0, Math.min(offset, Math.max(0, part.dur - 0.05)));
      var same = me.partIndex === part.index && audio.src && audio.src.indexOf("agon-tour-" + part.id + "-pythia") >= 0;
      me.partIndex = part.index;
      me.wantPlay = shouldPlay;
      paintWords(part, offset);
      paintClock(part.start + offset);
      if (same && audio.readyState >= 1) {
        try { audio.currentTime = offset; } catch (e) { me.pendingOffset = offset; }
        applyRate(audio);
        if (shouldPlay && audio.paused) audio.play().catch(needTap);
        return;
      }
      me.ignoreEnd = true;
      me.pendingOffset = offset;
      me.curSeg = -1;
      me.lastWord = -1;
      applyRate(audio);
      audio.src = clipUrl(part.id, "m4a");
    }
    // A jump moves through the whole guide. Cues already passed stay done, so the cursor does not retype a form.
    me.seek = function (g) {
      if (me.aborted || !isFinite(g) || !parts.length) return;
      if (me.total > 0) g = Math.max(0, Math.min(g, me.total));
      me.seekGen++;
      var part = partAt(parts, me.total, g);
      if (!part) return;
      settle(g);
      if ($("#modalHost .enform")) {
        var pastForm = false;
        for (var i = 0; i < part.index; i++) {
          if ((parts[i].clip.after || []).indexOf("closeForm") >= 0) pastForm = true;
        }
        if (pastForm) closeForm();
      }
      arm(part, g - part.start, me.playing);
    };
    function frame() {
      if (!run || me.aborted) return;
      var part = parts[me.partIndex];
      if (part && !me.scrubbing) {
        if (Math.abs((audio.playbackRate || 1) - guideRate()) > 0.001) applyRate(audio);
        var local = audio.currentTime || 0;
        fireDue(part, local);
        paintWords(part, local);
        paintClock(part.start + local);
      }
      me.raf = setTimeout(frame, Math.max(16, Math.round(48 / guideRate())));
    }
    audio.addEventListener("loadedmetadata", function () {
      var part = parts[me.partIndex];
      if (!part || me.aborted) return;
      noteDuration(part);
      if (me.pendingOffset != null) {
        var off = Math.min(me.pendingOffset, Math.max(0, (audio.duration || part.dur) - 0.05));
        me.pendingOffset = null;
        try { audio.currentTime = off; } catch (e) { /* ignore */ }
      }
      applyRate(audio);
      paintWords(part, audio.currentTime || 0);
      paintClock(globalNow());
      if (me.wantPlay && audio.paused) audio.play().catch(needTap);
    });
    audio.addEventListener("playing", function () {
      me.ignoreEnd = false;
      me.playing = true;
      applyRate(audio);
      // Heard once: the next time this page opens, the film and title card play and the guide stays quiet.
      if (get(SEEN_KEY) !== "1") set(SEEN_KEY, "1");
    });
    audio.addEventListener("seeked", function () { applyRate(audio); });
    audio.addEventListener("ratechange", function () {
      var n = guideRate();
      if (Math.abs(audio.playbackRate - n) > 0.001) applyRate(audio);
    });
    audio.addEventListener("ended", function () {
      if (!run || me.aborted || me.scrubbing || me.ignoreEnd) return;
      var part = parts[me.partIndex];
      if (!part) return;
      var gen = me.seekGen;
      var next = parts[part.index + 1];
      var after = part.clip.after || [];
      var seq = after.reduce(function (pr, name) {
        return pr.then(function () {
          if (!run || run.aborted || run.seekGen !== gen) return null;
          return ACTIONS[name] ? ACTIONS[name]({}) : null;
        });
      }, me.chain);
      me.chain = seq;
      seq.then(function () {
        if (!run || me.aborted || me.seekGen !== gen) return;
        if (!next) { me.chain.then(function () { if (run && !me.aborted) stop(true); }); return; }
        arm(next, 0, true);
      });
    });
    audio.addEventListener("error", function () {
      if (!run || me.aborted || me.ignoreEnd) return;
      var next = parts[me.partIndex + 1];
      if (next) arm(next, 0, me.playing);
      else stop(false);
    });
    me.raf = setTimeout(frame, 48);
    arm(parts[0], 0, true);
  }

  /* ---------- the tour ---------- */
  function start() {
    if (run) return;
    run = { aborted: false, audio: null, raf: 0 };
    var me = run;
    document.documentElement.classList.add("agon-touring");
    realConfirm = window.confirm;
    window.confirm = function () { return true; }; // closing a half-filled demo form must not ask
    buildUi();
    var load = script ? Promise.resolve(script) : fetch("/agon-tour.json", { cache: "no-store" }).then(function (r) { return r.json(); });
    load.then(function (s) {
      script = s;
      return closeForm();
    }).then(function () {
      try { window.scrollTo(0, 0); var sc = $("#screen-tonal"); if (sc) sc.scrollTop = 0; } catch (e) { /* ignore */ }
      return Promise.all(ORDER.map(function (id) {
        var clip = script.clips.filter(function (c) { return c.id === id; })[0];
        if (!clip) return Promise.resolve(null);
        return loadWords(id).then(function (j) {
          var dur = (typeof j.duration === "number" && j.duration > 0) ? j.duration : 0;
          if (!dur && j.words && j.words.length) dur = j.words[j.words.length - 1].e || 0;
          return { id: id, title: clip.title, clip: clip, words: j.words || [], plan: plan(clip, j.words || []), dur: dur };
        });
      }));
    }).then(function (rows) {
      if (me.aborted) return;
      var parts = (rows || []).filter(Boolean);
      parts.forEach(function (p, i) { p.index = i; });
      playAll(parts);
    }).catch(function (err) {
      try { console.info("[agon-tour] stopped by an error:", err && err.message ? err.message : err); } catch (e) { /* ignore */ }
      if (!me.aborted) stop(false);
    });
  }

  function stop(markSeen) {
    var me = run;
    if (me) {
      me.aborted = true;
      clearTimeout(me.raf);
      if (me.audio) { try { me.audio.pause(); } catch (e) { /* ignore */ } }
    }
    run = null;
    clearHl();
    closeForm();
    destroyUi();
    document.documentElement.classList.remove("agon-touring");
    if (realConfirm) { window.confirm = realConfirm; realConfirm = null; }
    if (markSeen) set(SEEN_KEY, "1");
    try { var sc = $("#screen-tonal"); if (sc) sc.scrollTop = 0; window.scrollTo(0, 0); } catch (e) { /* ignore */ }
  }

  function addReplayButton() {
    var share = $("#screen-tonal .agshare");
    if (!share || document.getElementById("agguide-btn")) return;
    css();
    var b = document.createElement("button");
    b.type = "button";
    b.id = "agguide-btn";
    b.className = "agguidebtn";
    b.innerHTML = '<span aria-hidden="true">&#x266A;</span> Hear the guide';
    b.addEventListener("click", function () { stop(false); start(); });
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
    start();
  }

  function watch() {
    var scr = document.getElementById("screen-tonal");
    if (!scr) return;
    var was = scr.classList.contains("active");
    if (was) onAgon();
    new MutationObserver(function () {
      var now = scr.classList.contains("active");
      if (now && !was) onAgon();
      if (!now && was) { try { console.info("[agon-tour] stopped: the Agon screen was left"); } catch (e) { /* ignore */ } stop(false); }
      was = now;
    }).observe(scr, { attributes: true, attributeFilter: ["class"] });
  }

  window.agonGuide = { play: function () { stop(false); start(); }, stop: function () { stop(false); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
  else watch();
})();
