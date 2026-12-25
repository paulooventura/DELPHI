"use client";

/**
 * Live stacked-lanes orrery — fixed now-line, true cycle-phase offsets.
 *
 * Every lane scrolls by (now − cellStart) / (cellEnd − cellStart). The offset
 * of a cell vs the line is the reading. Escapement haptic fires when a
 * discrete-tick lane's index advances — it does not pin position to cell-start.
 */

import { useEffect, useRef, useState } from "react";
import { hapticsMuted, pulseHaptic } from "../../lib/haptics";
import {
  getClockAudio,
  playCrystalTap,
  playScrubTick,
  setClockTimeFrozen,
} from "../../lib/clockSfx";
import { createPinchGestureController } from "../../lib/cosmic/pinchGesture";
import { clockDate, freezeNow, goLive, holdAt } from "../../lib/cosmic/pneumaClock";
import { usePneumaClock } from "../../hooks/usePneumaClock";
import { PneumaWhen } from "./PneumaWhen";
import { MORE_LANE_TITLE } from "../../lib/lore/moreLanes";
import { setHeliodromeHiddenLanes } from "../../lib/heliodromeLaneVoice";
import { OnyxHeliodromeFilm } from "./OnyxHeliodromeFilm";
import { ChamberHeader } from "./ChamberHeader";
import { OnyxMixer } from "./OnyxMixer";
import { MayaNumeral } from "./MayaNumeral";
import { mayaPlateSrc } from "../../lib/cast/castArt";
import {
  CENTER_ONLY_LANE_IDS,
  ORRERY_LANE_GROUPS,
  computeOrreryState,
  laneColor,
  laneMotion,
  laneScrollStartX,
  stepOrreryDate,
  visibleOrreryLaneIds,
  type OrreryLaneId,
  type OrreryLaneState,
} from "../../lib/lore/orreryLanes";

/** Fit-all stack = zoom 1. Pinch / wheel zooms into taller cycle rows. */
const HELIODROME_ZOOM_MIN = 1;
const HELIODROME_ZOOM_MAX = 6;

const CENTER_ONLY = new Set<OrreryLaneId>(CENTER_ONLY_LANE_IDS);

const LANE_LABEL: Record<OrreryLaneId, string> = {
  precession: "Great Year (precession)",
  age: "Zodiac age (~2150y)",
  century: "Century (100 years)",
  year: "Calendar year",
  season: "Zodiac season (signs)",
  tzolkin: "Maya Tzolk'in (260d)",
  "dreamspell-kin": "Dreamspell kin (260)",
  "dreamspell-tone": "Dreamspell tone (13)",
  "dreamspell-wavespell": "Dreamspell wavespell",
  month: "Calendar month",
  date: "Day of the month",
  moon: "Moon phase (synodic)",
  nakshatra: "Nakshatra (lunar mansion)",
  decan: "Egyptian decan (10°)",
  wuku: "Javanese–Balinese wuku",
  "wuku-tzolkin": "Wuku · Tzolk'in",
  "planetary-day": "Planetary weekday",
  pancawara: "Javanese 5-day week",
  manzil: "Arabic manzil (lunar)",
  numerology: "Date numerology",
  day: "Civil hours (24h)",
  shi: "Chinese shí (double-hour)",
  "planetary-hour": "Unequal planetary hour",
  muhurta: "Vedic muhūrta",
  ghati: "Ghati (~24 min)",
  ke: "Chinese kè (14.4 min)",
  min: "Minutes",
  beat: "Swatch .beat",
  pala: "Pala (~24 s)",
  prana: "Prāṇa (~4 s breath)",
  helek: "Helek (Hebrew 1/1080h)",
  sec: "Seconds",
  rega: "Rega (1/76 helek)",
  ms: "Milliseconds",
  ...MORE_LANE_TITLE,
};

