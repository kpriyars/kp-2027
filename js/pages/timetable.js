/* KP 2027 — College Timetable, Multi-Image OCR Import & Tomorrow's Preparation */

import { uid, esc, today, addDays, wd, diffDays, DN, fmtTime, opt } from '../utils.js';
import { S } from '../state.js';
import { db, save } from '../db.js';
import { evAll } from './calendar.js';
import { processMultipleFiles, parseTimetableText } from '../importer.js';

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

export function classTasksFor(d, subject) {
  return (db.classTasks || []).filter(
    t => t.d === d && (!subject || (t.sub || '').toLowerCase() === subject.toLowerCase())
  );
}

export function autoGenerateTomorrowPrep() {
  const t0 = today();
  const t1 = addDays(t0, 1);
  const tmrwClasses = classesForDate(t1) || [];
  let added = 0;

  // 1. Add prep for tomorrow's classes that have instructions or pending assignments
  tmrwClasses.forEach(cls => {
    const dueForSub = db.tk.filter(
      t => t.st !== 'submitted' && t.st !== 'graded' && t.due &&
      (t.sub || '').toLowerCase() === cls.sub.toLowerCase() && diffDays(t1, t.due) <= 3
    );
    dueForSub.forEach(task => {
      const title = `Finish/Review: ${task.t} (due ${task.due})`;
      if (!db.tp.some(p => p.d === t1 && p.t === title)) {
        db.tp.push({ id: uid(), d: t1, sub: cls.sub, type: 'Pending work', t: title, x: false });
        added++;
      }
    });
    if (cls.inst) {
      const title = `Class instruction: ${cls.inst}`;
      if (!db.tp.some(p => p.d === t1 && p.t === title)) {
        db.tp.push({ id: uid(), d: t1, sub: cls.sub, type: 'Materials to bring', t: title, x: false });
        added++;
      }
    }
  });

  // 2. Carry over unfinished daily class tasks from today
  (db.classTasks || []).filter(ct => ct.d === t0 && !ct.x).forEach(ct => {
    const title = `Carryover from today: ${ct.t}`;
    if (!db.tp.some(p => p.d === t1 && p.t === title)) {
      db.tp.push({ id: uid(), d: t1, sub: ct.sub || '', type: 'Pending work', t: title, x: false });
      added++;
    }
  });

  if (added > 0) save();
  return added;
}

