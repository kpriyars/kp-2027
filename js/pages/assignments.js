/* KP 2027 — Assignment & Deadline Manager */

import { uid, esc, today, diffDays, opt, bar } from '../utils.js';
import { db, save } from '../db.js';
import { subjectList } from './timetable.js';

export function rankTask(t) {
  if (t.st === 'submitted' || t.st === 'graded') return [8, 'Submitted / Graded'];
  if (!t.due) return [7, 'No Due Date'];
  const n = diffDays(today(), t.due);
  if (n < 0) return [0, 'Overdue'];
  if (n === 0) return [1, 'Due Today'];
  if (n === 1) return [2, 'Due Tomorrow'];
  if (n <= 3) return [3, 'Due Within 3 Days'];
  if (n <= 7) return [4, 'Due Within 7 Days'];
  return [5, 'Upcoming'];
}

const PRIO_LABEL = { 1: 'Critical', 2: 'High', 3: 'Medium', 4: 'Low' };

export function renderAssignments() {
  let lastGroup = '';
  const sorted = [...db.tk].sort((a, b) =>
    rankTask(a)[0] - rankTask(b)[0] ||
    (a.due || '9999-99-99').localeCompare(b.due || '9999-99-99') ||
    (a.pr || 3) - (b.pr || 3)
  );

  return `
    <div class="page-head">
      <div>
        <h1>Assignments & Deadlines</h1>
        <div class="m">Connected to Calendar · Deadlines never auto-complete when overdue.</div>
      </div>
    </div>

    <h2>New Assignment</h2>
    <div class="row">
      <input id="tk-title" class="grow" placeholder="Assignment name">
      <input id="tk-sub" list="tk-subs" placeholder="Subject" style="width:150px">
      <datalist id="tk-subs">${subjectList().map(s => `<option>${esc(s)}</option>`).join('')}</datalist>
      <input id="tk-as" type="date" value="${today()}" aria-label="Assigned date" title="Assigned date">
      <input id="tk-due" type="date" aria-label="Due date" title="Due date">
      <select id="tk-pr" aria-label="Priority">${opt([[1, 'Critical'], [2, 'High'], [3, 'Medium'], [4, 'Low']], 2)}</select>
      <input id="tk-est" type="number" min="0" placeholder="Est. min" style="width:85px">
    </div>
    <div class="row">
      <input id="tk-desc" class="grow" placeholder="Description">
      <input id="tk-att" placeholder="Attachment URL or filename (optional)" style="width:240px">
      <button class="b" id="tk-add">Add assignment</button>
    </div>

    ${!sorted.length ? '<p class="m">No assignments added yet.</p>' : ''}
    ${sorted.map(t => {
      const [rIdx, rLabel] = rankTask(t);
      const heading = rLabel !== lastGroup ? `<h2>${rLabel}</h2>` : '';
      lastGroup = rLabel;
      const done = t.st === 'submitted' || t.st === 'graded';
      return heading + `
        <div class="card ${rIdx === 0 ? 'card-strong' : ''}">
          <div class="row between">
            <div>
              ${rIdx === 0 ? '<span class="tag tag-fill">Overdue</span> ' : rIdx <= 2 ? `<span class="tag">${rLabel}</span> ` : ''}
              <b class="${done ? 'done' : ''}">${esc(t.t)}</b>
              <span class="m">${esc(t.sub || 'General')} · ${PRIO_LABEL[t.pr || 3]}${t.est ? ` · ~${t.est} min` : ''}${t.as ? ` · Assigned ${t.as}` : ''}</span>
            </div>
            <div class="row">
              <input type="date" value="${t.due || ''}" aria-label="Due date" data-tk-id="${t.id}" data-tk-field="due">
              <select aria-label="Status" data-tk-id="${t.id}" data-tk-field="st">
                ${opt([['pending', 'Pending'], ['in_progress', 'In Progress'], ['submitted', 'Submitted'], ['graded', 'Graded'], ['rescheduled', 'Rescheduled']], t.st)}
              </select>
              <button class="g" data-tk-del="${t.id}">Delete</button>
            </div>
          </div>

          ${t.desc ? `<div class="m" style="margin-top:4px">${esc(t.desc)}</div>` : ''}

          <div class="row" style="margin-top:8px">
            <span class="m num" style="min-width:90px">Progress ${t.pg || 0}%</span>
            <input type="range" min="0" max="100" step="5" value="${t.pg || 0}" class="grow" data-tk-id="${t.id}" data-tk-field="pg">
          </div>
          ${bar(t.pg || 0)}

          ${(t.subs || []).map((s, i) => `
            <label class="row" style="margin:3px 0">
              <input type="checkbox" ${s.x ? 'checked' : ''} data-sub-toggle="${t.id}" data-sub-idx="${i}">
              <span class="${s.x ? 'done' : ''}">${esc(s.t)}</span>
            </label>
          `).join('')}

          ${(t.attachments || []).length ? `<div class="m" style="margin-top:4px">Attachments: ${t.attachments.map(a => `<code>${esc(a)}</code>`).join(' ')}</div>` : ''}

          <div class="row" style="margin-top:8px">
            <input placeholder="Add subtask (Enter)" class="grow" data-sub-add="${t.id}">
            <input placeholder="Notes" value="${esc(t.notes || '')}" class="grow" data-tk-id="${t.id}" data-tk-field="notes">
          </div>
        </div>
      `;
    }).join('')}
  `;
}

export function bindAssignmentsEvents(rerender) {
  document.getElementById('tk-add').onclick = () => {
    const t = document.getElementById('tk-title').value.trim();
    if (!t) return;
    const att = document.getElementById('tk-att').value.trim();
    db.tk.push({
      id: uid(),
      t,
      sub: document.getElementById('tk-sub').value.trim(),
      desc: document.getElementById('tk-desc').value.trim(),
      as: document.getElementById('tk-as').value || today(),
      due: document.getElementById('tk-due').value,
      pr: +document.getElementById('tk-pr').value || 2,
      est: +document.getElementById('tk-est').value || 0,
      pg: 0,
      st: 'pending',
      subs: [],
      attachments: att ? [att] : [],
      notes: ''
    });
    save();
    rerender();
  };

  document.querySelectorAll('[data-tk-field]').forEach(el => {
    el.onchange = () => {
      const item = db.tk.find(x => x.id === el.dataset.tkId);
      if (!item) return;
      const f = el.dataset.tkField;
      item[f] = f === 'pg' ? +el.value : el.value;
      save();
      rerender();
    };
  });

  document.querySelectorAll('[data-tk-del]').forEach(el => {
    el.onclick = () => {
      if (confirm('Delete this assignment?')) {
        db.tk = db.tk.filter(x => x.id !== el.dataset.tkDel);
        save();
        rerender();
      }
    };
  });

  document.querySelectorAll('[data-sub-add]').forEach(el => {
    el.onchange = () => {
      const v = el.value.trim();
      const item = db.tk.find(x => x.id === el.dataset.subAdd);
      if (v && item) {
        item.subs = item.subs || [];
        item.subs.push({ t: v, x: false });
        save();
        rerender();
      }
    };
  });

  document.querySelectorAll('[data-sub-toggle]').forEach(el => {
    el.onchange = () => {
      const item = db.tk.find(x => x.id === el.dataset.subToggle);
      const sub = item?.subs?.[+el.dataset.subIdx];
      if (sub) {
        sub.x = !sub.x;
        save();
        rerender();
      }
    };
  });
}
