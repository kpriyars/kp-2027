/* KP 2027 — College Timetable & Tomorrow's Preparation */

import { uid, esc, today, addDays, wd, DN, fmtTime, opt } from '../utils.js';
import { S } from '../state.js';
import { db, save } from '../db.js';
import { evAll } from './calendar.js';

export function classesForDate(d) {
  if (evAll(d).some(e => e.c === 'Holiday')) return null;
  const base = db.tt.filter(s => +s.day === wd(d)).map(s => ({ ...s, source: 'weekly' }));
  const overrides = (db.ttOverrides || []).filter(o => o.d === d);
  const cancelledIds = new Set(overrides.filter(o => o.cancelled && o.refId).map(o => o.refId));
  const merged = base.filter(s => !cancelledIds.has(s.id));
  for (const o of overrides) {
    if (!o.cancelled) merged.push({ ...o, source: 'override' });
  }
  return merged.sort((a, b) => a.s.localeCompare(b.s));
}

export function renderClassList(d, emptyText = 'No classes scheduled.') {
  const list = classesForDate(d);
  const tf = db.prefs.timeFmt || '12h';
  if (list === null) return '<p class="m">Holiday on calendar — no classes.</p>';
  if (!list.length) return `<p class="m">${esc(emptyText)}</p>`;
  return list.map(s => `
    <div class="it">
      <div class="row between">
        <span><b>${fmtTime(s.s, tf)}–${fmtTime(s.e, tf)}</b> · ${esc(s.sub)} ${s.source === 'override' ? '<span class="tag tag-dashed">One-time / Modified</span>' : ''}</span>
        <span class="m">${esc(s.fac || '')}${s.room ? ' · Room ' + esc(s.room) : ''}</span>
      </div>
      ${s.inst ? `<div class="m">Instructions: ${esc(s.inst)}</div>` : ''}
      ${s.tasks ? `<div class="m">Class tasks: ${esc(s.tasks)}</div>` : ''}
    </div>
  `).join('');
}

export function renderPrepList(d) {
  const list = db.tp.filter(p => p.d === d);
  if (!list.length) return '<p class="m">No preparation items added yet.</p>';
  return list.map(p => `
    <label class="row it">
      <input type="checkbox" data-tp-toggle="${p.id}" ${p.x ? 'checked' : ''}>
      <span class="grow ${p.x ? 'done' : ''}">
        ${p.sub ? `<b>${esc(p.sub)}</b>` : '<b>General</b>'}
        ${p.type ? `<span class="tag tag-muted">${esc(p.type)}</span>` : ''}
        ${esc(p.t)}
      </span>
      <button class="g" type="button" data-tp-del="${p.id}" aria-label="Remove">✕</button>
    </label>
  `).join('');
}

export const subjectList = () => [...new Set(db.tt.map(s => s.sub).filter(Boolean))];

