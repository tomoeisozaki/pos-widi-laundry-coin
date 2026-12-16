export const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const WEEKDAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

export function parseIso(iso) {
  if (!iso) return null;
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function toIso(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatDayLabel(iso) {
  const date = parseIso(iso);
  if (!date) return '';
  return `${String(date.getDate()).padStart(2, '0')} ${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatRangeLabel(from, to) {
  if (!from || !to) return 'Semua tanggal';
  return `${formatDayLabel(from)} – ${formatDayLabel(to)}`;
}

// Versi mobile: tahun awal tidak diulang agar muat satu baris dengan kontrol lain.
export function formatCompactRangeLabel(from, to) {
  if (!from || !to) return 'Semua tanggal';
  const start = parseIso(from);
  const end = parseIso(to);
  if (start.getFullYear() === end.getFullYear()) {
    return `${String(start.getDate()).padStart(2, '0')} ${MONTHS_SHORT[start.getMonth()]} – ${formatDayLabel(to)}`;
  }
  return formatRangeLabel(from, to);
}

export function normalizeRange(start, end) {
  if (!start || !end) return { from: start || '', to: end || '' };
  return start <= end ? { from: start, to: end } : { from: end, to: start };
}

// Grid 7 kolom mulai Senin; sel kosong di awal/akhir bulan bernilai null.
export function buildMonthCells(viewDate) {
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const leading = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = Array.from({ length: leading }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(new Date(year, month, day));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
