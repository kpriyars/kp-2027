/* KP 2027 — Academic Calendar Importer, Data Backup, CSV/JSON Export, Notifications & Settings */

import { esc, today, CATS, opt, csvString, downloadFile } from '../utils.js';
import { S, seed } from '../state.js';
import { db, save, replaceDb, authSignOut, pushWorkspace } from '../db.js';
import { processUploadedFile, parseTextLines, isDuplicateEvent, commitImportedEvents } from '../importer.js';

export function renderData() {
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const theme = db.prefs.theme || 'light';

  return `
    <div class="page-head">
      <div>
        <h1>Data, Import & Settings</h1>
        <div class="m">Academic calendar import, CSV/JSON backups, notifications & preferences.</div>
      </div>
    </div>

    <h2>Academic Calendar Import (VIT Vellore · Jan–May & Jun–Dec 2027)</h2>
    <p class="m">Upload a PDF, image (PNG/JPG), ICS, CSV, or TXT file—or paste lines below. Personal events and tasks are always preserved.</p>
    <div class="row">
      <input id="imp-label" class="grow" value="${esc(S.impLabel)}" placeholder="Batch label (e.g. VIT Jan–May 2027)">
      <input id="imp-file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.ics,.csv,.txt">
    </div>
    <div id="imp-status" class="m"></div>
    <textarea id="imp-raw" placeholder="Or paste lines here:&#10;2027-02-22,CAT-I Begins,Exam,Continuous Assessment Test I&#10;2027-04-14,Tamil New Year,Holiday,Holiday"></textarea>
    <div class="row">
      <button class="o" id="imp-parse-btn">Parse & Preview</button>
    </div>

    ${S.imp.length ? `
      <div class="card-strong">
        <h3>Review Extracted Events (${S.imp.length})</h3>
        <p class="m">Edit any date, title, or category before importing. Potential duplicates are flagged and skipped automatically.</p>
        ${S.imp.map((r, i) => {
          const dup = isDuplicateEvent(r);
          return `
            <div class="row it">
              <input type="date" value="${r.d}" data-imp-k="d" data-imp-i="${i}">
              <input class="grow" value="${esc(r.t)}" data-imp-k="t" data-imp-i="${i}">
              <select data-imp-k="c" data-imp-i="${i}">${opt(Object.keys(CATS), r.c)}</select>
              ${dup ? '<span class="tag tag-dashed">Duplicate · will skip</span>' : ''}
              <button class="g" data-imp-rm="${i}" aria-label="Remove">✕</button>
            </div>
            ${r.o ? `<div class="m" style="font-size:.76rem;margin-bottom:4px">Original: ${esc(r.o)}</div>` : ''}
          `;
        }).join('')}
        <div class="row" style="margin-top:10px">
          <button class="b" id="imp-commit">Confirm & Import</button>
          <button class="g" id="imp-clear">Clear preview</button>
        </div>
      </div>
    ` : ''}

    ${(db.importBatches || []).length ? `
      <h3>Import History</h3>
      ${db.importBatches.map(b => `<div class="it m">${esc(b.label)} — imported ${b.imported}, skipped ${b.skipped} duplicates (${b.at.slice(0, 10)})</div>`).join('')}
    ` : ''}

    <h2>Backup & Export</h2>
    <div class="row">
      <button class="b" id="ex-json">Download Full Backup (JSON)</button>
      <label class="o" style="cursor:pointer">Restore JSON Backup <input id="imp-json" type="file" accept=".json" hidden></label>
      ${S.user && !S.user.local ? '<button class="o" id="sync-now">Sync to Supabase Now</button>' : ''}
    </div>
    <div class="row" style="margin-top:8px">
      ${[
        ['ev', 'Events CSV'],
        ['tt', 'Timetable CSV'],
        ['tk', 'Assignments CSV'],
        ['ds', 'DSA CSV'],
        ['ll', 'Study Logs CSV'],
        ['gl', 'Gym Logs CSV']
      ].map(([k, label]) => `<button class="o" data-ex-csv="${k}">${label}</button>`).join('')}
    </div>

    <h2>Notifications & Reminders</h2>
    <p class="m">Browser notifications require permission and an open KP tab. Daily summaries trigger at 07:00 & 21:00 IST, plus upcoming exam/assignment alerts.</p>
    <div class="row">
      <button class="${db.nt.on ? 'o' : 'b'}" id="nt-toggle">${db.nt.on ? 'Disable Browser Reminders' : 'Enable Browser Reminders'}</button>
      <span class="m">Browser permission: <b>${perm}</b></span>
    </div>

    <h2>Workspace Preferences & Account</h2>
    <div class="row">
      <label class="m">Monochrome Theme
        <select id="pref-theme">${opt([['light', 'Light (#FFFFFF)'], ['dark', 'Dark (#000000)']], theme)}</select>
      </label>
      <label class="m">Time Format
        <select id="pref-tf">${opt([['12h', '12-hour (AM/PM)'], ['24h', '24-hour']], db.prefs.timeFmt || '12h')}</select>
      </label>
      <label class="m">Default Calendar View
        <select id="pref-cal">${opt([['month', 'Monthly'], ['week', 'Weekly'], ['year', 'Annual'], ['agenda', 'Agenda']], db.prefs.defaultCalView || 'month')}</select>
      </label>
    </div>

    <div class="row" style="margin-top:14px">
      <span class="m">Signed in as: <b>${esc(S.user?.email || 'Local Workspace')}</b> (${esc(S.syncStatus)})</span>
      <button class="o" id="kp-signout">Sign Out</button>
      <button class="g" id="kp-reset">Erase All Local Data</button>
    </div>
  `;
}

