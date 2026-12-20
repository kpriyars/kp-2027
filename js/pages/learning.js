/* KP 2027 — Four Independent Technical Learning Trackers
   A. AI/ML · B. Python · C. C++ · D. DSA (1–2 videos/day + problems) */

import { uid, esc, today, addDays, opt, bar, spark } from '../utils.js';
import { S, LEARN_TRACKS, STUDY_STATUS } from '../state.js';
import { db, save } from '../db.js';

export const studyMins = (track, d) => +(db.ll[track + '|' + d] || {}).m || 0;
export const dsaDoneOn = d => db.ds.filter(p => p.d === d && p.st === 'solved').length;

export function logStudy(track, field, val) {
  const d = today();
  const key = track + '|' + d;
  const entry = db.ll[key] || (db.ll[key] = { m: 0, s: '', n: '' });
  entry[field] = field === 'm' ? Math.max(0, +val || 0) : val;
  if (field === 'm' && entry.m >= (db.lg[track] || 30) && !entry.s) {
    entry.s = 'done';
  }
  save();
}

export function renderLearning() {
  const t0 = today();
  const tr = S.ln || 'ai';
  let content = '';

  if (tr === 'ds') {
    const last7 = Array.from({ length: 7 }, (_, i) => addDays(t0, i - 6));
    const solvedTotal = db.ds.filter(p => p.st === 'solved').length;
    const byTopic = {};
    const byDiff = { Easy: 0, Medium: 0, Hard: 0 };
    db.ds.filter(p => p.st === 'solved').forEach(p => {
      byTopic[p.tp || 'General'] = (byTopic[p.tp || 'General'] || 0) + 1;
      if (byDiff[p.df] !== undefined) byDiff[p.df]++;
    });
    const dueRev = db.ds.filter(p => p.rv && p.rv <= t0);

    content = `
      <div class="grid-3">
        <div class="card"><div class="big">${dsaDoneOn(t0)}/${db.dg}</div><div class="m">Videos / problems today (target 1–2/day)</div></div>
        <div class="card"><div class="big">${last7.reduce((a, d) => a + dsaDoneOn(d), 0)}</div><div class="m">Last 7 days</div></div>
        <div class="card"><div class="big">${solvedTotal}</div><div class="m">Total completed</div></div>
      </div>
      ${bar((dsaDoneOn(t0) / (db.dg || 2)) * 100)}
      <div class="row">
        Daily target <input id="ds-goal" type="number" min="1" max="10" value="${db.dg}" style="width:70px"> videos / problems per day
      </div>

      <h2>Log DSA Video or Problem (Your Own Allotted Topic)</h2>
      <div class="row">
        <input id="ds-name" class="grow" placeholder="Video title or problem name">
        <input id="ds-plat" placeholder="Source / Platform" style="width:145px">
        <input id="ds-topic" placeholder="Topic (allotted by you)" style="width:160px">
        <select id="ds-diff" aria-label="Difficulty">${opt(['Easy', 'Medium', 'Hard'], 'Medium')}</select>
        <select id="ds-st" aria-label="Status">${opt([['solved', 'Completed'], ['attempted', 'In Progress'], ['skipped', 'Skipped'], ['rescheduled', 'Rescheduled']], 'solved')}</select>
        <input id="ds-rev" type="date" aria-label="Revision date" title="Revision date">
        <input id="ds-min" type="number" min="0" placeholder="min" style="width:70px">
        <button class="b" id="ds-add">Log</button>
      </div>

      ${dueRev.length ? `
        <h2>Spaced Revision Due</h2>
        ${dueRev.map(p => `
          <div class="row it">
            <span class="grow"><b>${esc(p.t)}</b> <span class="m">${esc(p.tp || '')} · due ${p.rv}</span></span>
            <button class="o" data-ds-rev="${p.id}">Mark revised (+7d)</button>
          </div>
        `).join('')}
      ` : ''}

      <h2>By Your Topics</h2>
      <p class="m">${Object.entries(byTopic).map(([k, v]) => `<b>${esc(k)}</b>: ${v}`).join(' · ') || 'Nothing logged yet.'}</p>
      ${spark(last7.map(d => dsaDoneOn(d)), ' items')}

      <h2>History</h2>
      ${[...db.ds].reverse().slice(0, 25).map(p => `
        <div class="row it">
          <span class="grow">
            <b>${esc(p.t)}</b>
            <span class="m">${esc(p.pl || '—')} · ${esc(p.tp || '—')} · ${p.df} · ${p.st === 'solved' ? 'Completed' : p.st}${p.m ? ` · ${p.m} min` : ''} · ${p.d}</span>
          </span>
          <button class="g" data-ds-del="${p.id}">✕</button>
        </div>
      `).join('') || '<p class="m">No DSA videos or problems logged yet.</p>'}
    `;
  } else {
    const e = db.ll[tr + '|' + t0] || { m: 0, s: '', n: '' };
    const goal = db.lg[tr] || 30;
    const items = db.lt.filter(x => x.tr === tr);
    const doneCount = items.filter(x => x.x).length;
    const last7 = Array.from({ length: 7 }, (_, i) => addDays(t0, i - 6));

    const levelOpts = tr === 'ai'
      ? ['Topic', 'Subtopic', 'Course', 'Resource', 'Project', 'Milestone']
      : tr === 'py'
      ? ['Beginner', 'Intermediate', 'Advanced', 'Exercise', 'Practice', 'Project']
      : ['Core C++', 'STL', 'Pointers & Memory', 'OOP', 'Practice', 'Project'];

    content = `
      <div class="grid-3">
        <div class="card"><div class="big">${e.m}/${goal}</div><div class="m">Minutes today</div></div>
        <div class="card"><div class="big">${last7.reduce((a, d) => a + studyMins(tr, d), 0)}</div><div class="m">Minutes, last 7 days</div></div>
        <div class="card"><div class="big">${items.length ? Math.round((doneCount / items.length) * 100) : 0}%</div><div class="m">Your allotted topics (${doneCount}/${items.length})</div></div>
      </div>
      ${bar((e.m / goal) * 100)}

      <div class="row" style="margin-top:10px">
        Today <input id="lt-min" type="number" min="0" value="${e.m}" style="width:80px"> min
        <select id="lt-st" aria-label="Status">${opt(STUDY_STATUS, e.s)}</select>
        <input id="lt-note" class="grow" placeholder="What you studied today…" value="${esc(e.n || '')}">
        Daily target <input id="lt-goal" type="number" min="5" step="5" value="${goal}" style="width:75px"> min
      </div>

      <h2>7-Day Study Analytics</h2>
      ${spark(last7.map(d => studyMins(tr, d)), ' min')}

      <h2>Your Allotted Topics & Projects</h2>
      <p class="m">Add only the topics you allot for yourself.</p>
      <div class="row">
        <input id="lt-title" class="grow" placeholder="Topic you want to study">
        <input id="lt-sub" placeholder="Subtopic / URL (optional)" style="width:180px">
        <select id="lt-level" aria-label="Category">${opt(levelOpts)}</select>
        <button class="b" id="lt-add">Add topic</button>
      </div>
      ${items.map(x => `
        <div class="row it">
          <input type="checkbox" ${x.x ? 'checked' : ''} data-lt-toggle="${x.id}">
          <span class="grow ${x.x ? 'done' : ''}">
            <b>${esc(x.t)}</b>
            <span class="tag tag-muted">${esc(x.l)}</span>
            ${x.sub ? `<span class="m">· ${esc(x.sub)}</span>` : ''}
          </span>
          <select data-lt-status="${x.id}" aria-label="Item status">${opt(STUDY_STATUS, x.st || (x.x ? 'done' : ''))}</select>
          <button class="g" data-lt-del="${x.id}">✕</button>
        </div>
      `).join('') || '<p class="m">No topics allotted yet. Add your own above.</p>'}
    `;
  }

  return `
    <div class="page-head">
      <div>
        <h1>Technical Learning</h1>
        <div class="m">AI/ML · Python · C++ · DSA (1–2 videos/day). Allot your own topics.</div>
      </div>
    </div>
    <div class="tabs">
      ${LEARN_TRACKS.map(([k, label]) => `<button class="${k === tr ? 'b' : 'o'}" data-ln-tab="${k}">${label}</button>`).join('')}
    </div>
    ${content}
  `;
}

