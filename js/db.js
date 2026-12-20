/* KP 2027 — Database & Auth Persistence Layer
   Supports Supabase Auth + PostgreSQL (kp_workspaces) with localStorage offline cache. */

import { seed, S } from './state.js';

const CACHE_KEY = 'kp2027_cache';
const SESSION_KEY = 'kp2027_session';
const LOCAL_MODE_KEY = 'kp2027_local_mode';
const CUSTOM_CFG_KEY = 'kp2027_supabase_cfg';

export let db = loadLocalCache();

let cfg = { supabaseUrl: '', supabaseAnonKey: '' };
let syncTimer = null;

function mergeSeed(raw) {
  const base = seed();
  if (!raw || typeof raw !== 'object') return base;
  return {
    ...base,
    ...raw,
    prefs: { ...base.prefs, ...(raw.prefs || {}) },
    lg: { ...base.lg, ...(raw.lg || {}) },
    gs: { ...base.gs, ...(raw.gs || {}) },
    nt: { ...base.nt, ...(raw.nt || {}), last: { ...(raw.nt?.last || {}) } }
  };
}

function loadLocalCache() {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    return mergeSeed(raw);
  } catch (_) {
    return seed();
  }
}

export function replaceDb(next) {
  db = mergeSeed(next);
  saveLocalCache();
}

export function saveLocalCache() {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(db));
  } catch (e) {
    console.error('KP cache save failed:', e);
  }
}

export function getSupabaseConfig() {
  if (cfg.supabaseUrl && cfg.supabaseAnonKey) return cfg;
  try {
    const custom = JSON.parse(localStorage.getItem(CUSTOM_CFG_KEY) || 'null');
    if (custom?.supabaseUrl && custom?.supabaseAnonKey) return custom;
  } catch (_) {}
  return cfg;
}

export function setCustomSupabaseConfig(supabaseUrl, supabaseAnonKey) {
  localStorage.setItem(CUSTOM_CFG_KEY, JSON.stringify({
    supabaseUrl: supabaseUrl.trim().replace(/\/+$/, ''),
    supabaseAnonKey: supabaseAnonKey.trim()
  }));
}

export async function initConfig() {
  try {
    const res = await fetch('/api/config', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data.supabaseUrl && data.supabaseAnonKey) {
        cfg = {
          supabaseUrl: data.supabaseUrl.replace(/\/+$/, ''),
          supabaseAnonKey: data.supabaseAnonKey
        };
      }
    }
  } catch (_) {
    // Running statically without /api/config; custom config or local mode still works.
  }
  return getSupabaseConfig();
}

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch (_) {
    return null;
  }
}

function setSession(sess) {
  if (sess) localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
  else localStorage.removeItem(SESSION_KEY);
}

export function isLocalMode() {
  return localStorage.getItem(LOCAL_MODE_KEY) === '1';
}

export function setLocalMode(on) {
  if (on) localStorage.setItem(LOCAL_MODE_KEY, '1');
  else localStorage.removeItem(LOCAL_MODE_KEY);
}

async function sbFetch(path, options = {}) {
  const { supabaseUrl, supabaseAnonKey } = getSupabaseConfig();
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase is not configured.');
  }
  const sess = getSession();
  const headers = {
    apikey: supabaseAnonKey,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (sess?.access_token && !headers.Authorization) {
    headers.Authorization = `Bearer ${sess.access_token}`;
  }
  const res = await fetch(`${supabaseUrl}${path}`, { ...options, headers });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch (_) {
    json = null;
  }
  if (!res.ok) {
    const msg = json?.error_description || json?.msg || json?.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return json;
}

export async function authSignIn(email, password) {
  const data = await sbFetch('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  setSession(data);
  setLocalMode(false);
  S.user = data.user || { email };
  await pullWorkspace();
  return data;
}

export async function authSignUp(email, password) {
  const data = await sbFetch('/auth/v1/signup', {
    method: 'POST',
    body: JSON.stringify({ email, password })
  });
  if (data.access_token) {
    setSession(data);
    setLocalMode(false);
    S.user = data.user || { email };
    await pushWorkspace();
  }
  return data;
}

export async function authMagicLink(email) {
  return sbFetch('/auth/v1/otp', {
    method: 'POST',
    body: JSON.stringify({ email, create_user: true })
  });
}

export async function authSignOut() {
  try {
    if (getSession()?.access_token) {
      await sbFetch('/auth/v1/logout', { method: 'POST' });
    }
  } catch (_) {}
  setSession(null);
  setLocalMode(false);
  S.user = null;
  S.syncStatus = 'Signed out';
}

export async function restoreSession() {
  const { supabaseUrl, supabaseAnonKey } = getSupabaseConfig();
  if (!supabaseUrl || !supabaseAnonKey) {
    if (isLocalMode()) {
      S.user = { email: 'Local Workspace', local: true };
      S.syncStatus = 'Local';
      return true;
    }
    return false;
  }
  const sess = getSession();
  if (!sess?.access_token) {
    if (isLocalMode()) {
      S.user = { email: 'Local Workspace', local: true };
      S.syncStatus = 'Local';
      return true;
    }
    return false;
  }
  try {
    const user = await sbFetch('/auth/v1/user', { method: 'GET' });
    S.user = user;
    await pullWorkspace();
    return true;
  } catch (_) {
    if (sess.refresh_token) {
      try {
        const refreshed = await sbFetch('/auth/v1/token?grant_type=refresh_token', {
          method: 'POST',
          headers: { Authorization: `Bearer ${supabaseAnonKey}` },
          body: JSON.stringify({ refresh_token: sess.refresh_token })
        });
        setSession(refreshed);
        S.user = refreshed.user;
        await pullWorkspace();
        return true;
      } catch (__) {
        setSession(null);
        return false;
      }
    }
    setSession(null);
    return false;
  }
}

export async function pullWorkspace() {
  const sess = getSession();
  const userId = S.user?.id || sess?.user?.id;
  if (!userId || S.user?.local) return;
  S.syncStatus = 'Syncing…';
  try {
    const rows = await sbFetch(`/rest/v1/kp_workspaces?user_id=eq.${encodeURIComponent(userId)}&select=data,updated_at`);
    if (Array.isArray(rows) && rows.length > 0 && rows[0].data) {
      db = mergeSeed(rows[0].data);
      saveLocalCache();
    } else {
      await pushWorkspace();
    }
    S.syncStatus = 'Synced';
  } catch (err) {
    console.warn('KP pull failed, using local cache:', err.message);
    S.syncStatus = 'Offline cache';
  }
}

export async function pushWorkspace() {
  const sess = getSession();
  const userId = S.user?.id || sess?.user?.id;
  if (!userId || S.user?.local) return;
  try {
    await sbFetch('/rest/v1/kp_workspaces?on_conflict=user_id', {
      method: 'POST',
      headers: {
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        user_id: userId,
        data: db,
        updated_at: new Date().toISOString()
      })
    });
    S.syncStatus = 'Synced';
  } catch (err) {
    console.warn('KP push failed:', err.message);
    S.syncStatus = 'Pending sync';
  }
}

export function save() {
  saveLocalCache();
  if (S.user && !S.user.local && getSession()?.access_token) {
    S.syncStatus = 'Saving…';
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      pushWorkspace();
    }, 650);
  }
}
