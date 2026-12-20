/* KP 2027 — Gym & Fitness Tracker */

import { uid, esc, today, addDays, wd, mondayOf, DN, spark } from '../utils.js';
import { db, save } from '../db.js';

export const gymDoneOn = d =>
  Boolean(db.gl[d] && (db.gl[d].att || (db.gl[d].ex && db.gl[d].ex.length > 0) || db.gl[d].cardio > 0));

export const isRestDay = d => /^rest$/i.test((db.gs[wd(d)] || '').trim());

export function renderGym() {
  const t0 = today();
  const g = db.gl[t0] || { type: db.gs[wd(t0)], ex: [], cardio: 0, dur: 0, steps: 0, note: '', att: false };
  const rest = isRestDay(t0);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(mondayOf(t0), i));
  const weekCount = weekDays.filter(gymDoneOn).length;
  const monthCount = Object.keys(db.gl).filter(d => d.slice(0, 7) === t0.slice(0, 7) && gymDoneOn(d)).length;
  const bmDates = Object.keys(db.bm).sort();

  return `
    <div class="page-head">
      <div>
        <h1>Gym & Fitness</h1>
        <div class="m">Today's split: <b>${esc(db.gs[wd(t0)])}</b>${rest ? ' — Rest day (not counted as missed)' : ''}</div>
      </div>
    </div>

    <div class="grid-3">
      <div class="card"><div class="big">${weekCount}</div><div class="m">Sessions this week</div></div>
      <div class="card"><div class="big">${monthCount}</div><div class="m">Sessions this month</div></div>
      <div class="card"><div class="big">${g.steps || 0}</div><div class="m">Steps today</div></div>
    </div>

    <h2>28-Day Attendance Calendar</h2>
    <div class="att">
      ${Array.from({ length: 28 }, (_, i) => addDays(t0, i - 27)).map(d => {
        const bg = gymDoneOn(d) ? 'var(--ink)' : isRestDay(d) ? 'var(--surface-2)' : 'transparent';
        return `<i title="${d}" style="background:${bg}"></i>`;
      }).join('')}
    </div>
    <p class="m">Solid = trained · Shaded = rest day · Empty = not logged</p>

    <h2>Today’s Workout Log</h2>
    <div class="row">
      <label><input id="gy-att" type="checkbox" ${g.att ? 'checked' : ''}> Attended</label>
      <input id="gy-type" value="${esc(g.type)}" aria-label="Workout type" style="width:140px">
      <input id="gy-dur" type="number" min="0" value="${g.dur || 0}" style="width:80px"> min total
      <input id="gy-cardio" type="number" min="0" value="${g.cardio || 0}" style="width:80px"> cardio min
      <input id="gy-steps" type="number" min="0" value="${g.steps || 0}" style="width:95px"> steps
    </div>

    <div class="row">
      <input id="gy-ex" class="grow" placeholder="Exercise name">
      <input id="gy-sets" type="number" min="1" placeholder="Sets" style="width:70px">
      <input id="gy-reps" type="number" min="1" placeholder="Reps" style="width:70px">
      <input id="gy-kg" type="number" step="0.5" placeholder="kg" style="width:75px">
      <button class="b" id="gy-add-ex">Add exercise</button>
    </div>
    ${(g.ex || []).map((x, i) => `
      <div class="row it">
        <span class="grow"><b>${esc(x.x)}</b> — ${x.s} × ${x.r} @ ${x.k} kg</span>
        <button class="g" data-gy-rm="${i}">✕</button>
      </div>
    `).join('')}
    <textarea id="gy-note" placeholder="Workout notes, energy, progressive overload…">${esc(g.note || '')}</textarea>

    <h2>Weekly Split</h2>
    <div class="row">
      ${DN.map((d, i) => `<label class="m">${d}<br><input data-gs-day="${i + 1}" value="${esc(db.gs[i + 1])}" style="width:92px"></label>`).join('')}
    </div>

    <h2>Body Weight & Measurements</h2>
    <div class="row">
      <input id="bm-w" type="number" step="0.1" placeholder="Weight (kg)" style="width:110px" value="${(db.bm[t0] || {}).w || ''}">
      <input id="bm-c" type="number" step="0.1" placeholder="Chest (cm)" style="width:105px" value="${(db.bm[t0] || {}).c || ''}">
      <input id="bm-t" type="number" step="0.1" placeholder="Waist (cm)" style="width:105px" value="${(db.bm[t0] || {}).t || ''}">
      <input id="bm-a" type="number" step="0.1" placeholder="Arm (cm)" style="width:100px" value="${(db.bm[t0] || {}).a || ''}">
      <button class="b" id="bm-save">Save metrics</button>
    </div>
    <div class="grid-2">
      <div class="card"><h3>Weight Trend</h3>${spark(bmDates.filter(d => db.bm[d].w).slice(-30).map(d => db.bm[d].w), ' kg')}</div>
      <div class="card"><h3>Waist Trend</h3>${spark(bmDates.filter(d => db.bm[d].t).slice(-30).map(d => db.bm[d].t), ' cm')}</div>
    </div>

    <h2>Fitness Milestones</h2>
    <div class="row">
      <input id="gm-title" class="grow" placeholder="Milestone (e.g. Bench 80kg, 5km < 25m)">
      <button class="b" id="gm-add">Add milestone</button>
    </div>
    ${(db.gm || []).map(m => `
      <label class="row it">
        <input type="checkbox" ${m.x ? 'checked' : ''} data-gm-toggle="${m.id}">
        <span class="grow ${m.x ? 'done' : ''}">${esc(m.t)}</span>
        <button class="g" type="button" data-gm-del="${m.id}">✕</button>
      </label>
    `).join('') || '<p class="m">No fitness milestones yet.</p>'}
  `;
}

