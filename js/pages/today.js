/* KP 2027 — Daily Dashboard (Most Important Page) */

import { esc, today, addDays, wd, diffDays, DN, opt, bar } from '../utils.js';
import { S, STUDY_STATUS, CARE_GROUPS } from '../state.js';
import { db, save } from '../db.js';
import { evAll } from './calendar.js';
import { classesForDate, renderClassList, renderPrepList, subjectList } from './timetable.js';
import { rankTask } from './assignments.js';
import { logStudy, dsaSolvedOn } from './learning.js';
import { isRestDay } from './gym.js';
import { renderCareList, rtDue } from './care.js';

export function dailySummaryText() {
  const t0 = today();
  const cls = classesForDate(t0);
  const dueSoon = db.tk.filter(t => t.st !== 'submitted' && t.st !== 'graded' && t.due && diffDays(t0, t.due) <= 1).length;
  const careLeft = db.rt.filter(r => rtDue(r, t0) && !db.rl[r.id + '|' + t0]).length;
  return `${cls ? cls.length : 0} classes · ${dueSoon} urgent assignments · ${careLeft} care items left`;
}

export function renderToday() {
  const t0 = today();
  const t1 = addDays(t0, 1);

  // Exam countdowns
  const exams = [];
  for (let i = 0; i < 365 && exams.length < 3; i++) {
    const d = addDays(t0, i);
    evAll(d)
      .filter(e => e.c === 'Exam' || e.c === 'Quiz' || e.c === 'Lab')
      .forEach(e => {
        if (exams.length < 3 && !exams.some(x => x.e.id === e.id && x.d === d)) {
          exams.push({ e, d, days: i });
        }
      });
  }

  const urgentTasks = db.tk
    .filter(t => t.st !== 'submitted' && t.st !== 'graded' && t.due && diffDays(t0, t.due) <= 7)
    .sort((a, b) => a.due.localeCompare(b.due));
  const overdue = urgentTasks.filter(t => t.due < t0);

  // Intelligent time budget
  const cls = classesForDate(t0) || [];
  const classMins = cls.reduce((acc, s) => {
    const sM = +s.s.slice(0, 2) * 60 + +s.s.slice(3, 5);
    const eM = +s.e.slice(0, 2) * 60 + +s.e.slice(3, 5);
    return acc + Math.max(0, eM - sM);
  }, 0);
  const studyTargetMins = (db.lg.ai || 0) + (db.lg.py || 0) + (db.lg.lang || 0);
  const freeMins = Math.max(0, 16 * 60 - classMins - studyTargetMins);

  const g = db.gl[t0] || { att: false };
  const rest = isRestDay(t0);
  const langName = esc(db.prefs.langName || 'Language');
  const tracks = [['ai', 'AI/ML Study'], ['py', 'Python Study'], ['lang', `${langName} Study`]];

  return `
    <div class="page-head">
      <div>
        <h1>${DN[wd(t0) - 1]}, ${t0}</h1>
        <div class="m">${esc(dailySummaryText())} · Asia/Kolkata</div>
      </div>
    </div>

    ${exams.length ? `
      <div class="grid-3">
        ${exams.map(x => `
          <div class="card">
            <div class="big">${x.days}</div>
            <div class="m">day(s) to <b>${esc(x.e.t)}</b> (${x.d})</div>
          </div>
        `).join('')}
      </div>
    ` : ''}

    <h2>Intelligent Daily Plan</h2>
    <div class="notice">
      Classes: <b>${(classMins / 60).toFixed(1)} h</b> · Personal learning targets: <b>${(studyTargetMins / 60).toFixed(1)} h</b> · Available discretionary time: <b>${(freeMins / 60).toFixed(1)} h</b>.
      ${overdue.length
        ? `<div style="margin-top:6px"><b>Priority recommendation:</b> You have ${overdue.length} overdue assignment(s) starting with “${esc(overdue[0].t)}”. Complete it first or reschedule its date below. KP never rearranges your schedule without your action.</div>`
        : urgentTasks.length
        ? `<div style="margin-top:6px"><b>Focus:</b> “${esc(urgentTasks[0].t)}” is ${rankTask(urgentTasks[0])[1].toLowerCase()}.</div>`
        : ''}
    </div>

    <div class="grid-2">
      <div>
        <h2>Today’s College Timetable</h2>
        ${renderClassList(t0)}
      </div>
      <div>
        <h2>Upcoming Deadlines & Academic Tasks</h2>
        ${urgentTasks.length ? urgentTasks.map(t => `
          <div class="it">
            <div class="row between">
              <span><b>${esc(t.t)}</b> <span class="tag ${t.due < t0 ? 'tag-fill' : ''}">${rankTask(t)[1]}</span></span>
              <span class="m">${esc(t.sub || '')}</span>
            </div>
            <div class="row">
              <input type="date" value="${t.due}" aria-label="Reschedule" data-td-due="${t.id}">
              <button class="o" data-td-sub="${t.id}">Mark submitted</button>
            </div>
          </div>
        `).join('') : '<p class="m">No assignments due within 7 days.</p>'}
      </div>
    </div>

    <h2>Technical Learning Goals</h2>
    <div class="grid-2">
      ${tracks.map(([k, label]) => {
        const e = db.ll[k + '|' + t0] || { m: 0, s: '' };
        const goal = db.lg[k] || 30;
        return `
          <div class="card">
            <div class="row between">
              <b>${label}</b>
              <span class="m num">${e.m}/${goal} min</span>
            </div>
            ${bar((e.m / goal) * 100)}
            <div class="row" style="margin-top:8px">
              <button class="o" data-td-study="${k}" data-mins="${e.m + 15}">+15 min</button>
              <select class="grow" data-td-st="${k}" aria-label="${label} status">${opt(STUDY_STATUS, e.s)}</select>
            </div>
          </div>
        `;
      }).join('')}
      <div class="card">
        <div class="row between">
          <b>DSA Study</b>
          <span class="m num">${dsaSolvedOn(t0)}/${db.dg} solved</span>
        </div>
        ${bar((dsaSolvedOn(t0) / (db.dg || 1)) * 100)}
        <div class="row" style="margin-top:8px">
          <button class="o" id="td-go-dsa">Log DSA problem</button>
        </div>
      </div>
    </div>

    <h2>Gym Activity</h2>
    <div class="card">
      <div class="row between">
        <span>Today's split: <b>${esc(db.gs[wd(t0)])}</b>${rest ? ' (Rest day)' : ''}</span>
        ${rest ? '' : `<label><input id="td-gym" type="checkbox" ${g.att ? 'checked' : ''}> Attended gym today</label>`}
      </div>
    </div>

    <div class="grid-3">
      ${CARE_GROUPS.map(([k, label]) => `
        <div class="card">
          <h3>${label}</h3>
          ${renderCareList(k, t0)}
        </div>
      `).join('')}
    </div>

    <h2>Tomorrow’s Timetable & Preparation · ${t1}</h2>
    <div class="grid-2">
      <div class="card">
        <h3>Tomorrow’s Timetable</h3>
        ${renderClassList(t1, 'No classes tomorrow.')}
      </div>
      <div class="card">
        <h3>Tomorrow’s Preparation</h3>
        ${renderPrepList(t1)}
        <div class="row" style="margin-top:8px">
          <select id="td-tp-sub"><option value="">General</option>${opt(subjectList())}</select>
          <input id="td-tp-txt" class="grow" placeholder="Add preparation task…">
          <button class="b" id="td-tp-add">Add</button>
        </div>
      </div>
    </div>

    <h2>Daily Journal · Quick Entry</h2>
    <textarea id="td-jr" placeholder="What did I learn today?">${esc((db.jr[t0] || {}).l || '')}</textarea>
  `;
}

