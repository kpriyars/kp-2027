/* KP 2027 — Daily Journal */

import { esc } from '../utils.js';
import { S } from '../state.js';
import { db, save } from '../db.js';

const PROMPTS = [
  ['l', 'What I learned'],
  ['a', 'What I accomplished'],
  ['w', 'What went wrong'],
  ['i', 'What I need to improve'],
  ['p', 'Plans for tomorrow']
];

export function renderJournal() {
  const j = db.jr[S.jd] || {};
  const recent = Object.keys(db.jr).sort().reverse().slice(0, 10);

  return `
    <div class="page-head">
      <div>
        <h1>Daily Journal</h1>
        <div class="m">Structured daily reflection · Asia/Kolkata</div>
      </div>
      <input id="jr-date" type="date" value="${S.jd}" aria-label="Journal date">
    </div>

    ${PROMPTS.map(([k, label]) => `
      <h2>${label}</h2>
      <textarea id="jr-${k}" placeholder="Write here…">${esc(j[k] || '')}</textarea>
    `).join('')}

    <div class="row" style="margin-top:12px">
      <button class="b" id="jr-save">Save journal entry</button>
    </div>

    <h2>Recent Entries</h2>
    ${recent.length ? recent.map(d => `
      <div class="row it" style="cursor:pointer" data-jr-pick="${d}">
        <b class="num">${d}</b>
        <span class="m grow">${PROMPTS.filter(([k]) => db.jr[d]?.[k]).map(([, n]) => n).join(' · ')}</span>
      </div>
    `).join('') : '<p class="m">No journal entries yet.</p>'}
  `;
}

export function bindJournalEvents(rerender) {
  document.getElementById('jr-date').onchange = e => {
    S.jd = e.target.value;
    rerender();
  };
  document.getElementById('jr-save').onclick = () => {
    const obj = {};
    PROMPTS.forEach(([k]) => {
      const val = document.getElementById('jr-' + k).value.trim();
      if (val) obj[k] = val;
    });
    if (Object.keys(obj).length) db.jr[S.jd] = obj;
    else delete db.jr[S.jd];
    save();
    rerender();
  };
  document.querySelectorAll('[data-jr-pick]').forEach(el => {
    el.onclick = () => { S.jd = el.dataset.jrPick; rerender(); };
  });
}
