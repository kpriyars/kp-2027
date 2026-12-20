/* KP 2027 — Academic Calendar Importer (PDF, Image OCR, ICS, CSV, Text)
   Never invents academic dates; always stages for user review & duplicate detection. */

import { uid, CATS } from './utils.js';
import { S } from './state.js';
import { db, save } from './db.js';

const MONTHS = {
  jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03',
  apr: '04', april: '04', may: '05', jun: '06', june: '06',
  jul: '07', july: '07', aug: '08', august: '08', sep: '09', sept: '09', september: '09',
  oct: '10', october: '10', nov: '11', november: '11', dec: '12', december: '12'
};

export function inferCategory(text) {
  const s = (text || '').toLowerCase();
  if (/\b(cat[\s-]*1|cat[\s-]*i|cat[\s-]*2|cat[\s-]*ii|fat|final assessment|exam)\b/.test(s)) return 'Exam';
  if (/\bquiz\b/.test(s)) return 'Quiz';
  if (/\blab\b/.test(s)) return 'Lab';
  if (/\b(da|assignment|submission|deadline)\b/.test(s)) return 'Assignment';
  if (/\b(project|review|capstone)\b/.test(s)) return 'Project';
  if (/\b(holiday|pongal|republic|diwali|eid|christmas|good friday|ugadi|independence|no instructional)\b/.test(s)) return 'Holiday';
  return 'College';
}

export function normalizeDate(raw, defaultYear = '2027') {
  if (!raw) return null;
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
  if (m) {
    const yr = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${yr}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]+)(?:[\s,-]+(\d{2,4}))?$/);
  if (m && MONTHS[m[2].toLowerCase()]) {
    const yr = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : defaultYear;
    return `${yr}-${MONTHS[m[2].toLowerCase()]}-${m[1].padStart(2, '0')}`;
  }
  m = s.match(/^([A-Za-z]+)[\s]+(\d{1,2})(?:[\s,]+(\d{2,4}))?$/);
  if (m && MONTHS[m[1].toLowerCase()]) {
    const yr = m[3] ? (m[3].length === 2 ? `20${m[3]}` : m[3]) : defaultYear;
    return `${yr}-${MONTHS[m[1].toLowerCase()]}-${m[2].padStart(2, '0')}`;
  }
  return null;
}

export function parseICS(text) {
  const events = [];
  const blocks = text.split(/BEGIN:VEVENT/i).slice(1);
  for (const b of blocks) {
    const dt = b.match(/DTSTART[^:]*:(\d{4})(\d{2})(\d{2})/i);
    const sum = b.match(/SUMMARY[^:]*:([^\r\n]+)/i);
    const desc = b.match(/DESCRIPTION[^:]*:([^\r\n]+)/i);
    if (!dt || !sum) continue;
    const d = `${dt[1]}-${dt[2]}-${dt[3]}`;
    const t = sum[1].trim();
    const o = desc ? desc[1].trim() : t;
    events.push({ d, t, c: inferCategory(t + ' ' + o), o });
  }
  return events;
}

export function parseTextLines(text) {
  const lines = (text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const out = [];
  const dateRx = /(\d{4}-\d{2}-\d{2}|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{1,2}[\s-]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*(?:[\s,-]+\d{2,4})?|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\s]+\d{1,2}(?:[\s,]+\d{2,4})?)/i;

  for (const line of lines) {
    if (/^\d{4}-\d{2}-\d{2},/.test(line)) {
      const [d, t, c, ...o] = line.split(',');
      const title = (t || '').trim();
      if (!title) continue;
      const cat = CATS[(c || '').trim()] ? c.trim() : inferCategory(title);
      out.push({ d, t: title, c: cat, o: o.join(',').trim() || line });
      continue;
    }
    const match = line.match(dateRx);
    if (!match) continue;
    const d = normalizeDate(match[1]);
    if (!d) continue;
    const rest = line.replace(match[0], '').replace(/^[\s,:\-–—|]+/, '').trim();
    if (!rest || rest.length < 2) continue;
    out.push({ d, t: rest.slice(0, 120), c: inferCategory(rest), o: line });
  }
  return out;
}

export function isDuplicateEvent(candidate) {
  const k = `${candidate.d}|${(candidate.t || '').trim().toLowerCase()}`;
  return db.ev.some(e => !e.r && `${e.d}|${(e.t || '').trim().toLowerCase()}` === k);
}

export async function processUploadedFile(file, onProgress) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.ics')) {
    const text = await file.text();
    return { text, events: parseICS(text) };
  }
  if (name.endsWith('.csv') || name.endsWith('.txt')) {
    const text = await file.text();
    return { text, events: parseTextLines(text) };
  }
  if (name.endsWith('.pdf')) {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const contentBase64 = btoa(binary);
    try {
      const res = await fetch('/api/parse-calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, contentBase64 })
      });
      if (res.ok) {
        const data = await res.json();
        return { text: data.text || '', events: data.events || [] };
      }
    } catch (_) {}
    // Fallback: extract plain text runs if serverless parser unavailable
    const raw = await file.text();
    const events = parseTextLines(raw);
    return { text: raw, events };
  }
  if (/\.(png|jpe?g|webp)$/i.test(name)) {
    if (onProgress) onProgress('Loading OCR engine for image…');
    if (!window.Tesseract) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
        s.onload = resolve;
        s.onerror = () => reject(new Error('Could not load OCR engine. Paste text manually below.'));
        document.head.appendChild(s);
      });
    }
    if (onProgress) onProgress('Extracting text from image…');
    const result = await window.Tesseract.recognize(file, 'eng');
    const text = result?.data?.text || '';
    return { text, events: parseTextLines(text) };
  }
  const fallbackText = await file.text();
  return { text: fallbackText, events: parseTextLines(fallbackText) };
}

