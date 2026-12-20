/* KP 2027 — Long-Term Goal Management */

import { uid, esc, opt, bar } from '../utils.js';
import { db, save } from '../db.js';

export function renderGoals() {
  const goals = db.goals || [];
  return `
    <div class="page-head">
      <div>
        <h1>Goals</h1>
        <div class="m">Connect long-term 2027 goals to milestones, learning tracks & daily execution.</div>
      </div>
    </div>

    <h2>New Goal</h2>
    <div class="row">
      <input id="gl-title" class="grow" placeholder="Goal title (e.g. Master PyTorch & ship 3 ML projects)">
      <select id="gl-cat" aria-label="Category">${opt(['Academics', 'AI/ML', 'Python', 'Language', 'DSA', 'Fitness', 'Personal'])}</select>
      <input id="gl-date" type="date" aria-label="Target date">
      <button class="b" id="gl-add">Add goal</button>
    </div>
    <div class="row">
      <input id="gl-notes" class="grow" placeholder="Link to topics, daily habits, or success criteria (optional)">
    </div>

    ${!goals.length ? '<p class="m">No long-term goals added yet.</p>' : ''}
    ${goals.map(g => {
      const ms = g.milestones || [];
      const pct = ms.length ? Math.round((ms.filter(m => m.x).length / ms.length) * 100) : (g.pg || 0);
      return `
        <div class="card">
          <div class="row between">
            <div>
              <span class="tag">${esc(g.cat)}</span>
              <b>${esc(g.t)}</b>
              ${g.targetDate ? `<span class="m">· Target ${g.targetDate}</span>` : ''}
            </div>
            <button class="g" data-gl-del="${g.id}">Delete</button>
          </div>
          ${g.notes ? `<div class="m" style="margin-top:4px">${esc(g.notes)}</div>` : ''}
          <div class="row" style="margin-top:8px">
            <span class="m num">Progress ${pct}%</span>
            ${!ms.length ? `<input type="range" min="0" max="100" step="5" value="${pct}" class="grow" data-gl-pg="${g.id}">` : ''}
          </div>
          ${bar(pct)}
          ${ms.map((m, i) => `
            <label class="row" style="margin:3px 0">
              <input type="checkbox" ${m.x ? 'checked' : ''} data-gm-chk="${g.id}" data-gm-idx="${i}">
              <span class="${m.x ? 'done' : ''}">${esc(m.t)}</span>
            </label>
          `).join('')}
          <div class="row" style="margin-top:6px">
            <input placeholder="Add milestone (Enter)" class="grow" data-gm-add="${g.id}">
          </div>
        </div>
      `;
    }).join('')}
  `;
}

export function bindGoalsEvents(rerender) {
  document.getElementById('gl-add').onclick = () => {
    const t = document.getElementById('gl-title').value.trim();
    if (!t) return;
    db.goals = db.goals || [];
    db.goals.push({
      id: uid(),
      t,
      cat: document.getElementById('gl-cat').value,
      targetDate: document.getElementById('gl-date').value,
      notes: document.getElementById('gl-notes').value.trim(),
      milestones: [],
      pg: 0
    });
    save();
    rerender();
  };

  document.querySelectorAll('[data-gl-del]').forEach(el => {
    el.onclick = () => {
      if (confirm('Delete this goal?')) {
        db.goals = db.goals.filter(g => g.id !== el.dataset.glDel);
        save();
        rerender();
      }
    };
  });

  document.querySelectorAll('[data-gl-pg]').forEach(el => {
    el.onchange = () => {
      const g = db.goals.find(x => x.id === el.dataset.glPg);
      if (g) { g.pg = +el.value; save(); rerender(); }
    };
  });

  document.querySelectorAll('[data-gm-add]').forEach(el => {
    el.onchange = () => {
      const v = el.value.trim();
      const g = db.goals.find(x => x.id === el.dataset.gmAdd);
      if (v && g) {
        g.milestones = g.milestones || [];
        g.milestones.push({ t: v, x: false });
        save();
        rerender();
      }
    };
  });

  document.querySelectorAll('[data-gm-chk]').forEach(el => {
    el.onchange = () => {
      const g = db.goals.find(x => x.id === el.dataset.gmChk);
      const m = g?.milestones?.[+el.dataset.gmIdx];
      if (m) { m.x = !m.x; save(); rerender(); }
    };
  });
}
