/* KP 2027 — Daily Dashboard (Most Important Page) */

import { uid, esc, today, nowTimeIST, addDays, wd, diffDays, DN, fmtTime, opt, bar } from '../utils.js';
import { S, STUDY_STATUS, CARE_GROUPS } from '../state.js';
import { db, save } from '../db.js';
import { evAll } from './calendar.js';
import { classesForDate, classTasksFor, subjectList } from './timetable.js';
import { rankTask } from './assignments.js';
import { logStudy, dsaDoneOn } from './learning.js';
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

  // Upcoming Exams (uniform solid monochrome style)
  const exams = [];
  for (let i = 0; i < 365 && exams.length < 6; i++) {
    const d = addDays(t0, i);
    evAll(d)
      .filter(e => e.c === 'Exam' || e.c === 'Quiz' || e.c === 'Lab')
      .forEach(e => {
        if (exams.length < 6 && !exams.some(x => x.e.id === e.id && x.d === d)) {
          exams.push({ e, d, days: i });
        }
      });
  }

  const urgentTasks = db.tk
    .filter(t => t.st !== 'submitted' && t.st !== 'graded')
    .sort((a, b) => (a.due || '9999-99-99').localeCompare(b.due || '9999-99-99'));

  const cls = classesForDate(t0);
  const clsList = cls || [];
  const tmrw = classesForDate(t1);
  const tmrwList = tmrw || [];

  const currentCls = clsList.find(s => toMins(s.s) <= nowM && nowM < toMins(s.e));
  const nextCls = clsList.find(s => toMins(s.s) > nowM);

  const g = db.gl[t0] || { att: false };
  const rest = isRestDay(t0);
  const tracks = [['ai', 'AI/ML'], ['py', 'Python'], ['cpp', 'C++']];

  const totalStudyDone = ['ai', 'py', 'cpp'].reduce((a, k) => a + ((db.ll[k + '|' + t0] || {}).m || 0), 0);
  const careDueToday = db.rt.filter(r => rtDue(r, t0));
  const careDoneToday = careDueToday.filter(r => db.rl[r.id + '|' + t0]).length;

  return `
    <div class="page-head">
      <div>
        <h1>${DN[wd(t0) - 1]}, ${t0}</h1>
        <div class="m">${esc(dailySummaryText())} · Asia/Kolkata</div>
      </div>
      <div class="row">
        <button class="o" data-jump-tab="Timetable">+ Timetable</button>
        <button class="o" data-jump-tab="Assignments">+ Assignments</button>
        <button class="o" data-jump-tab="Data">+ Calendar Images</button>
      </div>
    </div>

    <div class="grid-4">
      <div class="card"><div class="big">${clsList.length}</div><div class="m">Classes today</div></div>
      <div class="card"><div class="big">${exams.length}</div><div class="m">Upcoming exams</div></div>
      <div class="card"><div class="big">${totalStudyDone}m</div><div class="m">Study logged today</div></div>
      <div class="card"><div class="big">${careDueToday.length ? Math.round((careDoneToday / careDueToday.length) * 100) : 100}%</div><div class="m">Care routine today</div></div>
    </div>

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

    <h2>Today’s Classes (${DN[wd(t0) - 1]}, ${t0}) & What I’m Supposed To Do</h2>
    ${cls === null ? '<div class="card"><p class="m">Holiday on calendar — no classes today.</p></div>'
      : !clsList.length ? '<div class="card"><p class="m">No classes added for today. Go to <b>Timetable</b> to add your classes.</p></div>'
      : `<div class="grid-2">${clsList.map(s => {
        const cts = classTasksFor(t0, s.sub);
        return `
          <div class="card">
            <div class="row between">
              <b>${fmtTime(s.s, tf)}–${fmtTime(s.e, tf)} · ${esc(s.sub)}</b>
              <span class="m">${esc(s.fac || '')}${s.room ? ' · ' + esc(s.room) : ''}</span>
            </div>
            ${cts.map(ct => `
              <label class="row" style="margin:6px 0">
                <input type="checkbox" ${ct.x ? 'checked' : ''} data-ct-toggle="${ct.id}">
                <span class="grow ${ct.x ? 'done' : ''}">${esc(ct.t)}</span>
                <button class="g" type="button" data-ct-del="${ct.id}">✕</button>
              </label>
            `).join('') || '<div class="m" style="margin:6px 0">No tasks written for this class yet.</div>'}
            <div class="row" style="margin-top:8px">
              <input class="grow" placeholder="Write what you’re supposed to do for ${esc(s.sub)} (Enter)" data-ct-add-sub="${esc(s.sub)}">
            </div>
          </div>
        `;
      }).join('')}</div>`}

    <h2>Next Day’s Classes (${DN[wd(t1) - 1]}, ${t1}) & What To Remember For Each Class</h2>
    ${tmrw === null ? '<div class="card"><p class="m">Tomorrow is a holiday — no classes.</p></div>'
      : !tmrwList.length ? '<div class="card"><p class="m">No classes scheduled for tomorrow.</p></div>'
      : `<div class="grid-2">${tmrwList.map(s => {
        const prepForSub = db.tp.filter(p => p.d === t1 && (p.sub || '').toLowerCase() === s.sub.toLowerCase());
        return `
          <div class="card">
            <div class="row between">
              <b>${fmtTime(s.s, tf)}–${fmtTime(s.e, tf)} · ${esc(s.sub)}</b>
              <span class="m">${esc(s.fac || '')}${s.room ? ' · ' + esc(s.room) : ''}</span>
            </div>
            ${prepForSub.map(p => `
              <label class="row" style="margin:6px 0">
                <input type="checkbox" ${p.x ? 'checked' : ''} data-tp-toggle="${p.id}">
                <span class="grow ${p.x ? 'done' : ''}">${esc(p.t)}</span>
                <button class="g" type="button" data-tp-del="${p.id}">✕</button>
              </label>
            `).join('') || '<div class="m" style="margin:6px 0">Nothing noted to remember yet.</div>'}
            <div class="row" style="margin-top:8px">
              <input class="grow" placeholder="What to remember for ${esc(s.sub)} tomorrow (Enter)" data-tp-class-sub="${esc(s.sub)}">
            </div>
          </div>
        `;
      }).join('')}</div>`}

    <h2>Exams</h2>
    ${exams.length ? `
      <div class="grid-3">
        ${exams.map(x => `
          <div class="card" style="background:var(--inv-bg);color:var(--inv-ink);border-color:var(--inv-bg)">
            <div class="row between" style="margin:0 0 6px">
              <span class="tag" style="border-color:var(--inv-ink);color:var(--inv-ink)">${esc(x.e.c)}</span>
              <span class="num" style="font-size:.82rem;opacity:.85">${x.d}</span>
            </div>
            <div class="big">${x.days}d</div>
            <div style="margin-top:4px;font-weight:600">${esc(x.e.t)}</div>
          </div>
        `).join('')}
      </div>
    ` : '<div class="card"><p class="m">No upcoming exams on your calendar.</p></div>'}

    <h2>Assignments (By Subject)</h2>
    ${urgentTasks.length ? urgentTasks.slice(0, 8).map(t => `
      <div class="card">
        <div class="row between">
          <div>
            <span class="tag ${t.due && t.due < t0 ? 'tag-fill' : ''}">${esc(t.sub || 'General')}</span>
            <b style="margin-left:6px">${esc(t.t)}</b>
            <span class="m">· ${rankTask(t)[1]}${t.due ? ' (' + t.due + ')' : ''}</span>
          </div>
          <div class="row">
            <input type="date" value="${t.due || ''}" aria-label="Reschedule" data-td-due="${t.id}">
            <button class="o" data-td-sub="${t.id}">Submitted</button>
          </div>
        </div>
      </div>
    `).join('') : '<div class="card"><p class="m">No pending assignments.</p></div>'}

    <h2>Study Goals (Your Allotted Topics)</h2>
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
          <b>DSA (1–2 videos/day)</b>
          <span class="m num">${dsaDoneOn(t0)}/${db.dg} completed</span>
        </div>
        ${bar((dsaDoneOn(t0) / (db.dg || 2)) * 100)}
        <div class="row" style="margin-top:8px">
          <button class="o" id="td-go-dsa">Log DSA video / problem</button>
        </div>
      </div>
    </div>

    <h2>Gym & Personal Care</h2>
    <div class="card">
      <div class="row between">
        <span><b>Gym:</b> ${esc(db.gs[wd(t0)])}${rest ? ' (Rest day)' : ''}</span>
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

  document.querySelectorAll('[data-tp-class-sub]').forEach(el => {
    el.onchange = () => {
      const t = el.value.trim();
      if (!t) return;
      db.tp.push({ id: uid(), d: t1, sub: el.dataset.tpClassSub, type: 'Remember', t, x: false });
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

  document.getElementById('td-jr').onchange = e => {
    db.jr[t0] = Object.assign(db.jr[t0] || {}, { l: e.target.value });
    save();
  };
}
