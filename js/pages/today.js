/* KP 2027 — Daily Dashboard (Most Important Page) */

import { uid, esc, today, nowTimeIST, addDays, wd, diffDays, DN, fmtTime, opt, bar } from '../utils.js';
import { S, STUDY_STATUS, CARE_GROUPS } from '../state.js';
import { db, save } from '../db.js';
import { evAll } from './calendar.js';
import {
  classesForDate,
  classTasksFor,
  autoGenerateTomorrowPrep,
  renderClassList,
  renderPrepList,
  subjectList
} from './timetable.js';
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

function toMins(hhmm) {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  return h * 60 + (m || 0);
}

export function renderToday() {
  const t0 = today();
  const t1 = addDays(t0, 1);
  const nowM = toMins(nowTimeIST());
  const tf = db.prefs.timeFmt || '12h';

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

  const cls = classesForDate(t0);
  const clsList = cls || [];
  const currentCls = clsList.find(s => toMins(s.s) <= nowM && nowM < toMins(s.e));
  const nextCls = clsList.find(s => toMins(s.s) > nowM);

  const classMins = clsList.reduce((acc, s) => acc + Math.max(0, toMins(s.e) - toMins(s.s)), 0);
  const studyTargetMins = (db.lg.ai || 0) + (db.lg.py || 0) + (db.lg.lang || 0);
  const freeMins = Math.max(0, 16 * 60 - classMins - studyTargetMins);

  const g = db.gl[t0] || { att: false };
  const rest = isRestDay(t0);
  const langName = esc(db.prefs.langName || 'Language');
  const tracks = [['ai', 'AI/ML Study'], ['py', 'Python Study'], ['lang', `${langName} Study`]];

  const totalStudyDone = ['ai', 'py', 'lang'].reduce((a, k) => a + ((db.ll[k + '|' + t0] || {}).m || 0), 0);
  const careDueToday = db.rt.filter(r => rtDue(r, t0));
  const careDoneToday = careDueToday.filter(r => db.rl[r.id + '|' + t0]).length;

  // Live auto-synced prep items for tomorrow (assignments due soon for tomorrow's subjects + today's unchecked class tasks)
  const tmrwClasses = classesForDate(t1) || [];
  const tmrwSubjects = new Set(tmrwClasses.map(c => c.sub.toLowerCase()));
  const autoDueTmrw = db.tk.filter(
    t => t.st !== 'submitted' && t.st !== 'graded' && t.due && diffDays(t1, t.due) <= 3 && tmrwSubjects.has((t.sub || '').toLowerCase())
  );
  const uncheckedTodayTasks = (db.classTasks || []).filter(ct => ct.d === t0 && !ct.x);

  const isFresh = !db.tt.length && !db.tk.length && !db.ev.length;

  return `
    <div class="page-head">
      <div>
        <h1>${DN[wd(t0) - 1]}, ${t0}</h1>
        <div class="m">${esc(dailySummaryText())} · Asia/Kolkata</div>
      </div>
      <div class="row">
        <button class="o" data-jump-tab="Timetable">+ Timetable</button>
        <button class="o" data-jump-tab="Assignments">+ Due Dates</button>
        <button class="o" data-jump-tab="Data">+ 5-Image Calendar</button>
      </div>
    </div>

    <div class="grid-4">
      <div class="card"><div class="big">${clsList.length}</div><div class="m">Classes today</div></div>
      <div class="card"><div class="big">${urgentTasks.length}</div><div class="m">Deadlines (7d)</div></div>
      <div class="card"><div class="big">${totalStudyDone}m</div><div class="m">Study logged today</div></div>
      <div class="card"><div class="big">${careDueToday.length ? Math.round((careDoneToday / careDueToday.length) * 100) : 100}%</div><div class="m">Care routine today</div></div>
    </div>

    ${isFresh ? `
      <div class="card-strong">
        <b>Get Started in 1 Click</b>
        <p class="m">Upload your 5 academic calendar images, timetable screenshots, or due-date screenshots—or load a starter VIT 2027 workspace right now.</p>
        <div class="row">
          <button class="b" id="td-load-starter">Load Starter VIT 2027 Workspace</button>
          <button class="o" data-jump-tab="Data">Upload 5 Calendar Images</button>
          <button class="o" data-jump-tab="Timetable">Upload Timetable Images</button>
        </div>
      </div>
    ` : ''}

    ${currentCls ? `
      <div class="card-strong">
        <span class="tag tag-fill">In Class Now</span>
        <b>${esc(currentCls.sub)}</b> · ${fmtTime(currentCls.s, tf)}–${fmtTime(currentCls.e, tf)}
        <span class="m">${currentCls.room ? 'Room ' + esc(currentCls.room) : ''} · ends in ${toMins(currentCls.e) - nowM} min</span>
      </div>
    ` : nextCls ? `
      <div class="card">
        <span class="tag">Next Class</span>
        <b>${esc(nextCls.sub)}</b> · ${fmtTime(nextCls.s, tf)}
        <span class="m">${nextCls.room ? 'Room ' + esc(nextCls.room) + ' · ' : ''}starts in ${toMins(nextCls.s) - nowM} min</span>
      </div>
    ` : ''}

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
        ? `<div style="margin-top:6px"><b>Priority recommendation:</b> You have ${overdue.length} overdue assignment(s) starting with “${esc(overdue[0].t)}”. Complete it first or reschedule its date below.</div>`
        : urgentTasks.length
        ? `<div style="margin-top:6px"><b>Focus:</b> “${esc(urgentTasks[0].t)}” is ${rankTask(urgentTasks[0])[1].toLowerCase()}.</div>`
        : ''}
    </div>

    <div class="grid-2">
      <div>
        <h2>Today’s Classes & Daily Class Tasks</h2>
        ${cls === null ? '<p class="m">Holiday on calendar — no classes today.</p>' : !clsList.length ? '<p class="m">No classes scheduled today. Add or import your timetable.</p>' : clsList.map(s => {
          const cts = classTasksFor(t0, s.sub);
          const linkedDue = urgentTasks.filter(t => (t.sub || '').toLowerCase() === s.sub.toLowerCase());
          return `
            <div class="card">
              <div class="row between">
                <b>${fmtTime(s.s, tf)}–${fmtTime(s.e, tf)} · ${esc(s.sub)}</b>
                <span class="m">${esc(s.room || '')}</span>
              </div>
              ${s.inst ? `<div class="m">Instruction: ${esc(s.inst)}</div>` : ''}
              ${linkedDue.map(ld => `<div class="m">◆ Due ${ld.due}: <b>${esc(ld.t)}</b></div>`).join('')}
              ${cts.map(ct => `
                <label class="row" style="margin:4px 0">
                  <input type="checkbox" ${ct.x ? 'checked' : ''} data-ct-toggle="${ct.id}">
                  <span class="grow ${ct.x ? 'done' : ''}">${esc(ct.t)}</span>
                  <button class="g" type="button" data-ct-del="${ct.id}">✕</button>
                </label>
              `).join('')}
              <div class="row" style="margin-top:6px">
                <button class="chip" type="button" data-ct-chip-sub="${esc(s.sub)}" data-ct-chip-txt="Revise lecture notes">+ Revise notes</button>
                <button class="chip" type="button" data-ct-chip-sub="${esc(s.sub)}" data-ct-chip-txt="Complete class work">+ Class work</button>
                <button class="chip" type="button" data-ct-chip-sub="${esc(s.sub)}" data-ct-chip-txt="Bring lab / notebook">+ Bring material</button>
              </div>
              <div class="row" style="margin-top:6px">
                <input class="grow" placeholder="+ Custom task for ${esc(s.sub)} (Enter)" data-ct-add-sub="${esc(s.sub)}">
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div>
        <h2>Upcoming Deadlines & Academic Tasks</h2>
        ${urgentTasks.length ? urgentTasks.map(t => `
          <div class="card">
            <div class="row between">
              <span><b>${esc(t.t)}</b> <span class="tag ${t.due < t0 ? 'tag-fill' : ''}">${rankTask(t)[1]}</span></span>
              <span class="m">${esc(t.sub || '')}</span>
            </div>
            <div class="row" style="margin-top:8px">
              <input type="date" value="${t.due}" aria-label="Reschedule" data-td-due="${t.id}">
              <button class="o" data-td-sub="${t.id}">Mark submitted</button>
            </div>
          </div>
        `).join('') : '<div class="card"><p class="m">No assignments due within 7 days.</p></div>'}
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
        <h3>Tomorrow’s Upcoming Classes</h3>
        ${renderClassList(t1, 'No classes tomorrow.')}
      </div>
      <div class="card">
        <div class="row between">
          <h3>Tomorrow’s Preparation (Live Synced)</h3>
          <button class="o" id="td-tp-autogen">Save Auto-Items</button>
        </div>
        ${autoDueTmrw.map(t => `<div class="it"><span class="tag tag-muted">Due ${t.due}</span> <b>${esc(t.sub)}</b>: ${esc(t.t)}</div>`).join('')}
        ${uncheckedTodayTasks.map(ct => `<div class="it"><span class="tag tag-dashed">Carryover</span> <b>${esc(ct.sub || 'Class')}</b>: ${esc(ct.t)}</div>`).join('')}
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

  document.querySelectorAll('[data-jump-tab]').forEach(el => {
    el.onclick = () => navigate(el.dataset.jumpTab);
  });

  const starterBtn = document.getElementById('td-load-starter');
  if (starterBtn) {
    starterBtn.onclick = () => {
      navigate('Data');
      setTimeout(() => document.getElementById('load-starter')?.click(), 30);
    };
  }

  document.querySelectorAll('[data-ct-chip-sub]').forEach(el => {
    el.onclick = () => {
      db.classTasks = db.classTasks || [];
      db.classTasks.push({ id: uid(), d: t0, sub: el.dataset.ctChipSub, t: el.dataset.ctChipTxt, x: false });
      save();
      rerender();
    };
  });

  document.querySelectorAll('[data-ct-add-sub]').forEach(el => {
    el.onchange = () => {
      const t = el.value.trim();
      if (!t) return;
      db.classTasks = db.classTasks || [];
      db.classTasks.push({ id: uid(), d: t0, sub: el.dataset.ctAddSub, t, x: false });
      save();
      rerender();
    };
  });
  document.querySelectorAll('[data-ct-toggle]').forEach(el => {
    el.onchange = () => {
      const ct = (db.classTasks || []).find(x => x.id === el.dataset.ctToggle);
      if (ct) { ct.x = !ct.x; save(); rerender(); }
    };
  });
  document.querySelectorAll('[data-ct-del]').forEach(el => {
    el.onclick = () => {
      db.classTasks = (db.classTasks || []).filter(x => x.id !== el.dataset.ctDel);
      save();
      rerender();
    };
  });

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

  document.getElementById('td-tp-autogen').onclick = () => {
    autoGenerateTomorrowPrep();
    rerender();
  };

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
    db.tp.push({ id: uid(), d: t1, sub: document.getElementById('td-tp-sub').value, type: 'General', t, x: false });
    save();
    rerender();
  };

  document.getElementById('td-jr').onchange = e => {
    db.jr[t0] = Object.assign(db.jr[t0] || {}, { l: e.target.value });
    save();
  };
}
