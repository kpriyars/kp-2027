/* KP 2027 — Login & Account Authentication Screen */

import { esc } from './utils.js';
import { S } from './state.js';
import {
  getSupabaseConfig,
  setCustomSupabaseConfig,
  authSignIn,
  authSignUp,
  authMagicLink,
  setLocalMode
} from './db.js';

export function renderAuth(onAuthenticated) {
  const cfg = getSupabaseConfig();
  const hasSb = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);

  return `
    <div class="auth-wrap">
      <div class="auth-box">
        <div class="auth-logo">KP</div>
        <div class="auth-sub">Personal Workspace · 2027</div>

        ${S.authMsg ? `<div class="notice">${esc(S.authMsg)}</div>` : ''}

        ${hasSb ? `
          <div class="tabs">
            <button class="${S.authMode === 'signin' ? 'b' : 'o'}" id="auth-tab-in">Sign In</button>
            <button class="${S.authMode === 'signup' ? 'b' : 'o'}" id="auth-tab-up">Create Account</button>
            <button class="${S.authMode === 'magic' ? 'b' : 'o'}" id="auth-tab-magic">Magic Link</button>
          </div>

          <form id="kp-auth-form">
            <div class="auth-field">
              <label for="auth-email">Email</label>
              <input id="auth-email" type="email" required placeholder="you@example.com" autocomplete="email">
            </div>
            ${S.authMode !== 'magic' ? `
              <div class="auth-field">
                <label for="auth-pass">Password</label>
                <input id="auth-pass" type="password" required minlength="6" placeholder="••••••••" autocomplete="current-password">
              </div>
            ` : ''}
            <button type="submit" class="b" style="width:100%;margin-top:6px">
              ${S.authMode === 'signin' ? 'Sign in to KP' : S.authMode === 'signup' ? 'Create KP Account' : 'Send Magic Link'}
            </button>
          </form>
        ` : `
          <p class="m">
            Supabase is not connected yet. You can open your <b>KP</b> workspace immediately in local browser mode, or enter your Supabase URL and Anon Key below.
          </p>
          <details style="margin:12px 0">
            <summary class="m" style="cursor:pointer">Configure Supabase connection</summary>
            <div class="auth-field" style="margin-top:10px">
              <label for="sb-url">Supabase URL</label>
              <input id="sb-url" placeholder="https://xxxx.supabase.co">
            </div>
            <div class="auth-field">
              <label for="sb-key">Supabase Anon Key</label>
              <input id="sb-key" placeholder="eyJ...">
            </div>
            <button type="button" class="o" id="save-sb-cfg" style="width:100%">Save Supabase Config</button>
          </details>
        `}

        <div style="border-top:1px solid var(--border);margin-top:18px;padding-top:14px">
          <button type="button" class="o" id="open-local-ws" style="width:100%">
            Open KP Local Workspace
          </button>
          <p class="m" style="margin:8px 0 0;font-size:0.76rem">
            Timezone: Asia/Kolkata · Monochromatic Interface
          </p>
        </div>
      </div>
    </div>
  `;

  void onAuthenticated;
}

export function bindAuthEvents(rerender, onAuthenticated) {
  const tabIn = document.getElementById('auth-tab-in');
  const tabUp = document.getElementById('auth-tab-up');
  const tabMagic = document.getElementById('auth-tab-magic');
  if (tabIn) tabIn.onclick = () => { S.authMode = 'signin'; S.authMsg = ''; rerender(); };
  if (tabUp) tabUp.onclick = () => { S.authMode = 'signup'; S.authMsg = ''; rerender(); };
  if (tabMagic) tabMagic.onclick = () => { S.authMode = 'magic'; S.authMsg = ''; rerender(); };

  const form = document.getElementById('kp-auth-form');
  if (form) {
    form.onsubmit = async e => {
      e.preventDefault();
      const email = document.getElementById('auth-email').value.trim();
      const pass = document.getElementById('auth-pass')?.value || '';
      S.authMsg = 'Authenticating…';
      rerender();
      try {
        if (S.authMode === 'signin') {
          await authSignIn(email, pass);
          S.authMsg = '';
          onAuthenticated();
        } else if (S.authMode === 'signup') {
          const res = await authSignUp(email, pass);
          if (res.access_token) {
            S.authMsg = '';
            onAuthenticated();
          } else {
            S.authMsg = 'Account created. Check your email to confirm, then sign in.';
            S.authMode = 'signin';
            rerender();
          }
        } else {
          await authMagicLink(email);
          S.authMsg = 'Magic link sent. Check your inbox.';
          rerender();
        }
      } catch (err) {
        S.authMsg = err.message || 'Authentication failed.';
        rerender();
      }
    };
  }

  const saveCfg = document.getElementById('save-sb-cfg');
  if (saveCfg) {
    saveCfg.onclick = () => {
      const u = document.getElementById('sb-url').value.trim();
      const k = document.getElementById('sb-key').value.trim();
      if (!u || !k) return;
      setCustomSupabaseConfig(u, k);
      S.authMsg = 'Supabase configuration saved.';
      rerender();
    };
  }

  const localBtn = document.getElementById('open-local-ws');
  if (localBtn) {
    localBtn.onclick = () => {
      setLocalMode(true);
      S.user = { email: 'Local Workspace', local: true };
      S.syncStatus = 'Local';
      S.authMsg = '';
      onAuthenticated();
    };
  }
}
