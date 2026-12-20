/* KP 2027 — Application Router, Shell & Notification Scheduler */

import { esc, today, nowTimeIST, diffDays } from './utils.js';
import { S } from './state.js';
import { db, save, initConfig, restoreSession } from './db.js';
import { renderAuth, bindAuthEvents } from './auth.js';
import { renderToday, bindTodayEvents, dailySummaryText } from './pages/today.js';
import { renderCalendar, bindCalendarEvents } from './pages/calendar.js';
import { renderTimetable, bindTimetableEvents } from './pages/timetable.js';
import { renderAssignments, bindAssignmentsEvents } from './pages/assignments.js';
import { renderLearning, bindLearningEvents } from './pages/learning.js';
import { renderGym, bindGymEvents } from './pages/gym.js';
import { renderCare, bindCareEvents } from './pages/care.js';
import { renderGoals, bindGoalsEvents } from './pages/goals.js';
import { renderJournal, bindJournalEvents } from './pages/journal.js';
import { renderReview, bindReviewEvents } from './pages/review.js';
import { renderData, bindDataEvents } from './pages/data.js';

const PAGES = {
  Today: { render: renderToday, bind: bindTodayEvents },
  Calendar: { render: renderCalendar, bind: bindCalendarEvents },
  Timetable: { render: renderTimetable, bind: bindTimetableEvents },
  Assignments: { render: renderAssignments, bind: bindAssignmentsEvents },
  Learn: { render: renderLearning, bind: bindLearningEvents },
  Gym: { render: renderGym, bind: bindGymEvents },
  Care: { render: renderCare, bind: bindCareEvents },
  Goals: { render: renderGoals, bind: bindGoalsEvents },
  Journal: { render: renderJournal, bind: bindJournalEvents },
  Review: { render: renderReview, bind: bindReviewEvents },
  Data: { render: renderData, bind: bindDataEvents }
};

function applyTheme() {
  document.documentElement.setAttribute('data-theme', db.prefs?.theme || 'light');
}

function urgentCount() {
  const t0 = today();
  return db.tk.filter(t => t.st !== 'submitted' && t.st !== 'graded' && t.due && diffDays(t0, t.due) <= 1).length;
}

function navigate(tab) {
  S.tab = tab;
  S.edit = null;
  render();
  window.scrollTo(0, 0);
}

function render() {
  applyTheme();
  const root = document.getElementById('root');

  if (!S.user) {
    root.innerHTML = renderAuth(render);
    bindAuthEvents(render, render);
    return;
  }

  const uCount = urgentCount();
  const page = PAGES[S.tab] || PAGES.Today;

  root.innerHTML = `
    <div class="shell">
      <aside class="sidebar">
        <div>
          <div class="brand">
            <div class="brand-mark">KP</div>
            <div class="brand-sub">Workspace · 2027</div>
          </div>
          <nav class="nav-list" aria-label="Primary">
            ${Object.keys(PAGES).map(name => `
              <button class="nav-btn ${name === S.tab ? 'on' : ''}" data-nav="${name}">
                <span>${name}</span>
                ${name === 'Assignments' && uCount ? `<span class="nav-badge">${uCount}</span>` : ''}
              </button>
            `).join('')}
          </nav>
        </div>
        <div class="sidebar-foot">
          <div>${esc(S.user.email || 'Local Workspace')}</div>
          <div class="m">Sync: ${esc(S.syncStatus)}</div>
        </div>
      </aside>
      <main class="main" id="app-main">
        ${page.render()}
      </main>
    </div>
  `;

  document.querySelectorAll('[data-nav]').forEach(el => {
    el.onclick = () => navigate(el.dataset.nav);
  });

  // Global recurrence toggle handler
  document.querySelectorAll('[data-action="rec-toggle"]').forEach(el => {
    el.onchange = () => {
      const p = el.dataset.prefix;
      const f = el.value;
      const x = document.getElementById(p + 'x');
      const w = document.getElementById(p + 'w');
      if (x) x.hidden = !f;
      if (w) w.hidden = f !== 'WEEKLY';
    };
  });

  page.bind(render, navigate);
}

// Notification Scheduler (07:00 & 21:00 IST)
setInterval(() => {
  if (!db.nt?.on || !('Notification' in window) || Notification.permission !== 'granted') return;
  const t = nowTimeIST();
  const d = today();
  [['am', '07:00', '07:10'], ['pm', '21:00', '21:10']].forEach(([k, a, b]) => {
    if (t >= a && t < b && db.nt.last[k] !== d) {
      db.nt.last[k] = d;
      save();
      new Notification('KP — Daily Summary', { body: dailySummaryText() });
    }
  });
}, 30000);

async function bootstrap() {
  await initConfig();
  await restoreSession();
  S.view = db.prefs?.defaultCalView || 'month';
  render();
}

bootstrap();