export function bindLearningEvents(rerender) {
  document.querySelectorAll('[data-ln-tab]').forEach(el => {
    el.onclick = () => { S.ln = el.dataset.lnTab; rerender(); };
  });

  if (S.ln === 'ds') {
    document.getElementById('ds-goal').onchange = e => {
      db.dg = Math.max(1, +e.target.value || 1);
      save();
      rerender();
    };
    document.getElementById('ds-add').onclick = () => {
      const t = document.getElementById('ds-name').value.trim();
      if (!t) return;
      db.ds.push({
        id: uid(),
        d: today(),
        t,
        pl: document.getElementById('ds-plat').value.trim(),
        tp: document.getElementById('ds-topic').value.trim(),
        df: document.getElementById('ds-diff').value,
        st: document.getElementById('ds-st').value,
        rv: document.getElementById('ds-rev').value,
        m: +document.getElementById('ds-min').value || 0
      });
      save();
      rerender();
    };
    document.querySelectorAll('[data-ds-rev]').forEach(el => {
      el.onclick = () => {
        const p = db.ds.find(x => x.id === el.dataset.dsRev);
        if (p) { p.rv = addDays(today(), 7); save(); rerender(); }
      };
    });
    document.querySelectorAll('[data-ds-del]').forEach(el => {
      el.onclick = () => {
        db.ds = db.ds.filter(x => x.id !== el.dataset.dsDel);
        save();
        rerender();
      };
    });
  } else {
    const tr = S.ln;
    document.getElementById('lt-min').onchange = e => { logStudy(tr, 'm', e.target.value); rerender(); };
    document.getElementById('lt-st').onchange = e => { logStudy(tr, 's', e.target.value); rerender(); };
    document.getElementById('lt-note').onchange = e => { logStudy(tr, 'n', e.target.value); };
    document.getElementById('lt-goal').onchange = e => {
      db.lg[tr] = Math.max(5, +e.target.value || 5);
      save();
      rerender();
    };
    document.getElementById('lt-add').onclick = () => {
      const t = document.getElementById('lt-title').value.trim();
      if (!t) return;
      db.lt.push({
        id: uid(),
        tr,
        t,
        sub: document.getElementById('lt-sub').value.trim(),
        l: document.getElementById('lt-level').value,
        st: '',
        x: false
      });
      save();
      rerender();
    };
    document.querySelectorAll('[data-lt-toggle]').forEach(el => {
      el.onchange = () => {
        const item = db.lt.find(x => x.id === el.dataset.ltToggle);
        if (item) {
          item.x = !item.x;
          item.st = item.x ? 'done' : '';
          save();
          rerender();
        }
      };
    });
    document.querySelectorAll('[data-lt-status]').forEach(el => {
      el.onchange = () => {
        const item = db.lt.find(x => x.id === el.dataset.ltStatus);
        if (item) {
          item.st = el.value;
          item.x = el.value === 'done';
          save();
          rerender();
        }
      };
    });
    document.querySelectorAll('[data-lt-del]').forEach(el => {
      el.onclick = () => {
        db.lt = db.lt.filter(x => x.id !== el.dataset.ltDel);
        save();
        rerender();
      };
    });
  }
}
