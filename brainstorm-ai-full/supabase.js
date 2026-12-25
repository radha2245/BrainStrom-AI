// Connects the app to Supabase. With an empty config the app stays in browser-only mode.
(() => {
  const { url, anonKey } = window.CONFIG || {};
  if (!url || !anonKey || !window.supabase) return;
  const sb = window.supabase.createClient(url, anonKey);
  const must = ({ data, error }) => { if (error) throw error; return data; };

  function injectLoginStyles() {
    if (document.getElementById('bs-auth-styles')) return;
    const style = document.createElement('style');
    style.id = 'bs-auth-styles';
    style.textContent = `
      .bs-auth-overlay{position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:20px;background-color:#faf9fd;background-image:radial-gradient(#d8d2ea 1.15px,transparent 1.15px);background-size:24px 24px;font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',sans-serif;overflow:auto}
      .bs-auth-card{width:100%;max-width:410px;background:#fff;border:1px solid #e6e1f2;border-radius:20px;padding:30px 28px 26px;box-shadow:0 8px 24px rgba(30,27,58,.06),0 20px 48px rgba(74,61,138,.08);display:flex;flex-direction:column;gap:14px}
      .bs-auth-head{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;margin-bottom:2px}
      .bs-auth-logo{width:44px;height:44px;border-radius:12px;background:#6d4aff;display:grid;place-items:center;box-shadow:0 4px 12px rgba(109,74,255,.26)}
      .bs-auth-logo svg{width:28px;height:28px}
      .bs-auth-card h2{margin:0;font-size:21px;font-weight:700;letter-spacing:-.02em;color:#1e1b3a}
      .bs-auth-sub{margin:0;font-size:13.5px;color:#6d6789}
      .bs-auth-tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;background:#f5f3fb;border:1px solid #e6e1f2;border-radius:11px}
      .bs-auth-tab{height:36px;border:0;border-radius:8px;background:transparent;font:inherit;font-size:13px;font-weight:600;color:#6d6789;cursor:pointer;transition:background-color 160ms ease,color 160ms ease,box-shadow 160ms ease}
      .bs-auth-tab[aria-selected="true"]{background:#fff;color:#1e1b3a;box-shadow:0 1px 4px rgba(30,27,58,.08)}
      .bs-auth-field{display:flex;flex-direction:column;gap:5px}
      .bs-auth-field label{font-size:12.5px;font-weight:600;color:#4f4a6b}
      .bs-input-wrap{position:relative;display:flex;align-items:center}
      .bs-auth-card input{width:100%;height:44px;padding:0 13px;border:1px solid #e6e1f2;border-radius:10px;background:#f5f3fb;font:inherit;font-size:14px;color:#1e1b3a;pointer-events:auto;user-select:text;-webkit-user-select:text;transition:border-color 170ms cubic-bezier(.22,.61,.36,1),background-color 170ms cubic-bezier(.22,.61,.36,1),box-shadow 170ms cubic-bezier(.22,.61,.36,1)}
      .bs-auth-card input[id="bs-pass"]{padding-right:46px}
      .bs-auth-card input:-webkit-autofill,.bs-auth-card input:-webkit-autofill:hover,.bs-auth-card input:-webkit-autofill:focus{-webkit-box-shadow:0 0 0 1000px #fff inset;-webkit-text-fill-color:#1e1b3a;border-color:#cfc6e6}
      .bs-auth-card input:focus{outline:none;background:#fff;border-color:#6d4aff;box-shadow:0 0 0 3px #f0ecff}
      .bs-auth-card input[aria-invalid="true"]{border-color:#e11d48;background:#fff}
      .bs-eye{position:absolute;right:4px;width:36px;height:36px;border:0;border-radius:8px;background:transparent;color:#6d6789;display:grid;place-items:center;cursor:pointer;padding:0}
      .bs-eye:hover{background:#ece8f8;color:#1e1b3a}
      .bs-eye:focus-visible{outline:2px solid #6d4aff;outline-offset:1px}
      .bs-eye svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
      .bs-auth-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:4px}
      .bs-auth-card .bs-btn{height:44px;border-radius:10px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;transition:background-color 170ms cubic-bezier(.22,.61,.36,1),border-color 170ms cubic-bezier(.22,.61,.36,1),box-shadow 170ms cubic-bezier(.22,.61,.36,1),opacity 150ms ease}
      .bs-auth-card .bs-btn:disabled{opacity:.65;cursor:not-allowed}
      .bs-auth-card .bs-btn:focus-visible{outline:2px solid #6d4aff;outline-offset:2px}
      .bs-auth-card button#in{background:#6d4aff;border:1px solid #6d4aff;color:#fff;box-shadow:0 3px 10px rgba(109,74,255,.22)}
      .bs-auth-card button#in:hover:not(:disabled){background:#5b38ee;border-color:#5b38ee}
      .bs-auth-card button#up{background:#fff;border:1px solid #cfc6e6;color:#1e1b3a}
      .bs-auth-card button#up:hover:not(:disabled){background:#f5f3fb;border-color:#b9addc}
      .bs-auth-card.mode-up button#up{background:#6d4aff;border:1px solid #6d4aff;color:#fff;box-shadow:0 3px 10px rgba(109,74,255,.22)}
      .bs-auth-card.mode-up button#up:hover:not(:disabled){background:#5b38ee;border-color:#5b38ee}
      .bs-auth-card.mode-up button#in{background:#fff;border:1px solid #cfc6e6;color:#1e1b3a;box-shadow:none}
      .bs-auth-card.mode-up button#in:hover:not(:disabled){background:#f5f3fb;border-color:#b9addc}
      .bs-auth-msg{margin:0;min-height:20px;font-size:13px;text-align:center;color:#be123c;font-weight:500;line-height:1.4}
      .bs-auth-msg.ok{color:#047857}
      .bs-auth-msg.info{color:#4f4a6b}
    `;
    document.head.append(style);
  }

  function login() {
    injectLoginStyles();
    return new Promise(done => {
      const box = document.createElement('div');
      box.className = 'bs-auth-overlay';
      box.innerHTML = `
        <form class="bs-auth-card" role="dialog" aria-modal="true" aria-labelledby="bs-auth-title" novalidate>
          <div class="bs-auth-head">
            <span class="bs-auth-logo" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <rect x="2" y="3" width="9" height="9" rx="2.4" fill="#fef4c4"/>
                <rect x="13" y="3" width="9" height="9" rx="2.4" fill="#dff1ff"/>
                <rect x="2" y="14" width="9" height="7" rx="2.4" fill="#dbf7e8"/>
                <rect x="13" y="14" width="9" height="7" rx="2.4" fill="#ffe8d8"/>
              </svg>
            </span>
            <h2 id="bs-auth-title">BrainStorm AI</h2>
            <p class="bs-auth-sub">Sign in or create an account to open your board</p>
          </div>
          <div class="bs-auth-tabs" role="tablist" aria-label="Account action">
            <button type="button" class="bs-auth-tab" role="tab" data-mode="in" aria-selected="true">Log in</button>
            <button type="button" class="bs-auth-tab" role="tab" data-mode="up" aria-selected="false">Sign up</button>
          </div>
          <div class="bs-auth-field">
            <label for="bs-email">Email</label>
            <input id="bs-email" name="email" type="email" inputmode="email" placeholder="you@company.com" autocomplete="email" autocapitalize="none" spellcheck="false" required>
          </div>
          <div class="bs-auth-field">
            <label for="bs-pass">Password</label>
            <div class="bs-input-wrap">
              <input id="bs-pass" name="password" type="password" placeholder="At least 8 characters" autocomplete="current-password" minlength="8" required>
              <button type="button" class="bs-eye" id="bs-eye" aria-label="Show password" aria-pressed="false">
                <svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
              </button>
            </div>
          </div>
          <div class="bs-auth-actions">
            <button id="in" class="bs-btn" type="submit">Log in</button>
            <button id="up" class="bs-btn" type="button">Sign up</button>
          </div>
          <p class="bs-auth-msg" role="alert" aria-live="polite"></p>
        </form>`;
      document.body.append(box);

      const form = box.querySelector('form');
      const email = box.querySelector('#bs-email');
      const password = box.querySelector('#bs-pass');
      const eye = box.querySelector('#bs-eye');
      const btnIn = box.querySelector('#in');
      const btnUp = box.querySelector('#up');
      const tabs = [...box.querySelectorAll('.bs-auth-tab')];
      const msg = box.querySelector('.bs-auth-msg');
      let mode = 'in';
      let busy = false;

      const setMsg = (text, kind = 'error') => {
        msg.className = 'bs-auth-msg' + (kind === 'ok' ? ' ok' : kind === 'info' ? ' info' : '');
        msg.textContent = text;
      };

      const setMode = next => {
        mode = next;
        form.classList.toggle('mode-up', mode === 'up');
        tabs.forEach(t => t.setAttribute('aria-selected', String(t.dataset.mode === mode)));
        password.setAttribute('autocomplete', mode === 'up' ? 'new-password' : 'current-password');
        btnIn.type = mode === 'in' ? 'submit' : 'button';
        btnUp.type = mode === 'up' ? 'submit' : 'button';
        setMsg('');
      };

      const setBusy = state => {
        busy = state;
        btnIn.disabled = state;
        btnUp.disabled = state;
        email.disabled = state;
        password.disabled = state;
        if (state) setMsg(mode === 'up' ? 'Creating account…' : 'Signing in…', 'info');
      };

      tabs.forEach(t => t.addEventListener('click', e => {
        e.stopPropagation();
        setMode(t.dataset.mode);
      }));

      eye.addEventListener('click', e => {
        e.stopPropagation();
        const show = password.type === 'password';
        password.type = show ? 'text' : 'password';
        eye.setAttribute('aria-pressed', String(show));
        eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        eye.innerHTML = show
          ? '<svg viewBox="0 0 24 24"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>'
          : '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
        password.focus();
      });

      const clearInvalid = el => el.removeAttribute('aria-invalid');
      email.addEventListener('input', () => clearInvalid(email));
      password.addEventListener('input', () => clearInvalid(password));

      async function submit(action) {
        if (busy) return;
        setMode(action);
        const addr = email.value.trim();
        const pass = password.value;

        if (!addr || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
          email.setAttribute('aria-invalid', 'true');
          email.focus();
          return setMsg('Enter a valid email address.');
        }
        if (pass.length < 8) {
          password.setAttribute('aria-invalid', 'true');
          password.focus();
          return setMsg('Password must be at least 8 characters.');
        }

        setBusy(true);
        try {
          const creds = { email: addr, password: pass };
          const { data, error } = await (action === 'in'
            ? sb.auth.signInWithPassword(creds)
            : sb.auth.signUp({ ...creds, options: { emailRedirectTo: location.origin + location.pathname } }));
          if (error) {
            setBusy(false);
            if (/invalid login credentials/i.test(error.message)) {
              return setMsg('Email or password is incorrect. New here? Click Sign up.');
            }
            if (/email not confirmed/i.test(error.message)) {
              return setMsg('Please confirm your email first, then log in.');
            }
            if (/not authorized|rate limit|sending confirmation/i.test(error.message)) {
              return setMsg('Supabase could not send the email (' + error.message + '). See README: Email confirmation.');
            }
            return setMsg(error.message);
          }
          // Supabase hides "already registered" behind a fake success with no identities; no email is sent.
          if (action === 'up' && data.user?.identities?.length === 0) {
            setBusy(false);
            return setMsg('This email is already registered. Use Log in.');
          }
          if (!data.session) {
            setBusy(false);
            return setMsg('Account created! Check your email to confirm, then log in.', 'ok');
          }
          box.remove();
          done(data.session.user);
        } catch (err) {
          setBusy(false);
          setMsg(err?.message || 'Could not reach authentication server.');
        }
      }

      form.addEventListener('submit', e => {
        e.preventDefault();
        e.stopPropagation();
        submit(mode);
      });
      btnIn.addEventListener('click', e => {
        if (btnIn.type === 'button') {
          e.stopPropagation();
          submit('in');
        }
      });
      btnUp.addEventListener('click', e => {
        if (btnUp.type === 'button') {
          e.stopPropagation();
          submit('up');
        }
      });
      box.addEventListener('click', e => e.stopPropagation());
      box.addEventListener('keydown', e => e.stopPropagation());

      const linkError = new URLSearchParams(location.hash.slice(1)).get('error_description');
      if (linkError) setMsg(linkError + '. Try logging in, or ask for a new link.');

      setTimeout(() => email.focus(), 50);
    });
  }

  const session = (async () => {
    const user = (await sb.auth.getSession()).data.session?.user || await login();
    const bar = document.querySelector('header');
    const button = (label, fn) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.onclick = e => { e.stopPropagation(); fn(b); }; bar.append(b);
    };
    button('Log out', async () => { await sb.auth.signOut(); location.reload(); });
    const invite = new URLSearchParams(location.search).get('invite');
    const board = must(await sb.rpc('open_board', { p_invite: invite }));
    const token = must(await sb.from('boards').select('invite').eq('id', board).single()).invite;
    button('Copy invite link', async b => {
      await navigator.clipboard.writeText(location.origin + location.pathname + '?invite=' + token);
      b.textContent = 'Link copied';
      setTimeout(() => { b.textContent = 'Copy invite link'; }, 2000);
    });
    return { user, board };
  })();

  function watch(table, board, load, fail) {
    const run = () => load().catch(fail || console.error);
    sb.channel(table + ':' + board).on('postgres_changes', { event: '*', schema: 'public', table }, run).subscribe();
    run();
  }

  const db = board => ({
    collection: () => ({
      onSnapshot: (cb, fail) => watch('board_elements', board, async () => {
        const rows = must(await sb.from('board_elements').select('id,data').eq('board_id', board));
        cb({ docs: rows.map(r => ({ id: r.id, data: () => r.data })) });
      }, fail)
    }),
    doc: path => {
      const [kind, id] = path.split('/');
      if (kind === 'meta') return {
        set: async data => must(await sb.from('projects').upsert({ board_id: board, data })),
        onSnapshot: (cb, fail) => watch('projects', board, async () => {
          const row = must(await sb.from('projects').select('data').eq('board_id', board).maybeSingle());
          cb({ exists: !!row, data: () => row.data });
        }, fail)
      };
      return {
        set: async data => must(await sb.from('board_elements').upsert({ board_id: board, id, data })),
        delete: async () => must(await sb.from('board_elements').delete().match({ board_id: board, id }))
      };
    }
  });

  async function ask(prompt, json) {
    const accessToken = (await sb.auth.getSession()).data.session?.access_token || '';
    const isLocal = ['127.0.0.1', 'localhost'].includes(location.hostname);

    if (isLocal) {
      try {
        const r = await fetch('/api/ai', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: 'Bearer ' + accessToken } : {}),
          },
          body: JSON.stringify({ prompt, json }),
        });
        if (r.status !== 404) {
          const body = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(body.error || 'AI backend request failed.');
          return body.text;
        }
      } catch (e) {
        if (e.message && !/fetch/i.test(e.message)) throw e;
      }
    }

    const { data, error } = await sb.functions.invoke('ai', { body: { prompt, json } });
    if (error) throw new Error('AI function failed. Check its secrets/logs in Supabase.');
    return data.text;
  }

  const sample = async (prompt, opts) => {
    const text = await ask(prompt, false);
    opts?.onText?.({ text });
    return { text };
  };
  sample.json = async prompt => {
    const raw = await ask(prompt, true);
    const cleaned = String(raw || '').trim().replace(/^```(?:json)?\s*|\s*```$/gi, '');
    return JSON.parse(cleaned);
  };

  window.claude = {
    use: async name => {
      const s = await session;
      if (name === 'db') return db(s.board);
      if (name === 'user') return { id: async () => s.user.id };
      return sample;
    }
  };
})();
