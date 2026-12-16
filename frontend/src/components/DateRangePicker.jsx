import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CalendarIcon } from './Icons';
import {
  MONTHS,
  WEEKDAYS,
  buildMonthCells,
  formatCompactRangeLabel,
  formatDayLabel,
  formatRangeLabel,
  normalizeRange,
  parseIso,
  toIso
} from '../utils/dateRange';

export default function DateRangePicker({ from = '', to = '', onChange, className = '' }) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => {
    const base = parseIso(from) || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const [draftFrom, setDraftFrom] = useState('');
  const [hovered, setHovered] = useState('');
  const [popOffset, setPopOffset] = useState(0);
  const rootRef = useRef(null);

  // Geser pop-up ke kiri bila akan keluar layar (mis. HP sempit).
  useLayoutEffect(() => {
    if (!open) return undefined;
    function reposition() {
      const root = rootRef.current;
      if (!root) return;
      const width = Math.min(320, window.innerWidth - 32);
      const left = root.getBoundingClientRect().left;
      const overflowRight = left + width - (window.innerWidth - 16);
      // Jangan sampai pop-up justru terdorong keluar sisi kiri.
      setPopOffset(Math.max(16 - left, overflowRight > 0 ? -Math.ceil(overflowRight) : 0));
    }
    reposition();
    window.addEventListener('resize', reposition);
    return () => window.removeEventListener('resize', reposition);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    function handlePointerDown(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    }
    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  function toggleOpen() {
    if (!open) {
      const base = parseIso(from) || new Date();
      setViewDate(new Date(base.getFullYear(), base.getMonth(), 1));
      setDraftFrom('');
      setHovered('');
    }
    setOpen((prev) => !prev);
  }

  function commitRange(start, end) {
    const range = normalizeRange(start, end);
    setDraftFrom('');
    setOpen(false);
    onChange(range);
  }

  function handleDayClick(iso) {
    // Klik pertama memilih tanggal mulai, klik kedua menutup kalender dengan rentang final.
    if (!draftFrom) setDraftFrom(iso);
    else commitRange(draftFrom, iso);
  }

  const start = draftFrom || from;
  const previewEnd = draftFrom ? hovered : to;
  const { from: rangeFrom, to: rangeTo } = normalizeRange(start, previewEnd);
  const todayIso = toIso(new Date());

  const label = formatRangeLabel(from, to);
  const compactLabel = formatCompactRangeLabel(from, to);
  const labelMuted = from && to ? '' : ' text-muted';

  return (
    <div className={`widi-daterange ${className}`.trim()} ref={rootRef}>
      <button
        type="button"
        className="widi-input widi-daterange-trigger d-flex align-items-center justify-content-between"
        onClick={toggleOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className={`widi-daterange-label d-none d-md-inline${labelMuted}`}>{label}</span>
        <span className={`widi-daterange-label d-md-none${labelMuted}`}>{compactLabel}</span>
        <CalendarIcon size={18} />
      </button>

      {open && (
        <div
          className="widi-daterange-pop"
          role="dialog"
          aria-label="Pilih rentang tanggal"
          style={{ left: popOffset }}
        >
          <div className="widi-daterange-head">
            <button
              type="button"
              className="widi-daterange-nav"
              aria-label="Bulan sebelumnya"
              onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))}
            >
              ‹
            </button>
            <div className="fw-semibold small">
              {MONTHS[viewDate.getMonth()]} {viewDate.getFullYear()}
            </div>
            <button
              type="button"
              className="widi-daterange-nav"
              aria-label="Bulan berikutnya"
              onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))}
            >
              ›
            </button>
          </div>

          <div className="widi-daterange-grid">
            {WEEKDAYS.map((day) => (
              <div key={day} className="widi-daterange-weekday">
                {day}
              </div>
            ))}
            {buildMonthCells(viewDate).map((date, index) => {
              if (!date) return <span key={`blank-${index}`} />;
              const iso = toIso(date);
              const isEdge = iso === start || iso === to;
              const inRange = rangeFrom && rangeTo && iso > rangeFrom && iso < rangeTo;
              const classes = [
                'widi-daterange-day',
                inRange ? 'is-range' : '',
                isEdge ? 'is-edge' : '',
                iso === todayIso && !isEdge ? 'is-today' : ''
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={iso}
                  type="button"
                  className={classes}
                  aria-label={formatDayLabel(iso)}
                  onClick={() => handleDayClick(iso)}
                  onMouseEnter={() => setHovered(iso)}
                  onFocus={() => setHovered(iso)}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>

          <div className="widi-daterange-hint">Klik tanggal mulai, lalu tanggal selesai.</div>
        </div>
      )}
    </div>
  );
}
