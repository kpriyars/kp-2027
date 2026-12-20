/**
 * Vercel Serverless Function: /api/parse-calendar
 * Extracts raw text from uploaded PDF/TXT/CSV/ICS files and parses
 * VIT academic calendar dates and descriptions without inventing dates.
 */
let pdfParse = null;
try {
  pdfParse = require('pdf-parse');
} catch (_) {
  pdfParse = null;
}

const MONTHS = {
  jan: '01', january: '01', feb: '02', february: '02', mar: '03', march: '03',
  apr: '04', april: '04', may: '05', jun: '06', june: '06',
  jul: '07', july: '07', aug: '08', august: '08', sep: '09', sept: '09', september: '09',
  oct: '10', october: '10', nov: '11', november: '11', dec: '12', december: '12'
};

function inferCategory(text) {
  const s = text.toLowerCase();
  if (/\b(cat[\s-]*1|cat[\s-]*i|cat[\s-]*2|cat[\s-]*ii|fat|final assessment)\b/.test(s)) return 'Exam';
  if (/\bquiz\b/.test(s)) return 'Quiz';
  if (/\blab\b/.test(s)) return 'Lab';
  if (/\b(da|assignment|submission|deadline)\b/.test(s)) return 'Assignment';
  if (/\b(project|review|capstone)\b/.test(s)) return 'Project';
  if (/\b(holiday|pongal|republic|diwali|eid|christmas|good friday|ugadi|independence|no instructional)\b/.test(s)) return 'Holiday';
  return 'College';
}

function normalizeDate(raw) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  let m = raw.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = raw.match(/^(\d{1,2})[\s-]+([A-Za-z]+)[\s,-]+(\d{4})$/);
  if (m && MONTHS[m[2].toLowerCase()]) {
    return `${m[3]}-${MONTHS[m[2].toLowerCase()]}-${m[1].padStart(2, '0')}`;
  }
  m = raw.match(/^([A-Za-z]+)[\s]+(\d{1,2})[\s,]+(\d{4})$/);
  if (m && MONTHS[m[1].toLowerCase()]) {
    return `${m[3]}-${MONTHS[m[1].toLowerCase()]}-${m[2].padStart(2, '0')}`;
  }
  return null;
}

function extractEventsFromText(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const events = [];
  const dateRegex = /(\d{4}-\d{2}-\d{2}|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{4}|\d{1,2}[\s-]+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\s,-]+\d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\s]+\d{1,2}[\s,]+\d{4})/i;

  for (const line of lines) {
    const match = line.match(dateRegex);
    if (!match) continue;
    const d = normalizeDate(match[1]);
    if (!d) continue;
    const rest = line.replace(match[0], '').replace(/^[\s,:\-–—|]+/, '').trim();
    if (!rest) continue;
    events.push({
      d,
      t: rest.slice(0, 120),
      c: inferCategory(rest),
      o: line
    });
  }
  return events;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  try {
    const { filename = '', contentBase64 = '', rawText = '' } = req.body || {};
    let text = rawText;

    if (!text && contentBase64) {
      const buf = Buffer.from(contentBase64, 'base64');
      if (filename.toLowerCase().endsWith('.pdf')) {
        if (!pdfParse) {
          return res.status(501).json({ error: 'PDF parser unavailable. Paste extracted text or upload CSV/ICS.' });
        }
        const parsed = await pdfParse(buf);
        text = parsed.text || '';
      } else {
        text = buf.toString('utf8');
      }
    }

    const events = extractEventsFromText(text || '');
    return res.status(200).json({ text, events });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to parse document' });
  }
};