export function renderClassList(d, emptyText = 'No classes scheduled.') {
  const list = classesForDate(d);
  const tf = db.prefs.timeFmt || '12h';
  if (list === null) return '<p class="m">Holiday on calendar — no classes.</p>';
  if (!list.length) return `<p class="m">${esc(emptyText)}</p>`;
  return list.map(s => {
    const cts = classTasksFor(d, s.sub);
    return `
      <div class="it">
        <div class="row between">
          <span><b>${fmtTime(s.s, tf)}–${fmtTime(s.e, tf)}</b> · ${esc(s.sub)} ${s.source === 'override' ? '<span class="tag tag-dashed">One-time</span>' : ''}</span>
          <span class="m">${esc(s.fac || '')}${s.room ? ' · Room ' + esc(s.room) : ''}</span>
        </div>
        ${s.inst ? `<div class="m">Instructions: ${esc(s.inst)}</div>` : ''}
        ${s.tasks ? `<div class="m">Recurring task: ${esc(s.tasks)}</div>` : ''}
        ${cts.map(ct => `
          <label class="row" style="margin:3px 0 0 8px">
            <input type="checkbox" ${ct.x ? 'checked' : ''} data-ct-toggle="${ct.id}">
            <span class="${ct.x ? 'done' : ''}">${esc(ct.t)}</span>
          </label>
        `).join('')}
      </div>
    `;
  }).join('');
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
        <div class="m">Multi-image OCR import, weekly classes, daily class tasks & Tomorrow's Preparation.</div>
      </div>
    </div>

    <h2>Import Timetable (Multiple Images, PDF, CSV or Text)</h2>
    <p class="m">Select one or more timetable screenshots (Theory + Lab), PDFs, or CSVs. Or paste lines like <code>Mon,09:00,09:50,Machine Learning,Dr. Rao,SJT-304</code>.</p>
    <div class="row">
      <input id="tt-files" type="file" multiple accept="image/*,.pdf,.csv,.txt">
    </div>
    <div id="tt-imp-status" class="m"></div>
    <textarea id="tt-csv" placeholder="Mon,09:00,09:50,Operating Systems,Dr. A,AB1-204&#10;Tue 10:00-10:50 Machine Learning SJT-304"></textarea>
    <div class="row"><button class="o" id="tt-prev">Parse & Preview</button></div>
    ${S.impT.length ? `
      <div class="card-strong">
        <h3>Review Extracted Classes (${S.impT.length})</h3>
        ${S.impT.map((r, i) => `
          <div class="row it">
            <select data-impt-k="day" data-impt-i="${i}">${opt(DN.map((d, k) => [k + 1, d]), r.day)}</select>
            <input type="time" value="${r.s}" data-impt-k="s" data-impt-i="${i}">
            <input type="time" value="${r.e}" data-impt-k="e" data-impt-i="${i}">
            <input class="grow" value="${esc(r.sub)}" data-impt-k="sub" data-impt-i="${i}" placeholder="Subject">
            <input value="${esc(r.fac)}" data-impt-k="fac" data-impt-i="${i}" placeholder="Faculty" style="width:110px">
            <input value="${esc(r.room)}" data-impt-k="room" data-impt-i="${i}" placeholder="Room" style="width:85px">
            <button class="g" data-impt-rm="${i}">✕</button>
          </div>
        `).join('')}
        <div class="row" style="margin-top:8px">
          <button class="b" id="tt-confirm">Confirm & Import ${S.impT.length} Classes</button>
          <button class="g" id="tt-clear-imp">Clear</button>
        </div>
      </div>
    ` : ''}

    <h2>Tomorrow’s Preparation · ${DN[wd(t1) - 1]}, ${t1}</h2>
    <div class="grid-2">
      <div class="card">
        <h3>Tomorrow’s Classes</h3>
        ${renderClassList(t1, 'No classes tomorrow.')}
      </div>
      <div class="card">
        <div class="row between">
          <h3>Preparation Checklist</h3>
          <button class="o" id="tp-autogen">Auto-pull from classes & due dates</button>
        </div>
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
  `;
}

export function bindTimetableEvents(rerender) {
  const t1 = addDays(today(), 1);

  document.getElementById('tt-files').onchange = async e => {
    const files = e.target.files;
    if (!files?.length) return;
    const status = document.getElementById('tt-imp-status');
    try {
      const res = await processMultipleFiles(files, 'timetable', msg => { status.textContent = msg; });
      if (res.text) document.getElementById('tt-csv').value = res.text;
      S.impT = res.items || [];
      if (!S.impT.length) {
        status.textContent = 'Extracted text shown above. Edit lines to match "Day HH:MM-HH:MM Subject" and click Parse & Preview.';
      } else {
        rerender();
      }
    } catch (err) {
      status.textContent = err.message || 'Could not process files.';
    }
  };

  document.getElementById('tt-prev').onclick = () => {
    S.impT = parseTimetableText(document.getElementById('tt-csv').value);
    rerender();
  };

  document.querySelectorAll('[data-impt-k]').forEach(el => {
    el.onchange = () => { S.impT[+el.dataset.imptI][el.dataset.imptK] = el.value; };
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
  const clearImp = document.getElementById('tt-clear-imp');
  if (clearImp) clearImp.onclick = () => { S.impT = []; rerender(); };

  document.getElementById('tp-autogen').onclick = () => {
    const added = autoGenerateTomorrowPrep();
    if (!added) alert('No new prep items found from tomorrow’s classes or due dates.');
    rerender();
  };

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
    el.onclick = () => { db.tp = db.tp.filter(x => x.id !== el.dataset.tpDel); save(); rerender(); };
  });
  document.querySelectorAll('[data-ct-toggle]').forEach(el => {
    el.onchange = () => {
      const ct = (db.classTasks || []).find(x => x.id === el.dataset.ctToggle);
      if (ct) { ct.x = !ct.x; save(); rerender(); }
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
      s, e, sub,
      fac: document.getElementById('tt-fac').value.trim(),
      room: document.getElementById('tt-room').value.trim(),
      inst: document.getElementById('tt-inst').value.trim(),
      tasks: document.getElementById('tt-tasks').value.trim()
    });
    save();
    rerender();
  };

  document.querySelectorAll('[data-tt-del]').forEach(el => {
    el.onclick = () => { db.tt = db.tt.filter(x => x.id !== el.dataset.ttDel); save(); rerender(); };
  });

  document.getElementById('ov-add').onclick = () => {
    const d = document.getElementById('ov-d').value;
    const s = document.getElementById('ov-s').value;
    const e = document.getElementById('ov-e').value;
    const sub = document.getElementById('ov-sub').value.trim();
    if (!d || !s || !e || !sub) return;
    db.ttOverrides.push({
      id: uid(), d, s, e, sub,
      fac: document.getElementById('ov-fac').value.trim(),
      room: document.getElementById('ov-room').value.trim(),
      cancelled: false
    });
    save();
    rerender();
  };

  document.querySelectorAll('[data-ov-del]').forEach(el => {
    el.onclick = () => { db.ttOverrides = db.ttOverrides.filter(x => x.id !== el.dataset.ovDel); save(); rerender(); };
  });
}
