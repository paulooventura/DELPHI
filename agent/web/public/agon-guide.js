/*
 * Agon's guided tour (Paulo, 2026-12-04): the Pythia speaks, a cursor walks the page, and the box or area she is
 * describing lights up while each spoken word is highlighted. She "creates" a made-up venue, promoter, backer and
 * crew member in the real forms (nothing is sent: the tour never presses Submit, and the draft is thrown away),
 * then brings you back to the lobby.
 *
 * Script and cues: /agon-tour.json (also read by scripts/make_guide_voice.py to cut the voice).
 * Clips: /voice/agon-tour-<id>-pythia.m4a + .words.json (word timings).
 * Honours the app's voice setting (localStorage pm-guide-voice = "off"): then it only runs from the guide button.
 * Starts once, after the splash on /agon; "Hear the guide" plays it again; Skip stops it at any time.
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
  function applyRate(audio) {
    if (!audio) return;
    var n = guideRate();
    try {
      audio.preservesPitch = true;
      audio.mozPreservesPitch = true;
      audio.webkitPreservesPitch = true;
    } catch (e) { /* older browsers still change speed */ }
    audio.playbackRate = n;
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
      "#agtour .agt-scrub{display:flex;align-items:center;gap:10px;margin:2px 0 8px}" +
      "#agtour .agt-scrub input{flex:1;min-width:0;height:28px;margin:0;accent-color:#e9d39a;cursor:pointer}" +
      "#agtour .agt-clock{flex:none;min-width:7.2em;text-align:right;font:600 11px/1 'Geist Mono',ui-monospace,monospace;" +
      "letter-spacing:.04em;color:#e9d39a;font-variant-numeric:tabular-nums}" +
      "#agtour button{flex:none;min-height:30px;padding:0 12px;border-radius:8px;border:1px solid rgba(201,162,74,.55);background:transparent;" +
      "color:#e9d39a;font:600 10px/1 'Geist Mono',ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;cursor:pointer}" +
      "#agtour .agt-text{margin:0;font:400 16px/1.5 Georgia,'Times New Roman',serif;color:#b9b3a3}" +
      "#agtour .agt-text span{transition:color .12s,background-color .12s;border-radius:4px;padding:0 1px}" +
      "#agtour .agt-text span.said{color:#e9d39a}" +
      "#agtour .agt-text span.now{color:#0b0b10;background:#e9d39a}" +
      "html.agon-touring #modalHost{padding-bottom:190px}" +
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
      '<div class="agt-scrub"><input type="range" class="agt-range" min="0" max="0" step="0.1" value="0" aria-label="Position in this part of the guide">' +
      '<span class="agt-clock">0:00 / 0:00</span></div>' +
      '<p class="agt-text"></p>';
    document.body.appendChild(shield);
    document.body.appendChild(cursor);
    document.body.appendChild(bar);
    ui = { shield: shield, cursor: cursor, bar: bar, title: $(".agt-title", bar), text: $(".agt-text", bar), skip: $(".agt-skip", bar), pause: $(".agt-pause", bar), speed: $(".agt-speed", bar), range: $(".agt-range", bar), clock: $(".agt-clock", bar) };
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
      if (run.audio.paused) { run.audio.play().catch(function () { }); ui.pause.textContent = "Pause"; }
      else { run.audio.pause(); ui.pause.textContent = "Resume"; }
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

  function playClip(id, title, n, total) {
    var clip = script.clips.filter(function (c) { return c.id === id; })[0];
    var me = run;
    return loadWords(id).then(function (j) {
      var words = j.words, p = plan(clip, words);
      var knownDur = (typeof j.duration === "number" && j.duration > 0) ? j.duration : 0;
      ui.title.textContent = title + "  ·  " + n + " of " + total;
      var chain = Promise.resolve();
      var curSeg = -1, lastWord = -1;
      return new Promise(function (resolveClip) {
        var audio = new Audio(clipUrl(id, "m4a"));
        audio.preload = "auto";
        applyRate(audio);
        me.audio = audio;
        function dur() {
          var d = audio.duration;
          if (isFinite(d) && d > 0) return d;
          return knownDur;
        }
        function paintWords(t) {
          var si = 0;
          for (var s = 0; s < p.segs.length; s++) if (p.segs[s].start - 0.05 <= t) si = s;
          if (si !== curSeg) { curSeg = si; lastWord = -1; renderSeg(p.segs[si]); }
          var seg = p.segs[si], wi = -1;
          for (var k = 0; k < seg.count; k++) { var w = words[seg.from + k]; if (w && w.s <= t) wi = k; }
          if (wi !== lastWord) {
            var spans = ui.text.querySelectorAll("span");
            for (var q = 0; q < spans.length; q++) spans[q].className = q < wi ? "said" : q === wi ? "now" : "";
            lastWord = wi;
          }
        }
        function paintClock(t) {
          if (!ui) return;
          var d = dur();
          ui.range.max = String(d > 0 ? d : 0);
          ui.range.disabled = !(d > 0);
          if (!me.scrubbing) ui.range.value = String(Math.min(Math.max(t, 0), d || 0));
          ui.clock.textContent = clock(t) + " / " + clock(d);
          ui.range.setAttribute("aria-valuetext", clock(t) + " of " + clock(d));
        }
        // A jump moves the voice and the highlighted words. Cues already passed are left done so the
        // cursor does not retype the form; cues still ahead keep their place.
        var pending = null;
        me.seek = function (t) {
          if (me.aborted || !isFinite(t)) return;
          var d = dur();
          if (d > 0) t = Math.max(0, Math.min(t, d));
          pending = t;
          try { audio.currentTime = t; } catch (e) { /* applied again once the file is ready */ }
          for (var i = 0; i < p.cues.length; i++) if (p.cues[i].t <= t) p.cues[i].done = true;
          paintWords(t);
          paintClock(t);
        };
        paintClock(0);
        function frame() {
          if (me.aborted) return;
          var t = audio.currentTime;
          if (!me.scrubbing) {
            for (var i = 0; i < p.cues.length; i++) {
              var c = p.cues[i];
              if (!c.done && c.t <= t) {
                c.done = true;
                (function (cue) {
                  chain = chain.then(function () {
                    if (me.aborted) return null;
                    var fn = ACTIONS[cue.a];
                    return fn ? fn(cue) : null;
                  }).catch(function () { });
                })(c.cue);
              }
            }
          }
          paintWords(t);
          paintClock(t);
          me.raf = setTimeout(frame, Math.max(16, Math.round(48 / guideRate())));
        }
        function go() { me.raf = setTimeout(frame, Math.max(16, Math.round(48 / guideRate()))); }
        audio.addEventListener("loadedmetadata", function () {
          if (pending != null) { try { audio.currentTime = pending; } catch (e) { /* ignore */ } pending = null; }
          paintClock(audio.currentTime || 0);
        });
        audio.addEventListener("ended", function () {
          clearTimeout(me.raf);
          chain.then(function () { resolveClip(); });
        });
        audio.addEventListener("error", function () { clearTimeout(me.raf); resolveClip(); });
        var started = audio.play();
        if (started && started.then) {
          started.then(go).catch(function () {
            if (me.aborted) return resolveClip();
            // Autoplay blocked: say so in the caption, then begin on the first tap or key.
            ui.title.textContent = title;
            ui.text.textContent = "Tap anywhere to begin the tour.";
            ui.shield.style.pointerEvents = "none";
            var begin = function () {
              window.removeEventListener("pointerdown", begin, true);
              window.removeEventListener("keydown", begin, true);
              if (me.aborted) return resolveClip();
              ui.shield.style.pointerEvents = "";
              audio.play().then(go).catch(function () { resolveClip(); });
            };
            window.addEventListener("pointerdown", begin, true);
            window.addEventListener("keydown", begin, true);
          });
        } else go();
      });
    }).then(function () {
      if (me.aborted) return null;
      return (clip.after || []).reduce(function (pr, name) {
        return pr.then(function () { return ACTIONS[name] ? ACTIONS[name]({}) : null; });
      }, Promise.resolve());
    });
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
      var chain = Promise.resolve();
      ORDER.forEach(function (id, i) {
        chain = chain.then(function () {
          if (me.aborted) return null;
          var clip = script.clips.filter(function (c) { return c.id === id; })[0];
          if (!clip) return null;
          return playClip(id, clip.title, i + 1, ORDER.length).then(function () { return wait(450); });
        });
      });
      return chain;
    }).then(function () {
      if (!me.aborted) stop(true);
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
