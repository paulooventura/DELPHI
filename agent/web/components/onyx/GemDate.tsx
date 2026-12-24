"use client";

/**
 * Pick a year, month, day and hour, cut from the temple's own stone instead of the phone's plain wheel (Paulo,
 * Dec 24 2026: "the day is not there, so we have to add the day… the whole UI has to have the same gemstone").
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type GemMoment = { /** astronomical: 0 is 1 BCE */ year: number; month: number; day: number; hour: number; minute: number };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n: number) => String(n).padStart(2, "0");

export function daysInMonth(year: number, month: number): number {
  const d = new Date(2000, 0, 1);
  d.setFullYear(year, month, 0);
  return d.getDate();
}
export function momentToMs(m: GemMoment): number {
  const d = new Date(2000, 0, 1, 0, 0, 0, 0);
  d.setFullYear(m.year, m.month - 1, Math.min(m.day, daysInMonth(m.year, m.month)));
  d.setHours(m.hour, m.minute, 0, 0);
  return d.getTime();
}
export function msToMoment(ms: number): GemMoment {
  const d = new Date(ms);
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes() };
}
export const momentLabel = (m: GemMoment, time = true) =>
  `${m.day} ${MONTHS[m.month - 1]} ${m.year <= 0 ? `${1 - m.year} BCE` : m.year}${time ? ` · ${pad(m.hour)}:${pad(m.minute)}` : ""}`;

export function GemDateSheet({
  value,
  time = true,
  minYear = -249_999,
  maxYear = 250_000,
  title = "Choose a moment",
  action = "Hold here",
  onDone,
  onClose,
}: {
  value: GemMoment;
  time?: boolean;
  minYear?: number;
  maxYear?: number;
  title?: string;
  action?: string;
  onDone: (m: GemMoment) => void;
  onClose: () => void;
}) {
  const [m, setM] = useState(value);
  const [yearText, setYearText] = useState(String(value.year <= 0 ? 1 - value.year : value.year));
  const [bce, setBce] = useState(value.year <= 0);
  const boxRef = useRef<HTMLDivElement>(null);
  const days = daysInMonth(m.year, m.month);
  const first = useMemo(() => {
    const d = new Date(2000, 0, 1);
    d.setFullYear(m.year, m.month - 1, 1);
    return d.getDay();
  }, [m.year, m.month]);

  useEffect(() => {
    boxRef.current?.focus();
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, [onClose]);

  const put = (next: Partial<GemMoment>) => {
    setM(was => {
      const n = { ...was, ...next };
      n.year = Math.max(minYear, Math.min(maxYear, n.year));
      n.day = Math.min(n.day, daysInMonth(n.year, n.month));
      return n;
    });
  };
  const setYear = (year: number) => {
    const y = Math.max(minYear, Math.min(maxYear, year));
    put({ year: y });
    setBce(y <= 0);
    setYearText(String(y <= 0 ? 1 - y : y));
  };
  const typeYear = (text: string, isBce: boolean) => {
    const clean = text.replace(/[^\d]/g, "").slice(0, 6);
    setYearText(clean);
    const n = Number(clean);
    if (n >= 1) put({ year: isBce ? 1 - n : n });
  };
  const turnMonth = (by: number) => {
    const k = m.month - 1 + by;
    const month = (((k % 12) + 12) % 12) + 1;
    const y = m.year + Math.floor(k / 12);
    if (y !== m.year) setYear(y);
    put({ month });
  };

  return createPortal(
    <div className="gem-date-veil" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="gem-date" role="dialog" aria-modal="true" aria-label={title} ref={boxRef} tabIndex={-1} onKeyDown={e => e.key !== "Escape" && e.stopPropagation()}>
        <p className="gem-date-title">{title}</p>
        <p className="gem-date-now" aria-live="polite">{momentLabel(m, time)}</p>

        <div className="gem-date-row" role="group" aria-label="Year">
          <button type="button" aria-label="One year earlier" onClick={() => setYear(m.year - 1)}>‹</button>
          <input inputMode="numeric" aria-label="Year" value={yearText} onChange={e => typeYear(e.target.value, bce)} onFocus={e => e.target.select()} onBlur={() => setYear(m.year)} />
          {minYear <= 0 ? (
            <button type="button" className="gem-date-era" aria-label={bce ? "Before the common era. Change to CE" : "Common era. Change to BCE"} onClick={() => { setBce(!bce); typeYear(yearText, !bce); }}>
              {bce ? "BCE" : "CE"}
            </button>
          ) : null}
          <button type="button" aria-label="One year later" onClick={() => setYear(m.year + 1)}>›</button>
        </div>

        <div className="gem-date-row" role="group" aria-label="Month">
          <button type="button" aria-label="Earlier month" onClick={() => turnMonth(-1)}>‹</button>
          <span className="gem-date-month">{MONTHS[m.month - 1]}</span>
          <button type="button" aria-label="Later month" onClick={() => turnMonth(1)}>›</button>
        </div>

        <div className="gem-date-days" role="group" aria-label="Day">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <span key={i} aria-hidden="true">{d}</span>
          ))}
          {Array.from({ length: days }, (_, i) => i + 1).map(d => (
            <button key={d} type="button" aria-pressed={d === m.day} aria-label={`${d} ${MONTHS[m.month - 1]}`} style={d === 1 ? { gridColumnStart: first + 1 } : undefined} onClick={() => put({ day: d })}>
              {d}
            </button>
          ))}
        </div>

        {time ? (
          <div className="gem-date-row gem-date-time" role="group" aria-label="Hour and minute">
            <button type="button" aria-label="One hour earlier" onClick={() => put({ hour: (m.hour + 23) % 24 })}>‹</button>
            <input inputMode="numeric" aria-label="Hour, 0 to 23" value={pad(m.hour)} onFocus={e => e.target.select()} onChange={e => put({ hour: Math.min(23, Number(e.target.value.replace(/\D/g, "").slice(-2)) || 0) })} />
            <b aria-hidden="true">:</b>
            <input inputMode="numeric" aria-label="Minute, 0 to 59" value={pad(m.minute)} onFocus={e => e.target.select()} onChange={e => put({ minute: Math.min(59, Number(e.target.value.replace(/\D/g, "").slice(-2)) || 0) })} />
            <button type="button" aria-label="One hour later" onClick={() => put({ hour: (m.hour + 1) % 24 })}>›</button>
          </div>
        ) : null}

        <div className="gem-date-row gem-date-do">
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="button" className="gem-date-go" onClick={() => onDone(m)}>{action}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
