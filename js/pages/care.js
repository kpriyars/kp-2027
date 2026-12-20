/* KP 2027 — Independent Face Skincare, Body Skincare & Bath/Hygiene Trackers */

import { uid, esc, today, addDays, diffDays, opt, bar } from '../utils.js';
import { S, CARE_GROUPS } from '../state.js';
import { db, save } from '../db.js';

export const rtDue = (r, d) => ((diffDays('2027-01-01', d) % r.e) + r.e) % r.e === 0;

export function careConsistency(g, days = 7) {
  let due = 0;
  let done = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(today(), -i);
    db.rt.filter(r => r.g === g && rtDue(r, d)).forEach(r => {
      due++;
      if (db.rl[r.id + '|' + d]) done++;
    });
  }
  return due ? Math.round((done / due) * 100) : 0;
}

export function renderCareList(g, d) {
  const list = db.rt.filter(r => r.g === g && rtDue(r, d));
  if (!list.length) return '<p class="m">Nothing scheduled today.</p>';
  return ['AM', 'PM', 'Any'].map(slot => {
    const sub = list.filter(r => r.s === slot);
    if (!sub.length) return '';
    const slotLabel = slot === 'AM' ? 'Morning' : slot === 'PM' ? 'Evening' : 'Any Time';
    return `<div class="m" style="margin-top:8px;font-weight:600">${slotLabel}</div>` + sub.map(r => {
      const checked = Boolean(db.rl[r.id + '|' + d]);
      return `
        <label class="row it">
          <input type="checkbox" ${checked ? 'checked' : ''} data-care-chk="${r.id}" data-care-date="${d}">
          <span class="grow ${checked ? 'done' : ''}">
            ${esc(r.n)} ${r.cat ? `<span class="tag tag-muted">${esc(r.cat)}</span>` : ''}
          </span>
          ${r.e > 1 ? `<span class="m">every ${r.e} days</span>` : ''}
        </label>
      `;
    }).join('');
  }).join('');
}

export function renderCare() {
  const t0 = today();
  const g = S.careTab || 'face';
  const groupName = CARE_GROUPS.find(x => x[0] === g)?.[1] || 'Care';
  const pct7 = careConsistency(g, 7);
  const pct30 = careConsistency(g, 30);
  const items = db.rt.filter(r => r.g === g);

  const catOptions = g === 'face'
    ? ['Cleanser', 'Toner', 'Serum', 'Moisturizer', 'Sunscreen', 'Night Treatment', 'Other']
    : g === 'body'
    ? ['Lotion', 'Treatment', 'Exfoliation', 'Targeted', 'Other']
    : ['Bath', 'Hair Wash', 'Haircare', 'Oral', 'Other'];

  return `
    <div class="page-head">
      <div>
        <h1>Personal Care</h1>
        <div class="m">Independent trackers for Face Skincare, Body Skincare & Bath/Hygiene.</div>
      </div>
    </div>

    <div class="tabs">
      ${CARE_GROUPS.map(([k, label]) => `<button class="${k === g ? 'b' : 'o'}" data-care-tab="${k}">${label}</button>`).join('')}
    </div>

    <div class="grid-2">
      <div class="card"><div class="big">${pct7}%</div><div class="m">${groupName} · 7-day consistency</div>${bar(pct7)}</div>
      <div class="card"><div class="big">${pct30}%</div><div class="m">${groupName} · 30-day consistency</div>${bar(pct30)}</div>
    </div>

    <h2>Today’s Routine · ${t0}</h2>
    ${renderCareList(g, t0)}

    ${g === 'face' ? `
      <h2>Skin Condition & Product Reaction Notes</h2>
      <textarea id="care-skin-note" placeholder="Optional: hydration, breakouts, sensitivity, product reaction…">${esc(db.sk[t0] || '')}</textarea>
    ` : ''}

    <h2>Manage ${groupName} Products & Schedule</h2>
    ${items.map(r => `
      <div class="row it">
        <span class="grow">
          <b>${esc(r.n)}</b>
          ${r.cat ? `<span class="tag tag-muted">${esc(r.cat)}</span>` : ''}
          <span class="m">· ${r.s === 'AM' ? 'Morning' : r.s === 'PM' ? 'Evening' : 'Any'} · every ${r.e} day(s)</span>
        </span>
        <button class="g" data-rt-mv="${r.id}" data-dir="-1" aria-label="Move up">↑</button>
        <button class="g" data-rt-mv="${r.id}" data-dir="1" aria-label="Move down">↓</button>
        <button class="g" data-rt-del="${r.id}" aria-label="Delete">✕</button>
      </div>
    `).join('')}

    <div class="row" style="margin-top:10px">
      <input id="rt-name" class="grow" placeholder="Product or activity name">
      <select id="rt-cat" aria-label="Category">${opt(catOptions)}</select>
      <select id="rt-slot" aria-label="Time of day">${opt([['AM', 'Morning'], ['PM', 'Evening'], ['Any', 'Any Time']], 'Any')}</select>
      every <input id="rt-freq" type="number" min="1" value="1" style="width:65px"> day(s)
      <button class="b" id="rt-add">Add</button>
    </div>
  `;
}

export function bindCareEvents(rerender) {
  const g = S.careTab || 'face';
  const t0 = today();

  document.querySelectorAll('[data-care-tab]').forEach(el => {
    el.onclick = () => { S.careTab = el.dataset.careTab; rerender(); };
  });

  document.querySelectorAll('[data-care-chk]').forEach(el => {
    el.onchange = () => {
      const key = el.dataset.careChk + '|' + el.dataset.careDate;
      if (db.rl[key]) delete db.rl[key];
      else db.rl[key] = 1;
      save();
      rerender();
    };
  });

  const skinNote = document.getElementById('care-skin-note');
  if (skinNote) {
    skinNote.onchange = e => { db.sk[t0] = e.target.value; save(); };
  }

  document.getElementById('rt-add').onclick = () => {
    const n = document.getElementById('rt-name').value.trim();
    if (!n) return;
    db.rt.push({
      id: uid(),
      g,
      n,
      cat: document.getElementById('rt-cat').value,
      s: document.getElementById('rt-slot').value,
      e: Math.max(1, +document.getElementById('rt-freq').value || 1)
    });
    save();
    rerender();
  };

  document.querySelectorAll('[data-rt-mv]').forEach(el => {
    el.onclick = () => {
      const id = el.dataset.rtMv;
      const dir = +el.dataset.dir;
      const i = db.rt.findIndex(r => r.id === id);
      if (i < 0) return;
      let j = i + dir;
      while (db.rt[j] && db.rt[j].g !== g) j += dir;
      if (!db.rt[j]) return;
      [db.rt[i], db.rt[j]] = [db.rt[j], db.rt[i]];
      save();
      rerender();
    };
  });

  document.querySelectorAll('[data-rt-del]').forEach(el => {
    el.onclick = () => {
      if (confirm('Remove this routine item?')) {
        db.rt = db.rt.filter(r => r.id !== el.dataset.rtDel);
        save();
        rerender();
      }
    };
  });
}
