import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMonthCells, formatCompactRangeLabel, formatDayLabel, formatRangeLabel, normalizeRange, toIso } from '../src/utils/dateRange.js';

test('month grid starts on Monday and pads to full weeks', () => {
  const cells = buildMonthCells(new Date(2026, 11, 1)); // 1 Desember 2026 = Selasa
  assert.equal(cells.length, 35);
  assert.equal(cells[0], null);
  assert.equal(toIso(cells[1]), '2026-12-01');
  assert.equal(cells.filter(Boolean).length, 31);
});

test('range label uses short Indonesian month', () => {
  assert.equal(formatDayLabel('2026-12-09'), '09 Des 2026');
  assert.equal(formatDayLabel('2026-08-01'), '01 Agu 2026');
  assert.equal(formatDayLabel(''), '');
});

test('range label joins both ends and falls back to all dates', () => {
  assert.equal(formatRangeLabel('2026-12-09', '2026-12-15'), '09 Des 2026 – 15 Des 2026');
  assert.equal(formatRangeLabel('', ''), 'Semua tanggal');
  assert.equal(formatRangeLabel('2026-12-09', ''), 'Semua tanggal');
});

test('compact label drops repeated year for mobile', () => {
  assert.equal(formatCompactRangeLabel('2026-11-15', '2026-12-15'), '15 Nov – 15 Des 2026');
  assert.equal(formatCompactRangeLabel('2025-12-20', '2026-01-05'), '20 Des 2025 – 05 Jan 2026');
  assert.equal(formatCompactRangeLabel('', ''), 'Semua tanggal');
});

test('reversed range is swapped, partial and empty ranges are kept', () => {
  assert.deepEqual(normalizeRange('2026-12-15', '2026-12-09'), {
    from: '2026-12-09',
    to: '2026-12-15'
  });
  assert.deepEqual(normalizeRange('2026-12-09', '2026-12-09'), {
    from: '2026-12-09',
    to: '2026-12-09'
  });
  assert.deepEqual(normalizeRange('', ''), { from: '', to: '' });
});