export function bindGymEvents(rerender) {
  const t0 = today();
  const setGl = (k, v) => {
    const g = db.gl[t0] || (db.gl[t0] = { type: db.gs[wd(t0)], ex: [], cardio: 0, dur: 0, steps: 0, note: '', att: false });
    g[k] = v;
    save();
  };

  document.getElementById('gy-att').onchange = e => { setGl('att', e.target.checked); rerender(); };
  document.getElementById('gy-type').onchange = e => { setGl('type', e.target.value); };
  document.getElementById('gy-dur').onchange = e => { setGl('dur', +e.target.value || 0); };
  document.getElementById('gy-cardio').onchange = e => { setGl('cardio', +e.target.value || 0); rerender(); };
  document.getElementById('gy-steps').onchange = e => { setGl('steps', +e.target.value || 0); rerender(); };
  document.getElementById('gy-note').onchange = e => { setGl('note', e.target.value); };

  document.getElementById('gy-add-ex').onclick = () => {
    const x = document.getElementById('gy-ex').value.trim();
    if (!x) return;
    const prev = (db.gl[t0] || { ex: [] }).ex || [];
    setGl('ex', [...prev, {
      x,
      s: +document.getElementById('gy-sets').value || 0,
      r: +document.getElementById('gy-reps').value || 0,
      k: +document.getElementById('gy-kg').value || 0
    }]);
    rerender();
  };

  document.querySelectorAll('[data-gy-rm]').forEach(el => {
    el.onclick = () => {
      const list = [...(db.gl[t0]?.ex || [])];
      list.splice(+el.dataset.gyRm, 1);
      setGl('ex', list);
      rerender();
    };
  });

  document.querySelectorAll('[data-gs-day]').forEach(el => {
    el.onchange = () => { db.gs[el.dataset.gsDay] = el.value.trim() || 'Rest'; save(); rerender(); };
  });

  document.getElementById('bm-save').onclick = () => {
    const o = {
      w: +document.getElementById('bm-w').value || 0,
      c: +document.getElementById('bm-c').value || 0,
      t: +document.getElementById('bm-t').value || 0,
      a: +document.getElementById('bm-a').value || 0
    };
    if (o.w || o.c || o.t || o.a) { db.bm[t0] = o; save(); rerender(); }
  };

  document.getElementById('gm-add').onclick = () => {
    const t = document.getElementById('gm-title').value.trim();
    if (!t) return;
    db.gm = db.gm || [];
    db.gm.push({ id: uid(), t, x: false });
    save();
    rerender();
  };
  document.querySelectorAll('[data-gm-toggle]').forEach(el => {
    el.onchange = () => {
      const m = db.gm.find(x => x.id === el.dataset.gmToggle);
      if (m) { m.x = !m.x; save(); rerender(); }
    };
  });
  document.querySelectorAll('[data-gm-del]').forEach(el => {
    el.onclick = () => { db.gm = db.gm.filter(x => x.id !== el.dataset.gmDel); save(); rerender(); };
  });
}