export function OnyxOrrery({
  lat,
  lon,
  onBack,
  natalDate = null,
  hapticsEnabled = true,
  onArmAudio,
}: {
  lat: number;
  lon: number;
  onBack: () => void;
  /** Saved You-tab birth instant — freeze and jump the lanes there. */
  natalDate?: Date | null;
  /** Master stone toggle — escapement ticks respect this. */
  hapticsEnabled?: boolean;
  /** Ensure Web Audio is running when Heliodrome mounts (post–Allow access). */
  onArmAudio?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const visibleRef = useRef(true);
  const hapticsRef = useRef(hapticsEnabled);
  hapticsRef.current = hapticsEnabled;
  const [expanded, setExpanded] = useState<OrreryLaneState | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mixerOpen, setMixerOpen] = useState(false);
  // Frozen = the temple's clock is held (here, in the Orrery or on the Earth view: one moment).
  const clock = usePneumaClock();
  const frozen = clock.mode === "held";
  const [hidden, setHidden] = useState<Set<OrreryLaneId>>(new Set());
  const [selectedLane, setSelectedLane] = useState<OrreryLaneId | null>(null);
  const frozenRef = useRef(false);
  const viewDateRef = useRef(new Date());
  const hiddenRef = useRef(hidden);
  hiddenRef.current = hidden;
  const selectedRef = useRef<OrreryLaneId | null>(null);
  selectedRef.current = selectedLane;
  const lanesRef = useRef<OrreryLaneState[]>([]);
  const hitRef = useRef<{ y0: number; y1: number; id: string }[]>([]);
  const lastIndexRef = useRef<Map<OrreryLaneId, number>>(new Map());
  const nowPulseRef = useRef(0);
  const lastTsRef = useRef(0);
  const scrubAccRef = useRef(0);
  const panYRef = useRef(0);
  const maxPanRef = useRef(0);
  const zoomLiveRef = useRef(1);
  const pointerRef = useRef<{
    id: number;
    x: number;
    y: number;
    laneId: OrreryLaneId | null;
    dragged: boolean;
    mode: "none" | "pan" | "scrub";
  } | null>(null);

  /** The lane stack starts below the controls and natal triad, so nothing sits on top of it. */
  useEffect(() => {
    const head = headRef.current;
    const wrap = wrapRef.current;
    if (!head || !wrap) return;
    const fit = () => {
      const device = wrap.parentElement;
      const cap = device ? device.clientHeight * 0.48 : 360;
      wrap.style.marginTop = `${Math.round(Math.min(cap, head.offsetTop + head.offsetHeight + 6))}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(head);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    frozenRef.current = frozen;
    setClockTimeFrozen(frozen);
    if (!frozen) scrubAccRef.current = 0;
    return () => setClockTimeFrozen(false);
  }, [frozen]);

  useEffect(() => {
    // Keep NOW-Chord voices in sync with scientific / cultural / mystical + toggles.
    setHeliodromeHiddenLanes(hidden);
  }, [hidden]);

  useEffect(() => {
    // Chord is armed app-wide by useClockSfx; Heliodrome only ensures AudioContext is live.
    onArmAudio?.();
  }, [onArmAudio]);

  useEffect(() => {
    if (!expanded && !pickerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setExpanded(null);
        setPickerOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded, pickerOpen]);

  useEffect(() => {
    visibleRef.current = true;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const lastIndex = lastIndexRef.current;

    const pinch = createPinchGestureController({
      min: HELIODROME_ZOOM_MIN,
      max: HELIODROME_ZOOM_MAX,
      wheelSensitivity: 0.0018,
    });
    pinch.attach(wrap);
    // Rows grow from between your fingers (or under the mouse), so what you aim at stays put.
    let focalY = 0;
    let lastContentH = 0;
    const aimTouch = (e: TouchEvent) => {
      if (e.touches.length >= 2) focalY = (e.touches[0]!.clientY + e.touches[1]!.clientY) / 2 - wrap.getBoundingClientRect().top;
    };
    const aimWheel = (e: WheelEvent) => {
      focalY = e.clientY - wrap.getBoundingClientRect().top;
    };
    wrap.addEventListener("touchstart", aimTouch, { passive: true });
    wrap.addEventListener("touchmove", aimTouch, { passive: true });
    wrap.addEventListener("wheel", aimWheel, { passive: true });

    const resize = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    const labelFamily = getComputedStyle(canvas).fontFamily || "sans-serif";

    const draw = (ts: number) => {
      if (!visibleRef.current) {
        lastTsRef.current = 0;
        raf = requestAnimationFrame(draw);
        return;
      }
      const prev = lastTsRef.current || ts;
      const dt = Math.min(0.05, (ts - prev) / 1000);
      lastTsRef.current = ts;
      pinch.tick(dt);

      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      viewDateRef.current = clockDate();
      const { lanes: allLanes } = computeOrreryState(viewDateRef.current, lat, lon);
      const hide = hiddenRef.current;
      const lanes = allLanes.filter(l => l.id !== "wuku-tzolkin" && !hide.has(l.id));
      lanesRef.current = lanes;

      nowPulseRef.current = Math.max(0, nowPulseRef.current - dt * 2.8);

      ctx.clearRect(0, 0, w, h);
      // Soft veil only — Heliodrome film shows through (no solid black plate).
      ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();

      const padX = 8;
      const padTop = 4;
      const count = Math.max(1, lanes.length);
      // Shrink gaps when the stack is dense so every cycle (incl. ms/rega) fits.
      const laneGap = count > 28 ? 1 : count > 20 ? 2 : 3;
      const nowX = w * 0.5;
      const avail = Math.max(1, h - padTop - 4);
      // Every cycle on screen at once; the names come in as you zoom.
      const baseLaneH = Math.max(3, (avail - laneGap * (count - 1)) / count);
      const zoom = pinch.getScale();
      zoomLiveRef.current = zoom;
      // zoom 1 = fit all cycles on screen; zoom in grows row height + vertical pan.
      const laneH = baseLaneH * zoom;
      const contentH = padTop + count * laneH + laneGap * (count - 1) + 4;
      const maxPan = Math.max(0, contentH - h);
      if (lastContentH && Math.abs(contentH - lastContentH) > 0.01) panYRef.current = (panYRef.current + focalY) * (contentH / lastContentH) - focalY;
      lastContentH = contentH;
      maxPanRef.current = maxPan;
      panYRef.current = Math.min(maxPan, Math.max(0, panYRef.current));
      const panY = panYRef.current;
      const labelOk = laneH >= 11;
      const labelA = Math.min(1, (laneH - 10.5) / 3);
      const gemPadY = laneH >= 16 ? 3 : laneH >= 10 ? 1 : 0;
      const hits: { y0: number; y1: number; id: string }[] = [];

      let y = padTop - panY;
      for (const lane of lanes) {
        const y0 = y;
        const y1 = y + laneH;
        hits.push({ y0, y1, id: lane.id });

        const isMs = lane.id === "ms";
        const isFast = lane.speedT < 0.25;
        const discrete = laneMotion(lane.id) === "discrete-tick";
        // A cell is as wide as its own words, so the lit box crosses the now-line from edge to edge
        // before the next one lights (a wider label over a narrow cell used to jump mid-way).
        const cellW = Math.max(
          isFast ? Math.max(18, Math.min(32, laneH * 2.2)) : Math.max(40, Math.min(92, (w - padX * 2) / 5.2)),
          labelOk && !isMs ? Math.min(w - 24, widestLabel(ctx, lane, Math.min(12, Math.max(8, laneH - 5)), labelFamily)) + 4 : 0,
        );
        const n = lane.cells.length || 1;
        const selected = selectedRef.current === lane.id;

        const startX = laneScrollStartX(nowX, lane.index, lane.progress, cellW);

        const prevIdx = lastIndex.get(lane.id);
        if (prevIdx !== undefined && prevIdx !== lane.index) {
          // Escapement haptic only — string excitation lives in tickHeliodromeChord.
          if (hapticsRef.current && !hapticsMuted()) void pulseHaptic("tick");
          nowPulseRef.current = Math.max(nowPulseRef.current, 0.7);
        } else if (discrete && lane.progress > 0.92) {
          nowPulseRef.current = Math.max(
            nowPulseRef.current,
            0.35 + (lane.progress - 0.92) * 4,
          );
        }
        lastIndex.set(lane.id, lane.index);

        const first = Math.floor((-startX - cellW) / cellW);
        const last = Math.ceil((w - startX) / cellW) + 1;
        const underK = Math.floor((nowX - startX) / cellW);
        const underLine = mod(underK, n);
        const centerOnly = CENTER_ONLY.has(lane.id);
        const gemH = Math.max(2, laneH - gemPadY * 2);

        if (selected) {
          ctx.fillStyle = "rgba(180, 160, 255, 0.08)";
          ctx.fillRect(0, y0, w, laneH);
        }

        if (centerOnly) {
          const gx = nowX - cellW / 2;
          const cell = lane.cells[lane.index] ?? lane.cells[underLine] ?? lane.cells[0];
          drawGemCell(ctx, gx + 2, y0 + gemPadY, cellW - 4, gemH, lane.speedT, true, false);
          if (labelOk) {
            ctx.font = `600 ${Math.min(12, Math.max(8, laneH - 5))}px ${labelFamily}`;
            ctx.globalAlpha = labelA;
            drawNowLabel(ctx, cell?.label || cell?.glyph || lane.activeLabel || lane.name, nowX, y0 + gemPadY, gemH, cellW - 4, w, lane.speedT);
            ctx.globalAlpha = 1;
          }
        } else {
          let nowLabel: { text: string; cx: number } | null = null;
          for (let k = first; k <= last; k++) {
            const ci = mod(k, n);
            const x = startX + k * cellW;
            if (x + cellW < 0 || x > w) continue;
            const cell = lane.cells[ci]!;
            // Only the one box physically under the now-line is lit; short repeating
            // lanes (Prāṇa = 6 cells) otherwise light every repeat across the row.
            const atNow = k === underK;

            if (isMs) {
              drawGemCell(ctx, x + 2, y0 + gemPadY, cellW - 4, gemH, lane.speedT, true, true);
              continue;
            }

            drawGemCell(ctx, x + 2, y0 + gemPadY, cellW - 4, gemH, lane.speedT, atNow, false);

            if (atNow && labelOk) nowLabel = { text: cell.label || cell.glyph || lane.name, cx: x + cellW / 2 };
          }
          if (nowLabel) {
            ctx.font = `600 ${Math.min(12, Math.max(8, laneH - 5))}px ${labelFamily}`;
            ctx.globalAlpha = labelA;
            drawNowLabel(ctx, nowLabel.text, nowLabel.cx, y0 + gemPadY, gemH, cellW - 4, w, lane.speedT);
            ctx.globalAlpha = 1;
          }
        }

        y = y1 + laneGap;
      }
      hitRef.current = hits;

      const fade = ctx.createLinearGradient(0, 0, w, 0);
      fade.addColorStop(0, "rgba(0,0,0,0.94)");
      fade.addColorStop(0.16, "rgba(0,0,0,0.55)");
      fade.addColorStop(0.34, "rgba(0,0,0,0)");
      fade.addColorStop(0.66, "rgba(0,0,0,0)");
      fade.addColorStop(0.84, "rgba(0,0,0,0.55)");
      fade.addColorStop(1, "rgba(0,0,0,0.94)");
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, w, h);

      const pulse = nowPulseRef.current;
      const lineA = 0.75 + pulse * 0.25;
      ctx.strokeStyle = `rgba(200, 190, 255, ${lineA})`;
      ctx.lineWidth = 1.25 + pulse * 0.9;
      ctx.shadowColor = `rgba(160, 140, 255, ${pulse * 0.55})`;
      ctx.shadowBlur = pulse * 12;
      ctx.beginPath();
      ctx.moveTo(nowX, padTop);
      ctx.lineTo(nowX, h - 4);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(200, 190, 255, ${0.85 + pulse * 0.15})`;
      ctx.beginPath();
      ctx.moveTo(nowX, padTop - 2);
      ctx.lineTo(nowX - 4, padTop + 6);
      ctx.lineTo(nowX + 4, padTop + 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);

    const onVis = () => {
      visibleRef.current = document.visibilityState === "visible";
      if (!visibleRef.current) lastTsRef.current = 0;
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      pinch.detach();
      wrap.removeEventListener("touchstart", aimTouch);
      wrap.removeEventListener("touchmove", aimTouch);
      wrap.removeEventListener("wheel", aimWheel);
      document.removeEventListener("visibilitychange", onVis);
      lastIndex.clear();
    };
  }, [lat, lon]);

  const hitLane = (clientY: number, target: HTMLCanvasElement) => {
    const rect = target.getBoundingClientRect();
    const y = clientY - rect.top;
    const hit = hitRef.current.find(h => y >= h.y0 && y < h.y1);
    if (!hit) return null;
    return lanesRef.current.find(l => l.id === hit.id) ?? null;
  };

  const stepScrub = (laneId: OrreryLaneId, dir: number) => {
    viewDateRef.current = stepOrreryDate(clockDate(), laneId, dir);
    holdAt(viewDateRef.current.getTime(), "heliodrome");
    const audio = getClockAudio();
    if (audio) playScrubTick(audio);
    if (hapticsRef.current && !hapticsMuted()) void pulseHaptic("tick");
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const lane = hitLane(e.clientY, e.currentTarget);
    pointerRef.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      laneId: lane?.id ?? null,
      dragged: false,
      mode: "none",
    };
    scrubAccRef.current = 0;
    if (frozen && lane) setSelectedLane(lane.id);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ptr = pointerRef.current;
    if (!ptr || ptr.id !== e.pointerId) return;
    const dx = e.clientX - ptr.x;
    const dy = e.clientY - ptr.y;
    if (!ptr.dragged && Math.hypot(dx, dy) > 12) ptr.dragged = true;
    if (!ptr.dragged) return;

    const zoomed = zoomLiveRef.current > HELIODROME_ZOOM_MIN + 0.02 || maxPanRef.current > 4;
    if (ptr.mode === "none") {
      if (frozen && Math.abs(dx) >= Math.abs(dy)) ptr.mode = "scrub";
      else if (zoomed && Math.abs(dy) > Math.abs(dx)) ptr.mode = "pan";
      else if (frozen) ptr.mode = "scrub";
      else if (zoomed) ptr.mode = "pan";
      else return;
    }

    if (ptr.mode === "pan") {
      ptr.y = e.clientY;
      ptr.x = e.clientX;
      panYRef.current = Math.min(
        maxPanRef.current,
        Math.max(0, panYRef.current - dy),
      );
      return;
    }

    if (!frozen) return;
    const laneId = ptr.laneId ?? selectedRef.current;
    if (!laneId) return;
    ptr.x = e.clientX;
    scrubAccRef.current += dx;
    const cellW = 64;
    while (scrubAccRef.current <= -cellW) {
      stepScrub(laneId, +1);
      scrubAccRef.current += cellW;
    }
    while (scrubAccRef.current >= cellW) {
      stepScrub(laneId, -1);
      scrubAccRef.current -= cellW;
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ptr = pointerRef.current;
    pointerRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    if (!ptr || ptr.dragged) return;
    const lane = hitLane(e.clientY, e.currentTarget);
    if (!lane) {
      setExpanded(null);
      return;
    }
    if (expanded?.id === lane.id) {
      setExpanded(null);
      return;
    }
    // Crystal tap: each lane rings its own NOW-Chord degree (slow lanes low, fast lanes high).
    const audio = getClockAudio();
    if (audio) {
      const order = lanesRef.current.findIndex(l => l.id === lane.id);
      playCrystalTap(audio, Math.max(0, lanesRef.current.length - 1 - order));
    }
    setExpanded(lane);
  };

  const showGroup = (group: readonly OrreryLaneId[]) => {
    const keep = new Set<OrreryLaneId>(group);
    setHidden(new Set(visibleOrreryLaneIds().filter(id => !keep.has(id))));
  };

  const visibleCount = visibleOrreryLaneIds().filter(id => !hidden.has(id)).length;

  return (
    <div className="onyx-root">
      <div
        className="onyx-device onyx-orrery-device"
      >
        <OnyxHeliodromeFilm />
        <ChamberHeader title="Heliodrome" guide="heliodrome" onBack={onBack} />
        <div className="onyx-orrery-header" ref={headRef}>
          <div className="onyx-orrery-mast">
            <div className="onyx-orrery-title" aria-hidden />
            <div className="onyx-orrery-controls">
              <button
                type="button"
                className={`onyx-orrery-filter-btn${frozen ? " is-on" : ""}`}
                onClick={() => {
                  if (frozen) goLive("heliodrome");
                  else freezeNow("heliodrome");
                  setExpanded(null);
                }}
                title="Freeze the running clock (the Orrery and the Earth view hold too). Tap a box for details. Hold and drag to move time."
              >
                {frozen ? "Time frozen" : "Freeze time"}
              </button>
              <PneumaWhen by="heliodrome" chipClass="onyx-orrery-filter-btn" />

              {natalDate && (
                <button
                  type="button"
                  className="onyx-orrery-filter-btn"
                  onClick={() => {
                    viewDateRef.current = new Date(natalDate.getTime());
                    holdAt(natalDate.getTime(), "heliodrome");
                    setExpanded(null);
                  }}
                  title="Freeze at the birthday saved in Psyche — date, hour, and minute."
                >
                  Birth
                </button>
              )}
              <button
                type="button"
                className="onyx-orrery-filter-btn onyx-orrery-cycles-btn"
                onClick={() => setPickerOpen(true)}
                title="Choose which cycles are displayed"
              >
                Cycles · {visibleCount}
              </button>
              <button
                type="button"
                className="onyx-orrery-filter-btn onyx-orrery-mixer-btn"
                onClick={() => setMixerOpen(true)}
                title="Turn the high tones, low tones, ticks and bells up or down"
              >
                Mixer
              </button>
            </div>
            <div className="onyx-orrery-axis" aria-hidden="true">
              <p className="onyx-orrery-axis-kicker">every quality is an axis</p>
              <div className="onyx-orrery-laxis">
                <span className="p">Yin</span>
                <span className="bar" />
                <span className="z">0</span>
                <span className="bar" />
                <span className="r">Yang</span>
              </div>
            </div>
          </div>
        </div>
        <div className="onyx-orrery-wrap" ref={wrapRef}>
          <canvas
            ref={canvasRef}
            className={`onyx-orrery-canvas${frozen ? " is-frozen" : ""}`}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            aria-label="Heliodrome — pinch to zoom cycle rows; drag to pan when zoomed"
          />
        </div>
        {mixerOpen && <OnyxMixer onClose={() => setMixerOpen(false)} />}
        {pickerOpen && (
          <div className="onyx-orrery-teach-scrim" onClick={() => setPickerOpen(false)}>
            <section
              className="onyx-orrery-teach onyx-orrery-picker"
              role="dialog"
              aria-modal="true"
              aria-label="Choose cycles"
              onClick={event => event.stopPropagation()}
            >
              <p className="onyx-eyebrow">Cycles</p>
              <p className="onyx-layer-lead">Choose which lanes stay on the stack</p>
              <div className="onyx-orrery-picker-actions">
                <div className="onyx-orrery-picker-row">
                  <button
                    type="button"
                    className="onyx-orrery-filter-btn onyx-orrery-picker-show"
                    onClick={() => setHidden(new Set())}
                  >
                    Show all
                  </button>
                  <button
                    type="button"
                    className="onyx-orrery-filter-btn onyx-orrery-picker-hide"
                    onClick={() => setHidden(new Set(visibleOrreryLaneIds()))}
                  >
                    Hide all
                  </button>
                </div>
                <div className="onyx-orrery-picker-row onyx-orrery-picker-groups">
                  <button
                    type="button"
                    className="onyx-orrery-filter-btn"
                    onClick={() => showGroup(ORRERY_LANE_GROUPS.scientific)}
                  >
                    Scientific
                  </button>
                  <button
                    type="button"
                    className="onyx-orrery-filter-btn"
                    onClick={() => showGroup(ORRERY_LANE_GROUPS.cultural)}
                  >
                    Cultural
                  </button>
                  <button
                    type="button"
                    className="onyx-orrery-filter-btn"
                    onClick={() => showGroup(ORRERY_LANE_GROUPS.mystical)}
                  >
                    Mystical
                  </button>
                </div>
              </div>
              <ul className="onyx-orrery-picker-list">
                {visibleOrreryLaneIds().map(id => (
                  <li key={id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={!hidden.has(id)}
                        onChange={() => {
                          setHidden(prev => {
                            const next = new Set(prev);
                            if (next.has(id)) next.delete(id);
                            else next.add(id);
                            return next;
                          });
                        }}
                      />
                      {LANE_LABEL[id]}
                    </label>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="onyx-tool-btn onyx-orrery-teach-close onyx-orrery-picker-done"
                onClick={() => setPickerOpen(false)}
              >
                Done
              </button>
            </section>
          </div>
        )}
        {expanded && (
          <div
            className="onyx-orrery-teach-scrim"
            onClick={() => setExpanded(null)}
          >
            <section
              className="onyx-orrery-teach"
              role="dialog"
              aria-modal="true"
              aria-label={expanded.name}
              onClick={event => event.stopPropagation()}
            >
              <div className="onyx-orrery-teach-body">
                <div className="onyx-orrery-teach-center">
                  <p className="onyx-orrery-teach-kicker">
                    {expanded.tier === "display"
                      ? "Display pulse"
                      : expanded.tier === "measured"
                        ? "Measured sky"
                        : "Celebrated count"}
                  </p>
                  <h2 className="onyx-orrery-teach-title">{expanded.name}</h2>
                  {expanded.cells[expanded.index]?.glyph && (
                    <p className="onyx-orrery-teach-glyph">
                      {expanded.cells[expanded.index]!.glyph}
                    </p>
                  )}
                  {expanded.id === "tzolkin" && mayaPlateSrc(expanded.index) ? (
                    <figure className="onyx-orrery-teach-art onyx-orrery-teach-plate">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={mayaPlateSrc(expanded.index)!}
                        alt={`Day sign ${expanded.cells[expanded.index]?.label ?? ""}`}
                        width={120}
                        height={180}
                      />
                      <figcaption>
                        Today&apos;s day sign, {expanded.cells[expanded.index]?.label}: one of the twenty that walk
                        with the thirteen tones.
                      </figcaption>
                    </figure>
                  ) : null}
                  {mayaTone(expanded) ? (
                    <figure className="onyx-orrery-teach-art">
                      <MayaNumeral n={mayaTone(expanded)!} size={72} />
                      <figcaption>
                        Tone {mayaTone(expanded)} in Maya bar-and-dot numerals: a dot is one, a bar is five.
                      </figcaption>
                    </figure>
                  ) : null}
                  <p className="onyx-orrery-teach-now">{expanded.activeLabel}</p>
                  <p className="onyx-orrery-teach-period">
                    Full cycle · {expanded.cycle}
                  </p>
                  <div className="onyx-orrery-teach-facts">
                    {expanded.lore && (
                      <div className="onyx-orrery-lore-block">
                        <p className="onyx-orrery-lore-label">What it keeps</p>
                        <p className="onyx-decomp-source">{expanded.lore}</p>
                      </div>
                    )}
                    {expanded.origin && (
                      <div className="onyx-orrery-lore-block">
                        <p className="onyx-orrery-lore-label">Origin</p>
                        <p className="onyx-decomp-source">{expanded.origin}</p>
                      </div>
                    )}
                    {expanded.usedSince && (
                      <div className="onyx-orrery-lore-block">
                        <p className="onyx-orrery-lore-label">Used since</p>
                        <p className="onyx-decomp-source">{expanded.usedSince}</p>
                      </div>
                    )}
                    {expanded.curious && (
                      <div className="onyx-orrery-lore-block">
                        <p className="onyx-orrery-lore-label">Curious fact</p>
                        <p className="onyx-decomp-source">{expanded.curious}</p>
                      </div>
                    )}
                    {expanded.source && (
                      <div className="onyx-orrery-lore-block">
                        <p className="onyx-orrery-lore-label">Source</p>
                        <p className="onyx-decomp-source onyx-orrery-teach-source">
                          {expanded.source}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="onyx-tool-btn onyx-orrery-teach-close"
                autoFocus
                onClick={() => setExpanded(null)}
              >
                Close lane
                <span>Back to the stack</span>
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

/** The 1–13 tone a Maya or Dreamspell lane is on, for its bar-and-dot numeral (null for other lanes). */
function mayaTone(lane: OrreryLaneState): number | null {
  if (lane.id === "tzolkin") {
    const t = parseInt(lane.activeLabel, 10);
    return t >= 1 && t <= 13 ? t : null;
  }
  if (lane.id === "dreamspell-tone") return (lane.index % 13) + 1;
  if (lane.id === "dreamspell-kin") return (lane.index % 13) + 1;
  return null;
}

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

function gemCutPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + cut, y);
  ctx.lineTo(x + w - cut, y);
  ctx.lineTo(x + w, y + cut);
  ctx.lineTo(x + w, y + h - cut);
  ctx.lineTo(x + w - cut, y + h);
  ctx.lineTo(x + cut, y + h);
  ctx.lineTo(x, y + h - cut);
  ctx.lineTo(x, y + cut);
  ctx.closePath();
}

/** The live cell's name, never clipped: when it is wider than its cell, a plate grows around it (up to the canvas edge). */
const labelWidths = new Map<string, number>();
/** The widest box any of this lane's labels needs, measured once per lane and size. */
function widestLabel(ctx: CanvasRenderingContext2D, lane: OrreryLaneState, px: number, family: string): number {
  const size = Math.round(px * 2) / 2;
  const key = `${lane.id}|${size}|${lane.cells.length}|${lane.cells[0]?.label ?? ""}`;
  let need = labelWidths.get(key);
  if (need === undefined) {
    ctx.font = `600 ${size}px ${family}`;
    need = 0;
    for (const c of lane.cells) need = Math.max(need, ctx.measureText(c.label || c.glyph || lane.name).width + 16);
    if (labelWidths.size > 400) labelWidths.clear();
    labelWidths.set(key, need);
  }
  return need;
}

function drawNowLabel(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  h: number,
  cellW: number,
  canvasW: number,
  speedT: number,
) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const maxW = canvasW - 24;
  let label = text;
  while (label.length > 4 && ctx.measureText(label).width + 16 > maxW) label = `${label.slice(0, -2)}…`;
  const need = ctx.measureText(label).width + 16;
  if (need > cellW) {
    const pw = Math.min(need, maxW);
    const px = Math.max(12, Math.min(canvasW - 12 - pw, cx - pw / 2));
    drawGemCell(ctx, px, y, pw, h, speedT, true, false);
    ctx.fillStyle = "rgba(255,255,255,0.96)";
    ctx.fillText(label, px + pw / 2, y + h / 2 + 1);
    return;
  }
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.fillText(label, cx, y + h / 2 + 1);
}

function drawGemCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  speedT: number,
  atNow: boolean,
  streak: boolean,
) {
  if (w < 4 || h < 4) return;
  const cut = Math.min(7, w * 0.2, h * 0.32);
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  if (streak) {
    g.addColorStop(0, laneColor(0, 0.04));
    g.addColorStop(0.5, laneColor(0, 0.5));
    g.addColorStop(1, laneColor(0, 0.04));
  } else if (atNow) {
    g.addColorStop(0, "rgba(255,255,255,0.42)");
    g.addColorStop(0.18, laneColor(speedT, 0.72));
    g.addColorStop(0.55, laneColor(speedT, 0.38));
    g.addColorStop(1, "rgba(8,6,16,0.92)");
  } else {
    g.addColorStop(0, "rgba(255,255,255,0.1)");
    g.addColorStop(0.22, laneColor(speedT, 0.16));
    g.addColorStop(1, "rgba(6,4,12,0.7)");
  }
  ctx.save();
  gemCutPath(ctx, x, y, w, h, cut);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.clip();
  const inset = Math.max(2, cut * 0.45);
  gemCutPath(ctx, x + inset, y + inset, w - inset * 2, h - inset * 2, cut * 0.7);
  ctx.strokeStyle = atNow ? "rgba(255,255,255,0.38)" : "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  ctx.stroke();
  if (atNow) {
    const table = ctx.createLinearGradient(x, y, x + w * 0.55, y + h * 0.45);
    table.addColorStop(0, "rgba(255,255,255,0.34)");
    table.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = table;
    ctx.fillRect(x, y, w, h * 0.55);
  }
  ctx.restore();
}