export function commitImportedEvents(label) {
  const batchId = uid();
  let imported = 0;
  let skipped = 0;
  for (const r of S.imp) {
    if (!r.t || !r.d || isDuplicateEvent(r)) {
      skipped++;
      continue;
    }
    db.ev.push({
      id: uid(),
      t: r.t.trim(),
      c: r.c || 'College',
      d: r.d,
      tm: '',
      r: null,
      o: r.o || '',
      batchId
    });
    imported++;
  }
  db.importBatches.push({
    id: batchId,
    label: label || 'Academic Calendar',
    imported,
    skipped,
    at: new Date().toISOString()
  });
  S.imp = [];
  save();
  return { imported, skipped };
}

const DAY_NAMES = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function to24h(timeStr, ampm) {
  let [h, m] = timeStr.split(':').map(Number);
  if (ampm) {
    const ap = ampm.toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
  }
  return `${String(h).padStart(2, '0')}:${String(m || 0).padStart(2, '0')}`;
}

export function parseTimetableText(text) {
  const lines = (text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const out = [];
  for (const line of lines) {
    // 1. Strict CSV: Mon,09:00,09:50,Subject,Faculty,Room
    const parts = line.split(',').map(x => x.trim());
    const dIdxCsv = DAY_NAMES.indexOf((parts[0] || '').slice(0, 3).toLowerCase());
    if (dIdxCsv >= 0 && /^\d{1,2}:\d{2}$/.test(parts[1] || '') && parts[3]) {
      out.push({
        day: dIdxCsv + 1,
        s: parts[1].padStart(5, '0'),
        e: (parts[2] || '').padStart(5, '0') || parts[1].padStart(5, '0'),
        sub: parts[3],
        fac: parts[4] || '',
        room: parts[5] || ''
      });
      continue;
    }

    // 2. OCR / Freeform: "Mon 09:00 - 09:50 Operating Systems AB1-204"
    const dayMatch = line.match(/\b(mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\b/i);
    const timeMatch = line.match(/(\d{1,2}:\d{2})\s*(AM|PM)?\s*(?:-|–|to)\s*(\d{1,2}:\d{2})\s*(AM|PM)?/i);
    if (dayMatch && timeMatch) {
      const day = DAY_NAMES.indexOf(dayMatch[1].slice(0, 3).toLowerCase()) + 1;
      const s = to24h(timeMatch[1], timeMatch[2] || timeMatch[4]);
      const e = to24h(timeMatch[3], timeMatch[4] || timeMatch[2]);
      let rest = line
        .replace(dayMatch[0], '')
        .replace(timeMatch[0], '')
        .replace(/^[\s,:\-–—|]+/, '')
        .trim();
      if (!rest) rest = 'Class';
      const roomMatch = rest.match(/\b([A-Z]{2,4}[-\s]?\d{2,4}[A-Z]?)\b/);
      const room = roomMatch ? roomMatch[1] : '';
      if (room) rest = rest.replace(roomMatch[0], '').trim();
      out.push({ day, s, e, sub: rest.slice(0, 80), fac: '', room });
    }
  }
  return out;
}

export function parseAssignmentsText(text) {
  const lines = (text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const out = [];
  const dateRx = /(\d{4}-\d{2}-\d{2}|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{4}|\d{1,2}[\s-]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\s,-]+\d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\s]+\d{1,2}[\s,]+\d{4})/i;

  for (const line of lines) {
    if (/^\d{4}-\d{2}-\d{2},/.test(line)) {
      const [due, t, sub, desc] = line.split(',').map(x => x.trim());
      if (t) out.push({ due, t, sub: sub || '', desc: desc || '', pr: 2 });
      continue;
    }
    const match = line.match(dateRx);
    if (!match) continue;
    const due = normalizeDate(match[1]);
    if (!due) continue;
    const rest = line.replace(match[0], '').replace(/^[\s,:\-–—|]+/, '').trim();
    if (!rest) continue;
    out.push({ due, t: rest.slice(0, 100), sub: '', desc: line, pr: 2 });
  }
  return out;
}

export async function processMultipleFiles(fileList, mode, onProgress) {
  const files = Array.from(fileList || []);
  const allText = [];
  const allItems = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (onProgress) onProgress(`Processing file ${i + 1} of ${files.length}: ${file.name}…`);
    const res = await processUploadedFile(file, msg => {
      if (onProgress) onProgress(`[${i + 1}/${files.length} ${file.name}] ${msg}`);
    });
    if (res.text) allText.push(res.text);
    if (mode === 'calendar') {
      allItems.push(...(res.events || []));
    } else if (mode === 'timetable') {
      allItems.push(...parseTimetableText(res.text || ''));
    } else if (mode === 'assignments') {
      allItems.push(...parseAssignmentsText(res.text || ''));
    }
  }
  return { text: allText.join('\n'), items: allItems };
}