export function renderTimetable() {
  const t0 = today();
  const t1 = addDays(t0, 1);
  const tf = db.prefs.timeFmt || '12h';

  return `
    <div class="page-head">
      <div>
        <h1>College Timetable</h1>
        <div class="m">Weekly recurring schedule, one-time modifications & Tomorrow's Preparation.</div>
      </div>
    </div>

    <h2>Tomorrow’s Preparation · ${DN[wd(t1) - 1]}, ${t1}</h2>
    <div class="grid-2">
      <div class="card">
        <h3>Tomorrow’s Classes</h3>
        ${renderClassList(t1, 'No classes tomorrow.')}
      </div>
      <div class="card">
        <h3>Preparation Checklist</h3>
        ${renderPrepList(t1)}
        <div class="row" style="margin-top:10px">
          <select id="tp-sub" aria-label="Subject">
            <option value="">General</option>
            ${opt(subjectList())}
          </select>
          <select id="tp-type" aria-label="Preparation type">
            ${opt(['Materials to bring', 'Topics to revise', 'Pending work', 'General'])}
          </select>
          <input id="tp-text" class="grow" placeholder="What to prepare for tomorrow…">
          <button class="b" id="tp-add">Add</button>
        </div>
      </div>
    </div>

    <h2>Add Recurring Weekly Class</h2>
    <div class="row">
      <select id="tt-day" aria-label="Day">${opt(DN.map((d, i) => [i + 1, d]), 1)}</select>
      <input id="tt-s" type="time" aria-label="Start time">
      <input id="tt-e" type="time" aria-label="End time">
      <input id="tt-sub" class="grow" placeholder="Subject name">
      <input id="tt-fac" placeholder="Faculty" style="width:130px">
      <input id="tt-room" placeholder="Room" style="width:95px">
    </div>
    <div class="row">
      <input id="tt-inst" class="grow" placeholder="Class instructions (optional)">
      <input id="tt-tasks" class="grow" placeholder="Tasks assigned during class (optional)">
      <button class="b" id="tt-add">Add class</button>
    </div>

    <h2>Weekly Timetable</h2>
    ${DN.map((d, i) => {
      const slots = db.tt.filter(s => +s.day === i + 1).sort((a, b) => a.s.localeCompare(b.s));
      return `
        <h3>${d}</h3>
        ${slots.length ? slots.map(s => `
          <div class="row it">
            <span class="grow">
              <b>${fmtTime(s.s, tf)}–${fmtTime(s.e, tf)}</b> · ${esc(s.sub)}
              <span class="m">${esc(s.fac || '')}${s.room ? ' · Room ' + esc(s.room) : ''}</span>
              ${s.inst ? `<div class="m">Instructions: ${esc(s.inst)}</div>` : ''}
              ${s.tasks ? `<div class="m">Tasks: ${esc(s.tasks)}</div>` : ''}
            </span>
            <button class="g" data-tt-del="${s.id}">Delete</button>
          </div>
        `).join('') : '<p class="m">No classes.</p>'}
      `;
    }).join('')}

    <h2>One-Time Class or Timetable Modification</h2>
    <div class="row">
      <input id="ov-d" type="date" value="${t0}" aria-label="Date">
      <input id="ov-s" type="time" aria-label="Start">
      <input id="ov-e" type="time" aria-label="End">
      <input id="ov-sub" class="grow" placeholder="Subject">
      <input id="ov-fac" placeholder="Faculty" style="width:120px">
      <input id="ov-room" placeholder="Room" style="width:90px">
      <button class="o" id="ov-add">Add one-time class</button>
    </div>
    ${(db.ttOverrides || []).length ? db.ttOverrides.map(o => `
      <div class="row it">
        <span class="grow">${o.d} · <b>${fmtTime(o.s, tf)}–${fmtTime(o.e, tf)}</b> ${esc(o.sub)} <span class="m">${esc(o.room || '')}</span></span>
        <button class="g" data-ov-del="${o.id}">✕</button>
      </div>
    `).join('') : '<p class="m">No one-time modifications.</p>'}

    <h2>Import Timetable (CSV / Text)</h2>
    <p class="m">Format: <code>Day,Start,End,Subject,Faculty,Room</code> (e.g. <code>Mon,09:00,09:50,Machine Learning,Dr. Rao,SJT-304</code>). Preview before saving.</p>
    <textarea id="tt-csv" placeholder="Mon,09:00,09:50,Operating Systems,Dr. A,AB1-204"></textarea>
    <div class="row"><button class="o" id="tt-prev">Preview import</button></div>
    ${S.impT.length ? `
      <div class="card">
        ${S.impT.map((r, i) => `
          <div class="row">
            <select data-impt-k="day" data-impt-i="${i}">${opt(DN.map((d, k) => [k + 1, d]), r.day)}</select>
            <input type="time" value="${r.s}" data-impt-k="s" data-impt-i="${i}">
            <input type="time" value="${r.e}" data-impt-k="e" data-impt-i="${i}">
            <input class="grow" value="${esc(r.sub)}" data-impt-k="sub" data-impt-i="${i}">
            <input value="${esc(r.fac)}" data-impt-k="fac" data-impt-i="${i}" style="width:110px">
            <input value="${esc(r.room)}" data-impt-k="room" data-impt-i="${i}" style="width:85px">
            <button class="g" data-impt-rm="${i}">✕</button>
          </div>
        `).join('')}
        <button class="b" id="tt-confirm">Confirm and import ${S.impT.length} classes</button>
      </div>
    ` : ''}
  `;
}