export function bindDataEvents(rerender, onSignOut) {
  document.getElementById('imp-label').onchange = e => { S.impLabel = e.target.value; };

  document.getElementById('imp-file').onchange = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const status = document.getElementById('imp-status');
    status.textContent = `Processing ${file.name}…`;
    try {
      const res = await processUploadedFile(file, msg => { status.textContent = msg; });
      if (res.text) document.getElementById('imp-raw').value = res.text;
      S.imp = res.events || [];
      if (!S.imp.length) {
        status.textContent = 'No structured dates detected automatically. Edit or paste lines above and click Parse & Preview.';
      } else {
        rerender();
      }
    } catch (err) {
      status.textContent = err.message || 'Could not process file.';
    }
  };

  document.getElementById('imp-parse-btn').onclick = () => {
    const raw = document.getElementById('imp-raw').value;
    S.imp = parseTextLines(raw);
    rerender();
  };

  document.querySelectorAll('[data-imp-k]').forEach(el => {
    el.onchange = () => {
      S.imp[+el.dataset.impI][el.dataset.impK] = el.value;
      rerender();
    };
  });
  document.querySelectorAll('[data-imp-rm]').forEach(el => {
    el.onclick = () => { S.imp.splice(+el.dataset.impRm, 1); rerender(); };
  });

  const commitBtn = document.getElementById('imp-commit');
  if (commitBtn) {
    commitBtn.onclick = () => {
      const { imported, skipped } = commitImportedEvents(S.impLabel);
      alert(`Imported ${imported} academic events (${skipped} duplicates/blanks skipped). Personal events and tasks preserved.`);
      rerender();
    };
  }
  const clearBtn = document.getElementById('imp-clear');
  if (clearBtn) clearBtn.onclick = () => { S.imp = []; rerender(); };

  document.getElementById('ex-json').onclick = () => {
    downloadFile(`kp-2027-backup-${today()}.json`, JSON.stringify(db, null, 2), 'application/json');
  };

  document.getElementById('imp-json').onchange = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.ev)) throw new Error('Invalid KP backup');
      if (confirm('Replace current KP workspace with this backup?')) {
        replaceDb(parsed);
        rerender();
      }
    } catch (_) {
      alert('Selected file is not a valid KP JSON backup.');
    }
  };

  const syncNow = document.getElementById('sync-now');
  if (syncNow) {
    syncNow.onclick = async () => {
      await pushWorkspace();
      rerender();
    };
  }

  document.querySelectorAll('[data-ex-csv]').forEach(el => {
    el.onclick = () => {
      const k = el.dataset.exCsv;
      const rows = k === 'll'
        ? Object.entries(db.ll).map(([key, v]) => ({ key, ...v }))
        : k === 'gl'
        ? Object.entries(db.gl).map(([date, v]) => ({ date, ...v }))
        : db[k] || [];
      downloadFile(`kp-${k}-${today()}.csv`, csvString(rows), 'text/csv');
    };
  });

  document.getElementById('nt-toggle').onclick = async () => {
    if (db.nt.on) {
      db.nt.on = false;
    } else if ('Notification' in window) {
      const p = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (p === 'granted') db.nt.on = true;
      else alert('Notifications are blocked in your browser settings.');
    } else {
      alert('Browser notifications are not supported here.');
    }
    save();
    rerender();
  };

  document.getElementById('pref-theme').onchange = e => {
    db.prefs.theme = e.target.value;
    document.documentElement.setAttribute('data-theme', db.prefs.theme);
    save();
    rerender();
  };
  document.getElementById('pref-tf').onchange = e => { db.prefs.timeFmt = e.target.value; save(); rerender(); };
  document.getElementById('pref-cal').onchange = e => {
    db.prefs.defaultCalView = e.target.value;
    S.view = e.target.value;
    save();
    rerender();
  };

  document.getElementById('kp-signout').onclick = async () => {
    await authSignOut();
    onSignOut();
  };

  document.getElementById('kp-reset').onclick = () => {
    if (confirm('Erase ALL local KP data in this browser?')) {
      replaceDb(seed());
      rerender();
    }
  };
}
