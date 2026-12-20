/* KP 2027 — Core Utilities (Asia/Kolkata timezone, formatting, recurrence, SVG charts) */

export const pad = n => String(n).padStart(2, '0');

export const uid = () =>
  (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID().slice(0, 12)
    : Math.random().toString(36).slice(2, 11);

export const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

/** Current date YYYY-MM-DD in Asia/Kolkata */
export const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

/** Current HH:MM (24h) in Asia/Kolkata */
export const nowTimeIST = () =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(new Date());

export const addDays = (s, n) => {
  const d = new Date(s + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** 1 = Mon .. 7 = Sun */
export const wd = s => new Date(s + 'T00:00:00Z').getUTCDay() || 7;

export const diffDays = (a, b) =>
  Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);

export const mondayOf = d => addDays(d, 1 - wd(d));

export const ym = d => +d.slice(0, 4) * 12 + +d.slice(5, 7) - 1;

export const DN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const MN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

/** Monochromatic category symbols */
export const CATS = {
  College: '■',
  Exam: '▲',
  Quiz: '△',
  Lab: '□',
  Assignment: '◆',
  Project: '◇',
  Holiday: '○',
  Study: '●',
  Gym: '★',
  Care: '✚',
  Personal: '•'
};

export const fmtTime = (hhmm, mode = '12h') => {
  if (!hhmm) return '';
  if (mode === '24h') return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  let h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return hhmm;
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${ap}`;
};

export const opt = (arr, val) =>
  arr.map(x => {
    const [k, l] = Array.isArray(x) ? x : [x, x];
    return `<option value="${esc(k)}" ${String(k) === String(val) ? 'selected' : ''}>${esc(l)}</option>`;
  }).join('');

export const bar = pct =>
  `<div class="bar"><b style="width:${Math.max(0, Math.min(100, pct))}%"></b></div>`;

/** Pure monochromatic SVG sparkline */
export const spark = (vals, unit = '') => {
  if (!vals || vals.length < 2) {
    return '<span class="m">Log at least two entries to display a graph.</span>';
  }
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const range = hi - lo || 1;
  const pts = vals
    .map((v, i) => `${((i / (vals.length - 1)) * 300).toFixed(1)},${(55 - ((v - lo) / range) * 48).toFixed(1)}`)
    .join(' ');
  return `
    <svg viewBox="0 0 300 62" width="100%" height="62" preserveAspectRatio="none" role="img" aria-label="Trend graph">
      <line x1="0" y1="58" x2="300" y2="58" stroke="var(--border)" stroke-width="1" />
      <polyline fill="none" stroke="var(--ink)" stroke-width="1.6" points="${pts}" />
    </svg>
    <div class="m num">Range: ${lo}${unit} – ${hi}${unit} · Latest: ${vals[vals.length - 1]}${unit}</div>
  `;
};

/* Recurrence engine */
export const FR = [
  ['DAILY', 'Daily', 'day(s)'],
  ['WEEKLY', 'Weekly', 'week(s)'],
  ['MONTHLY', 'Monthly', 'month(s)'],
  ['YEARLY', 'Yearly', 'year(s)']
];

export function occ(e, d) {
  const r = e.r;
  if (!r) return e.d === d;
  if (d < e.d || (r.u && d > r.u)) return false;
  const i = r.i || 1;
  if (r.f === 'DAILY') return diffDays(e.d, d) % i === 0;
  if (r.f === 'WEEKLY') {
    const b = r.b && r.b.length ? r.b : [wd(e.d)];
    return b.includes(wd(d)) && Math.floor(diffDays(mondayOf(e.d), mondayOf(d)) / 7) % i === 0;
  }
  if (r.f === 'MONTHLY') return d.slice(8) === e.d.slice(8) && (ym(d) - ym(e.d)) % i === 0;
  return d.slice(5) === e.d.slice(5) && (+d.slice(0, 4) - +e.d.slice(0, 4)) % i === 0;
}

export function descrRec(r) {
  if (!r) return '';
  const i = r.i || 1;
  const f = FR.find(x => x[0] === r.f);
  if (!f) return '';
  return (i === 1 ? f[1].toLowerCase() : `every ${i} ${f[2]}`)
    + (r.f === 'WEEKLY' && r.b && r.b.length ? ' on ' + r.b.map(k => DN[k - 1]).join(', ') : '')
    + (r.u ? ' until ' + r.u : '');
}

export function recUI(p, r) {
  r = r || {};
  const b = r.b || [];
  return `
    <span class="row">
      <select id="${p}f" aria-label="Repeat" data-action="rec-toggle" data-prefix="${p}">
        <option value="">Once</option>
        ${FR.map(x => `<option value="${x[0]}" ${r.f === x[0] ? 'selected' : ''}>${x[1]}</option>`).join('')}
      </select>
      <span id="${p}x" class="row" ${r.f ? '' : 'hidden'}>
        every <input id="${p}i" type="number" min="1" value="${r.i || 1}" style="width:58px">
        <span id="${p}w" ${r.f === 'WEEKLY' ? '' : 'hidden'}>
          ${DN.map((l, k) => `<label><input type="checkbox" id="${p}d${k + 1}" ${b.includes(k + 1) ? 'checked' : ''}>${l[0]}</label>`).join(' ')}
        </span>
        ends <input id="${p}u" type="date" value="${r.u || ''}" aria-label="Ends on">
      </span>
    </span>
  `;
}

export function readRec(p) {
  const fEl = document.getElementById(p + 'f');
  if (!fEl || !fEl.value) return null;
  const f = fEl.value;
  return {
    f,
    i: Math.max(1, +document.getElementById(p + 'i').value || 1),
    b: f === 'WEEKLY' ? [1, 2, 3, 4, 5, 6, 7].filter(k => document.getElementById(p + 'd' + k)?.checked) : [],
    u: document.getElementById(p + 'u')?.value || ''
  };
}

export function csvString(rows) {
  if (!rows || !rows.length) return '';
  const keys = [...new Set(rows.flatMap(r => Object.keys(r)))];
  return [
    keys.join(','),
    ...rows.map(r =>
      keys.map(k => `"${String(typeof r[k] === 'object' && r[k] ? JSON.stringify(r[k]) : r[k] ?? '').replace(/"/g, '""')}"`).join(',')
    )
  ].join('\n');
}

export function downloadFile(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