export function bindTodayEvents(rerender, navigate) {
  const t0 = today();
  const t1 = addDays(t0, 1);

  document.querySelectorAll('[data-td-due]').forEach(el => {
    el.onchange = () => {
      const task = db.tk.find(x => x.id === el.dataset.tdDue);
      if (task) { task.due = el.value; save(); rerender(); }
    };
  });
  document.querySelectorAll('[data-td-sub]').forEach(el => {
    el.onclick = () => {
      const task = db.tk.find(x => x.id === el.dataset.tdSub);
      if (task) { task.st = 'submitted'; task.pg = 100; save(); rerender(); }
    };
  });

  document.querySelectorAll('[data-td-study]').forEach(el => {
    el.onclick = () => {
      logStudy(el.dataset.tdStudy, 'm', +el.dataset.mins);
      rerender();
    };
  });
  document.querySelectorAll('[data-td-st]').forEach(el => {
    el.onchange = () => {
      logStudy(el.dataset.tdSt, 's', el.value);
      rerender();
    };
  });

  document.getElementById('td-go-dsa').onclick = () => {
    S.ln = 'ds';
    navigate('Learn');
  };

  const gymChk = document.getElementById('td-gym');
  if (gymChk) {
    gymChk.onchange = e => {
      const g = db.gl[t0] || (db.gl[t0] = { type: db.gs[wd(t0)], ex: [], cardio: 0, dur: 0, steps: 0, note: '', att: false });
      g.att = e.target.checked;
      save();
      rerender();
    };
  }

  document.querySelectorAll('[data-care-chk]').forEach(el => {
    el.onchange = () => {
      const key = el.dataset.careChk + '|' + el.dataset.careDate;
      if (db.rl[key]) delete db.rl[key];
      else db.rl[key] = 1;
      save();
      rerender();
    };
  });

  document.querySelectorAll('[data-tp-toggle]').forEach(el => {
    el.onchange = () => {
      const p = db.tp.find(x => x.id === el.dataset.tpToggle);
      if (p) { p.x = !p.x; save(); rerender(); }
    };
  });
  document.querySelectorAll('[data-tp-del]').forEach(el => {
    el.onclick = () => {
      db.tp = db.tp.filter(x => x.id !== el.dataset.tpDel);
      save();
      rerender();
    };
  });
  document.getElementById('td-tp-add').onclick = () => {
    const t = document.getElementById('td-tp-txt').value.trim();
    if (!t) return;
    db.tp.push({ id: Date.now().toString(36), d: t1, sub: document.getElementById('td-tp-sub').value, type: 'General', t, x: false });
    save();
    rerender();
  };

  document.getElementById('td-jr').onchange = e => {
    db.jr[t0] = Object.assign(db.jr[t0] || {}, { l: e.target.value });
    save();
  };
}