export function bindTimetableEvents(rerender) {
  const t1 = addDays(today(), 1);

  document.getElementById('tp-add').onclick = () => {
    const t = document.getElementById('tp-text').value.trim();
    if (!t) return;
    db.tp.push({
      id: uid(),
      d: t1,
      sub: document.getElementById('tp-sub').value,
      type: document.getElementById('tp-type').value,
      t,
      x: false
    });
    save();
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

  document.getElementById('tt-add').onclick = () => {
    const s = document.getElementById('tt-s').value;
    const e = document.getElementById('tt-e').value;
    const sub = document.getElementById('tt-sub').value.trim();
    if (!s || !e || !sub) return;
    db.tt.push({
      id: uid(),
      day: +document.getElementById('tt-day').value,
      s,
      e,
      sub,
      fac: document.getElementById('tt-fac').value.trim(),
      room: document.getElementById('tt-room').value.trim(),
      inst: document.getElementById('tt-inst').value.trim(),
      tasks: document.getElementById('tt-tasks').value.trim()
    });
    save();
    rerender();
  };

  document.querySelectorAll('[data-tt-del]').forEach(el => {
    el.onclick = () => {
      db.tt = db.tt.filter(x => x.id !== el.dataset.ttDel);
      save();
      rerender();
    };
  });

  document.getElementById('ov-add').onclick = () => {
    const d = document.getElementById('ov-d').value;
    const s = document.getElementById('ov-s').value;
    const e = document.getElementById('ov-e').value;
    const sub = document.getElementById('ov-sub').value.trim();
    if (!d || !s || !e || !sub) return;
    db.ttOverrides.push({
      id: uid(),
      d,
      s,
      e,
      sub,
      fac: document.getElementById('ov-fac').value.trim(),
      room: document.getElementById('ov-room').value.trim(),
      cancelled: false
    });
    save();
    rerender();
  };

  document.querySelectorAll('[data-ov-del]').forEach(el => {
    el.onclick = () => {
      db.ttOverrides = db.ttOverrides.filter(x => x.id !== el.dataset.ovDel);
      save();
      rerender();
    };
  });

  document.getElementById('tt-prev').onclick = () => {
    S.impT = document.getElementById('tt-csv').value
      .split(/\r?\n/)
      .map(l => l.split(',').map(x => x.trim()))
      .filter(r => DN.map(d => d.toLowerCase()).includes((r[0] || '').slice(0, 3).toLowerCase()) && /^\d{1,2}:\d{2}$/.test(r[1] || '') && r[3])
      .map(r => ({
        day: DN.findIndex(d => d.toLowerCase() === r[0].slice(0, 3).toLowerCase()) + 1,
        s: r[1].padStart(5, '0'),
        e: (r[2] || '').padStart(5, '0'),
        sub: r[3],
        fac: r[4] || '',
        room: r[5] || ''
      }));
    rerender();
  };

  document.querySelectorAll('[data-impt-k]').forEach(el => {
    el.onchange = () => {
      S.impT[+el.dataset.imptI][el.dataset.imptK] = el.value;
    };
  });
  document.querySelectorAll('[data-impt-rm]').forEach(el => {
    el.onclick = () => { S.impT.splice(+el.dataset.imptRm, 1); rerender(); };
  });

  const confirmBtn = document.getElementById('tt-confirm');
  if (confirmBtn) {
    confirmBtn.onclick = () => {
      let n = 0;
      S.impT.forEach(r => {
        if (!db.tt.some(s => +s.day === +r.day && s.s === r.s && s.sub.toLowerCase() === r.sub.toLowerCase())) {
          db.tt.push({ id: uid(), ...r, day: +r.day, inst: '', tasks: '' });
          n++;
        }
      });
      S.impT = [];
      save();
      alert(`Imported ${n} classes (duplicates skipped).`);
      rerender();
    };
  }
}
