/* KP 2027 — Complete 2027 Calendar (Annual, Monthly, Weekly, Daily, Agenda) */

import {
  pad, uid, esc, today, addDays, wd, mondayOf,
  DN, MN, CATS, fmtTime, opt, occ, descrRec, recUI, readRec
} from '../utils.js';
import { S } from '../state.js';
import { db, save } from '../db.js';

const okQ = t => !S.q || (t || '').toLowerCase().includes(S.q.toLowerCase());

export const evAll = d => db.ev.filter(e => occ(e, d));
export const evFor = d =>
  db.ev
    .filter(e => occ(e, d) && (!S.f || e.c === S.f) && okQ(e.t))
    .sort((a, b) => (a.tm || '').localeCompare(b.tm || ''));

export const tkFor = d =>
  db.tk.filter(t => t.due === d && (!S.f || S.f === 'Assignment') && okQ(t.t));

function monthGrid(m) {
  const [y, mo] = m.split('-').map(Number);
  const n = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return [
    ...Array(wd(m + '-01') - 1).fill(null),
    ...Array.from({ length: n }, (_, i) => `${m}-${pad(i + 1)}`)
  ];
}

export function renderCalendar() {
  const [y, m] = S.sel.split('-').map(Number);
  const v = S.view || db.prefs.defaultCalView || 'month';
  const t0 = today();
  const tf = db.prefs.timeFmt || '12h';

  let body = '';

  if (v === 'year') {
    body = `<div class="yr">` + MN.map((name, idx) => {
      const mm = `${y}-${pad(idx + 1)}`;
      return `
        <div class="card">
          <button class="g" style="font-weight:600;color:var(--ink);padding:0 0 4px" data-cal-jump="${mm}-01">${name} ${y}</button>
          <div class="mini">
            ${monthGrid(mm).map(d => {
              if (!d) return '<span></span>';
              const evs = evFor(d);
              const tks = tkFor(d);
              const marks = [...new Set([...evs.map(e => CATS[e.c] || '•'), ...(tks.length ? ['◆'] : [])])].slice(0, 3).join('');
              return `<button data-cal-pick="${d}" class="${d === S.sel ? 'sel' : ''} ${d === t0 ? 'td' : ''}" title="${esc(evs.map(e => e.t).join(', '))}">${+d.slice(8)}<br>${marks}</button>`;
            }).join('')}
          </div>
        </div>
      `;
    }).join('') + `</div>`;
  } else if (v === 'month') {
    body = `
      <div class="g7">${DN.map(d => `<div class="cal-head">${d}</div>`).join('')}</div>
      <div class="g7">
        ${monthGrid(S.sel.slice(0, 7)).map(d => {
          if (!d) return '<div></div>';
          const tks = tkFor(d);
          const evs = evFor(d);
          return `
            <div class="cell ${d === S.sel ? 'sel' : ''} ${d === t0 ? 'td' : ''}" data-cal-pick="${d}" data-cal-drop="${d}">
              <div class="m num">${+d.slice(8)}</div>
              ${tks.slice(0, 1).map(t => `<div class="cell-ev">◆ ${esc(t.t)}</div>`).join('')}
              ${evs.slice(0, 3).map(e => `<div class="cell-ev" draggable="true" data-cal-drag="${e.id}">${CATS[e.c] || '•'} ${esc(e.t)}</div>`).join('')}
              ${evs.length + tks.length > 4 ? `<div class="m" style="font-size:.68rem">+${evs.length + tks.length - 4} more</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;
  } else if (v === 'week') {
    const start = mondayOf(S.sel);
    body = Array.from({ length: 7 }, (_, i) => addDays(start, i)).map(d => `
      <div class="it ${d === S.sel ? 'surface' : ''}" style="cursor:pointer;padding:10px 8px" data-cal-pick="${d}">
        <b>${DN[wd(d) - 1]} · ${d}</b> ${d === t0 ? '<span class="tag tag-fill">Today</span>' : ''}
        ${tkFor(d).map(t => `<div>◆ Due: ${esc(t.t)}</div>`).join('')}
        ${evFor(d).map(e => `<div>${CATS[e.c] || '•'} ${e.tm ? fmtTime(e.tm, tf) + ' · ' : ''}${esc(e.t)} <span class="m">${esc(e.c)}</span></div>`).join('') || (!tkFor(d).length ? '<div class="m">No events</div>' : '')}
      </div>
    `).join('');
  } else if (v === 'agenda') {
    const days = Array.from({ length: 30 }, (_, i) => addDays(S.sel, i));
    const items = days.filter(d => evFor(d).length || tkFor(d).length);
    body = items.length ? items.map(d => `
      <div class="it" data-cal-pick="${d}" style="cursor:pointer">
        <b>${DN[wd(d) - 1]}, ${d}</b> ${d === t0 ? '<span class="tag tag-fill">Today</span>' : ''}
        ${tkFor(d).map(t => `<div>◆ Assignment due: ${esc(t.t)}</div>`).join('')}
        ${evFor(d).map(e => `<div>${CATS[e.c] || '•'} ${e.tm ? fmtTime(e.tm, tf) + ' · ' : ''}${esc(e.t)} <span class="m">${esc(e.c)}</span></div>`).join('')}
      </div>
    `).join('') : '<p class="m">No events or deadlines in the next 30 days.</p>';
  }

  const es = evFor(S.sel);
  const tks = tkFor(S.sel);

  return `
    <div class="page-head">
      <div>
        <h1>Calendar</h1>
        <div class="m">2027 Monochromatic Schedule · Asia/Kolkata</div>
      </div>
      <div class="row">
        <button class="o" id="cal-today">Today</button>
        <button class="o" id="cal-2027">2027 Overview</button>
      </div>
    </div>

    <div class="row between">
      <div class="row">
        <button class="o" id="cal-prev" aria-label="Previous">←</button>
        <b class="num" style="min-width:130px;text-align:center">${v === 'year' ? y : v === 'month' ? `${MN[m - 1]} ${y}` : S.sel}</b>
        <button class="o" id="cal-next" aria-label="Next">→</button>
      </div>
      <div class="row">
        <select id="cal-filter" aria-label="Category filter">
          <option value="">All categories</option>
          ${opt(Object.keys(CATS), S.f)}
        </select>
        <input id="cal-search" placeholder="Search events…" value="${esc(S.q)}" style="width:150px">
        <select id="cal-view" aria-label="Calendar view">
          ${opt([['year', 'Annual'], ['month', 'Monthly'], ['week', 'Weekly'], ['day', 'Daily'], ['agenda', 'Daily Agenda']], v)}
        </select>
      </div>
    </div>

    ${body}

    <h2>Selected Day · ${DN[wd(S.sel) - 1]}, ${S.sel}</h2>
    ${tks.map(t => `<div class="it">◆ <b>Due:</b> ${esc(t.t)} <span class="m">${esc(t.sub || '')}</span></div>`).join('')}
    ${!es.length && !tks.length ? '<p class="m">Nothing scheduled for this date.</p>' : ''}

    ${es.map(e => S.edit === e.id ? `
      <div class="card-strong">
        <div class="row">
          <input id="et" class="grow" value="${esc(e.t)}" aria-label="Event title">
          <select id="ec" aria-label="Category">${opt(Object.keys(CATS), e.c)}</select>
          <input id="ed" type="date" value="${e.d}" aria-label="Date">
          <input id="etm" type="time" value="${e.tm || ''}" aria-label="Time">
        </div>
        ${recUI('e', e.r)}
        <div class="row">
          <input id="erem" type="number" min="0" placeholder="Reminder min before" value="${e.rem || ''}" style="width:160px">
          <button class="b" data-save-ev="${e.id}">Save changes</button>
          <button class="g" id="cal-cancel-edit">Cancel</button>
        </div>
      </div>
    ` : `
      <div class="row it">
        <span class="grow">
          ${CATS[e.c] || '•'} <b>${esc(e.t)}</b>
          <span class="m">${esc(e.c)}${e.tm ? ' · ' + fmtTime(e.tm, tf) : ' · All day'}${e.r ? ' · repeats ' + descrRec(e.r) : ''}${e.rem ? ' · reminder ' + e.rem + 'm before' : ''}</span>
          ${e.o ? `<div class="m">Original: ${esc(e.o)}</div>` : ''}
        </span>
        <button class="g" data-edit-ev="${e.id}">Edit</button>
        <button class="g" data-del-ev="${e.id}">Delete</button>
      </div>
    `).join('')}

    <h3>Add Event on ${S.sel}</h3>
    <div class="row">
      <input id="nt" class="grow" placeholder="Event title">
      <select id="nc" aria-label="Category">${opt(Object.keys(CATS), 'Personal')}</select>
      <input id="ntm" type="time" aria-label="Time">
      <input id="nrem" type="number" min="0" placeholder="Remind (min)" style="width:115px">
      <button class="b" id="cal-add-ev">Add event</button>
    </div>
    ${recUI('n')}
  `;
}

export function bindCalendarEvents(rerender) {
  const step = dir => {
    const v = S.view || 'month';
    const [y, m] = S.sel.split('-').map(Number);
    if (v === 'year') S.sel = `${y + dir}-${pad(m)}-01`;
    else if (v === 'month') S.sel = new Date(Date.UTC(y, m - 1 + dir, 1)).toISOString().slice(0, 10);
    else S.sel = addDays(S.sel, (v === 'week' ? 7 : 1) * dir);
    rerender();
  };

  document.getElementById('cal-prev').onclick = () => step(-1);
  document.getElementById('cal-next').onclick = () => step(1);
  document.getElementById('cal-today').onclick = () => { S.sel = today(); S.edit = null; rerender(); };
  document.getElementById('cal-2027').onclick = () => { S.sel = '2027-01-01'; S.view = 'year'; rerender(); };
  document.getElementById('cal-filter').onchange = e => { S.f = e.target.value; rerender(); };
  document.getElementById('cal-search').onchange = e => { S.q = e.target.value; rerender(); };
  document.getElementById('cal-view').onchange = e => { S.view = e.target.value; rerender(); };

  document.querySelectorAll('[data-cal-pick]').forEach(el => {
    el.onclick = () => { S.sel = el.dataset.calPick; S.edit = null; rerender(); };
  });
  document.querySelectorAll('[data-cal-jump]').forEach(el => {
    el.onclick = () => { S.sel = el.dataset.calJump; S.view = 'month'; rerender(); };
  });

  // Drag-and-drop rescheduling
  document.querySelectorAll('[data-cal-drag]').forEach(el => {
    el.ondragstart = ev => {
      ev.stopPropagation();
      ev.dataTransfer.setData('text/plain', el.dataset.calDrag);
    };
  });
  document.querySelectorAll('[data-cal-drop]').forEach(el => {
    el.ondragover = ev => ev.preventDefault();
    el.ondrop = ev => {
      ev.preventDefault();
      const id = ev.dataTransfer.getData('text/plain');
      const target = db.ev.find(x => x.id === id);
      if (target) {
        target.d = el.dataset.calDrop;
        S.sel = el.dataset.calDrop;
        save();
        rerender();
      }
    };
  });

  document.getElementById('cal-add-ev').onclick = () => {
    const t = document.getElementById('nt').value.trim();
    if (!t) return;
    db.ev.push({
      id: uid(),
      t,
      c: document.getElementById('nc').value,
      d: S.sel,
      tm: document.getElementById('ntm').value,
      rem: +document.getElementById('nrem').value || 0,
      r: readRec('n')
    });
    save();
    rerender();
  };

  document.querySelectorAll('[data-edit-ev]').forEach(el => {
    el.onclick = () => { S.edit = el.dataset.editEv; rerender(); };
  });
  const cancelBtn = document.getElementById('cal-cancel-edit');
  if (cancelBtn) cancelBtn.onclick = () => { S.edit = null; rerender(); };

  document.querySelectorAll('[data-save-ev]').forEach(el => {
    el.onclick = () => {
      const e = db.ev.find(x => x.id === el.dataset.saveEv);
      const t = document.getElementById('et').value.trim();
      const d = document.getElementById('ed').value;
      if (!e || !t || !d) return;
      Object.assign(e, {
        t,
        c: document.getElementById('ec').value,
        d,
        tm: document.getElementById('etm').value,
        rem: +document.getElementById('erem').value || 0,
        r: readRec('e')
      });
      S.edit = null;
      S.sel = d;
      save();
      rerender();
    };
  });

  document.querySelectorAll('[data-del-ev]').forEach(el => {
    el.onclick = () => {
      if (confirm('Delete this event?')) {
        db.ev = db.ev.filter(x => x.id !== el.dataset.delEv);
        save();
        rerender();
      }
    };
  });
}
