/* KP 2027 — Academic Calendar Importer, Data Backup, CSV/JSON Export, Notifications & Settings */

import { esc, today, addDays, uid, CATS, opt, csvString, downloadFile } from '../utils.js';
import { S, seed } from '../state.js';
import { db, save, replaceDb, authSignOut, pushWorkspace } from '../db.js';
import { processMultipleFiles, parseTextLines, isDuplicateEvent, commitImportedEvents } from '../importer.js';

export function renderData() {
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const theme = db.prefs.theme || 'light';

  return `
    <div class="page-head">
      <div>
        <h1>Data, Import & Settings</h1>
        <div class="m">Multi-file academic calendar import, starter preset, CSV/JSON backups & notifications.</div>
      </div>
    </div>

    <h2>Quick-Start Workspace</h2>
    <p class="m">Populate sample VIT classes, AI/ML, Python, Japanese & DSA curriculum topics, and sample goals so you can start immediately and customize.</p>
    <div class="row">
      <button class="o" id="load-starter">Load Starter VIT 2027 Workspace</button>
    </div>

    <h2>Academic Calendar Import (VIT Vellore · Jan–May & Jun–Dec 2027)</h2>
    <p class="m">Drop or select all 5+ calendar images, PDFs, ICS, or CSV files at once (or add them one by one). Personal events and tasks are always preserved.</p>
    <div class="row">
      <input id="imp-label" class="grow" value="${esc(S.impLabel)}" placeholder="Batch label (e.g. VIT Jan–May 2027)">
    </div>
    <div class="dropzone" id="imp-drop">
      <div><b>Drop 5+ Academic Calendar Images / PDFs here</b> or click to browse</div>
      <div class="m">Supports PNG, JPG, WEBP, PDF, ICS, CSV, TXT · Add more files anytime</div>
      <input id="imp-file" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.ics,.csv,.txt" hidden>
    </div>
    ${(S.impFiles || []).length ? `
      <div class="thumb-grid">
        ${S.impFiles.map((f, idx) => `
          <div class="thumb-card">
            ${f.preview ? `<img src="${f.preview}" alt="${esc(f.name)}">` : `<div class="m" style="height:72px;display:flex;align-items:center;justify-content:center">${esc(f.name.split('.').pop().toUpperCase())}</div>`}
            <div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><b>${esc(f.name)}</b></div>
            <div class="row between" style="margin:2px 0 0">
              <span class="m">${esc(f.status)}</span>
              <button class="g" style="padding:0 4px" data-q-rm="${idx}">✕</button>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="row">
        <button class="b" id="imp-run-queue">Scan & Extract All (${S.impFiles.length} file${S.impFiles.length > 1 ? 's' : ''})</button>
        <button class="g" id="imp-clear-queue">Clear Queue</button>
      </div>
    ` : ''}
    <div id="imp-status" class="m"></div>
    <textarea id="imp-raw" placeholder="Extracted text appears here (or paste lines directly):&#10;2027-02-22,CAT-I Begins,Exam,Continuous Assessment Test I&#10;14 Apr 2027 - Tamil New Year"></textarea>
    <div class="row">
      <button class="o" id="imp-parse-btn">Parse & Preview Text</button>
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
  document.getElementById('load-starter').onclick = () => {
    if (!confirm('Add starter VIT classes, learning curriculum topics, and sample goals to your workspace? (Existing data will be kept.)')) return;
    const t0 = today();
    if (!db.tt.length) {
      db.tt.push(
        { id: uid(), day: 1, s: '09:00', e: '09:50', sub: 'Operating Systems', fac: 'Faculty', room: 'SJT-304', inst: 'Bring lab notebook', tasks: '' },
        { id: uid(), day: 1, s: '10:00', e: '10:50', sub: 'Machine Learning', fac: 'Faculty', room: 'SJT-412', inst: '', tasks: '' },
        { id: uid(), day: 2, s: '09:00', e: '09:50', sub: 'Database Systems', fac: 'Faculty', room: 'TT-204', inst: '', tasks: '' },
        { id: uid(), day: 3, s: '11:00', e: '12:40', sub: 'Operating Systems Lab', fac: 'Faculty', room: 'SJT-118', inst: 'Linux VM ready', tasks: '' },
        { id: uid(), day: 4, s: '09:00', e: '09:50', sub: 'Machine Learning', fac: 'Faculty', room: 'SJT-412', inst: '', tasks: '' },
        { id: uid(), day: 5, s: '10:00', e: '10:50', sub: 'Computer Networks', fac: 'Faculty', room: 'TT-310', inst: '', tasks: '' }
      );
    }
    if (!db.lt.length) {
      db.lt.push(
        { id: uid(), tr: 'ai', t: 'Linear Algebra & Gradient Descent', sub: 'Math foundations', l: 'Topic', st: '', x: false },
        { id: uid(), tr: 'ai', t: 'PyTorch Tensors & Autograd', sub: 'Deep Learning', l: 'Course', st: '', x: false },
        { id: uid(), tr: 'py', t: 'Decorators, Generators & AsyncIO', sub: 'Core Python', l: 'Intermediate', st: '', x: false },
        { id: uid(), tr: 'py', t: 'FastAPI / CLI Automation Project', sub: 'Build project', l: 'Project', st: '', x: false },
        { id: uid(), tr: 'lang', t: 'JLPT N5 Core Kanji (100 chars)', sub: 'Daily 5 kanji', l: 'Kanji', st: '', x: false },
        { id: uid(), tr: 'lang', t: 'Genki I Grammar & Listening', sub: 'Ch 1–6', l: 'Grammar', st: '', x: false }
      );
    }
    if (!db.tk.length) {
      db.tk.push(
        { id: uid(), t: 'OS Digital Assignment 1', sub: 'Operating Systems', desc: 'Process scheduling & deadlocks', as: t0, due: addDays(t0, 2), pr: 2, est: 90, pg: 20, st: 'in_progress', subs: [{ t: 'Solve Q1-Q3', x: true }, { t: 'Export PDF', x: false }], attachments: [], notes: '' },
        { id: uid(), t: 'ML Lab Exercise 2', sub: 'Machine Learning', desc: 'Linear regression from scratch', as: t0, due: addDays(t0, 5), pr: 2, est: 60, pg: 0, st: 'pending', subs: [], attachments: [], notes: '' }
      );
    }
    if (!db.goals.length) {
      db.goals.push(
        { id: uid(), t: 'Solve 300 DSA Problems in 2027', cat: 'DSA', targetDate: '2027-12-31', notes: '2 problems/day + weekly revision', milestones: [{ t: 'First 50 problems', x: false }, { t: '150 problems', x: false }], pg: 0 },
        { id: uid(), t: 'Ship 3 End-to-End AI/ML Projects', cat: 'AI/ML', targetDate: '2027-11-30', notes: 'PyTorch + Deployment', milestones: [], pg: 0 }
      );
    }
    save();
    rerender();
  };

  document.getElementById('imp-label').onchange = e => { S.impLabel = e.target.value; };

  const drop = document.getElementById('imp-drop');
  const fileIn = document.getElementById('imp-file');
  const queueFiles = files => {
    Array.from(files || []).forEach(file => {
      const isImg = /^image\//i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
      S.impFiles.push({
        file,
        name: file.name,
        status: 'Queued',
        preview: isImg ? URL.createObjectURL(file) : ''
      });
    });
    rerender();
  };

  drop.onclick = () => fileIn.click();
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('drag'); };
  drop.ondragleave = () => drop.classList.remove('drag');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('drag'); queueFiles(e.dataTransfer.files); };
  fileIn.onchange = e => queueFiles(e.target.files);

  document.querySelectorAll('[data-q-rm]').forEach(el => {
    el.onclick = () => { S.impFiles.splice(+el.dataset.qRm, 1); rerender(); };
  });
  const clearQ = document.getElementById('imp-clear-queue');
  if (clearQ) clearQ.onclick = () => { S.impFiles = []; rerender(); };

  const runQ = document.getElementById('imp-run-queue');
  if (runQ) {
    runQ.onclick = async () => {
      const status = document.getElementById('imp-status');
      const rawEl = document.getElementById('imp-raw');
      const files = S.impFiles.map(x => x.file);
      status.textContent = `Scanning ${files.length} file(s)…`;
      try {
        const res = await processMultipleFiles(files, 'calendar', msg => { status.textContent = msg; });
        if (res.text) rawEl.value = res.text;
        S.imp = res.items || [];
        S.impFiles.forEach(x => { x.status = 'Scanned'; });
        if (!S.imp.length) {
          status.textContent = 'Text extracted above. Edit lines if needed and click Parse & Preview Text.';
        } else {
          rerender();
        }
      } catch (err) {
        status.textContent = err.message || 'Could not process files.';
      }
    };
  }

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
