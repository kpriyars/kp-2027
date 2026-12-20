/* KP 2027 — Weekly Review, Monthly Review & 2027 Monochromatic Heatmap */

import { today, addDays, wd, MN } from '../utils.js';
import { db } from '../db.js';
import { studyMins, dsaDoneOn } from './learning.js';
import { gymDoneOn } from './gym.js';
import { rtDue } from './care.js';

function rangeStats(a, b) {
  const days = [];
  for (let d = a; d <= b; d = addDays(d, 1)) days.push(d);
  const sum = fn => days.reduce((acc, d) => acc + fn(d), 0);

  let careDue = 0;
  let careDone = 0;
  days.forEach(d => {
    db.rt.filter(r => rtDue(r, d)).forEach(r => {
      careDue++;
      if (db.rl[r.id + '|' + d]) careDone++;
    });
  });

  return {
    ai: sum(d => studyMins('ai', d)),
    py: sum(d => studyMins('py', d)),
    cpp: sum(d => studyMins('cpp', d)),
    dsa: sum(dsaDoneOn),
    gym: days.filter(gymDoneOn).length,
    care: careDue ? Math.round((careDone / careDue) * 100) : 0,
    tasksDone: db.tk.filter(t => (t.st === 'submitted' || t.st === 'graded') && t.due >= a && t.due <= b).length,
    tasksPend: db.tk.filter(t => t.st !== 'submitted' && t.st !== 'graded' && t.due && t.due >= a && t.due <= b).length,
    journal: days.filter(d => Boolean(db.jr[d])).length
  };
}

export function renderReview() {
  const t0 = today();
  const wCur = rangeStats(addDays(t0, -6), t0);
  const wPrev = rangeStats(addDays(t0, -13), addDays(t0, -7));

  const mStart = t0.slice(0, 7) + '-01';
  const prevMonthDate = addDays(mStart, -1);
  const mPrevStart = prevMonthDate.slice(0, 7) + '-01';
  const mCur = rangeStats(mStart, t0);
  const mPrev = rangeStats(mPrevStart, prevMonthDate);

  const rows = [
    ['AI/ML study (min)', 'ai'],
    ['Python study (min)', 'py'],
    ['C++ study (min)', 'cpp'],
    ['DSA videos/problems', 'dsa'],
    ['Gym sessions', 'gym'],
    ['Care consistency (%)', 'care'],
    ['Assignments submitted', 'tasksDone'],
    ['Assignments pending', 'tasksPend'],
    ['Journal days', 'journal']
  ];

  const table = (a, b, la, lb) => `
    <table>
      <thead><tr><th>Metric</th><th>${la}</th><th>${lb}</th></tr></thead>
      <tbody>
        ${rows.map(([label, k]) => `
          <tr>
            <td>${label}</td>
            <td><b>${a[k]}</b></td>
            <td class="m">${b[k]}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;

  // 2027 Annual Heatmap (0..5 intensity)
  const scores = {};
  const bump = d => { scores[d] = (scores[d] || 0) + 1; };
  for (let i = 0; i < 365; i++) {
    const d = addDays('2027-01-01', i);
    if (['ai', 'py', 'cpp'].some(k => studyMins(k, d) > 0)) bump(d);
    if (dsaDoneOn(d) > 0) bump(d);
    if (gymDoneOn(d)) bump(d);
    if (Object.keys(db.rl).some(k => k.endsWith('|' + d))) bump(d);
    if (db.jr[d]) bump(d);
  }

  return `
    <div class="page-head">
      <div>
        <h1>Review & Analytics</h1>
        <div class="m">Weekly, Monthly & 2027 Annual Consistency Heatmap.</div>
      </div>
    </div>

    <h2>Weekly Review (Last 7 Days vs Previous 7 Days)</h2>
    ${table(wCur, wPrev, 'Last 7 days', 'Previous 7 days')}

    <h2>Monthly Review (${MN[+t0.slice(5, 7) - 1]} vs ${MN[+prevMonthDate.slice(5, 7) - 1]})</h2>
    ${table(mCur, mPrev, MN[+t0.slice(5, 7) - 1], MN[+prevMonthDate.slice(5, 7) - 1])}

    <h2>2027 Annual Consistency Heatmap</h2>
    <div class="heat">
      ${Array(wd('2027-01-01') - 1).fill('<span></span>').join('')}
      ${Array.from({ length: 365 }, (_, i) => addDays('2027-01-01', i)).map(d => {
        const lvl = scores[d] || 0;
        return `<i data-lvl="${lvl}" title="${d}: ${lvl}/5 pillars completed"></i>`;
      }).join('')}
    </div>
    <p class="m">Shading reflects daily completion across: Learning, DSA, Gym, Personal Care, and Journal (0–5).</p>
  `;
}

export function bindReviewEvents() {}
