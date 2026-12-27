// === LUMO SECURITY FASE 1: CONTA LUMO (GOOGLE OAUTH + COFRE NATIVO WINDOWS + MIGRAÇÃO DE TAG) ===
(function initLumoAccount() {
  const API = typeof API_BASE !== 'undefined' ? API_BASE : 'https://lumo-ai.sivavieiravitor.workers.dev';
  const CLIENT_HDR = { 'Content-Type': 'application/json', 'X-Lumo-Client': 'lumo-desktop-v1' };

  let sessionToken = '';
  let account = null;
  let polling = false;
  let pollTimer = 0;
  let lastAuthWarnAt = 0;
  const origFetch = window.fetch.bind(window);
  let resolveTokenReady;
  const tokenReady = new Promise((r) => { resolveTokenReady = r; });

  /* LUMO_AUTH_FETCH_INTERCEPTOR */
  window.fetch = async function lumoAuthFetch(input, init = {}) {
    const urlStr = typeof input === 'string' ? input : (input && input.url ? input.url : '');
    let sameOrigin = false; try { sameOrigin = new URL(urlStr, location.href).origin === new URL(API).origin; } catch (_) {}
    if (sameOrigin) {
      await tokenReady;
      const headers = new Headers(init.headers || (typeof input !== 'string' && input?.headers) || {});
      if (!headers.has('X-Lumo-Client')) headers.set('X-Lumo-Client', 'lumo-desktop-v1');
      if (sessionToken && !headers.has('Authorization') && !urlStr.includes('/auth/google/start') && !urlStr.includes('/auth/poll')) {
        headers.set('Authorization', `Bearer ${sessionToken}`);
      }
      const res = await origFetch(input, { ...init, headers });
      if (res.status === 401 && !urlStr.includes('/auth/')) {
        const now = Date.now();
        if (now - lastAuthWarnAt > 35000) {
          lastAuthWarnAt = now;
          notify('Entre na sua Conta Lumo (Configurações) para acessar este recurso.', 3800);
        }
      }
      return res;
    }
    return origFetch(input, init);
  };

  const esc = (s) => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  function notify(txt, ms = 3200) {
    if (typeof say === 'function') say(txt, ms, true);
  }

  function getAuthHeaders(extra = {}) {
    const h = { 'X-Lumo-Client': 'lumo-desktop-v1', ...extra };
    if (sessionToken) h['Authorization'] = `Bearer ${sessionToken}`;
    return h;
  }

  async function readVaultToken() {
    if (typeof invoke !== 'function') return '';
    try {
      const tok = await invoke('get_session_token');
      return typeof tok === 'string' ? tok.trim() : '';
    } catch (_) {
      return '';
    }
  }

  async function writeVaultToken(token) {
    sessionToken = String(token || '').trim();
    if (typeof invoke === 'function') {
      try {
        if (sessionToken) await invoke('save_session_token', { token: sessionToken });
        else await invoke('clear_session_token');
      } catch (e) {
        notify('Aviso: falha ao gravar sessão no Cofre do Windows (' + String(e) + ')', 3600);
      }
    }
  }

  function applyAccountToLocalProfile(acc) {
    if (!acc || !acc.uid) return;
    const prevUid = localStorage.getItem('lumo_ping_uid') || '';
    localStorage.setItem('lumo_ping_uid', acc.uid);
    if (acc.tag) localStorage.setItem('lumo_ping_tag', acc.tag);

    const curName = (localStorage.getItem('lumo_username') || '').trim();
    if (!curName && acc.name) {
      localStorage.setItem('lumo_username', acc.name);
      if (typeof userName !== 'undefined') userName = acc.name;
      if (typeof updateGreetingUI === 'function') updateGreetingUI();
    }

    window.dispatchEvent(new CustomEvent('lumo-account-changed', { detail: { uid: acc.uid, tag: acc.tag || '' } }));
    if (prevUid !== acc.uid || acc.tag) {
      setTimeout(() => window.LumoFriends?.syncProfile?.(), 200);
    }
  }

  async function validateCurrentSession() {
    sessionToken = await readVaultToken();
    if (!sessionToken) {
      account = null;
      renderAccountCard();
      return false;
    }
    try {
      const res = await origFetch(`${API}/auth/me`, {
        headers: getAuthHeaders(),
        signal: AbortSignal.timeout(9000)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok && data.account) {
        account = data.account;
        applyAccountToLocalProfile(account);
        renderAccountCard();
        return true;
      }
      if (res.status === 401) {
        await writeVaultToken('');
        account = null;
        renderAccountCard();
      }
    } catch (_) {}
    renderAccountCard();
    return false;
  }

  async function startGoogleLogin() {
    if (polling) {
      clearInterval(pollTimer);
      polling = false;
      renderAccountCard();
      return;
    }

    const legacyUid = localStorage.getItem('lumo_ping_uid') || '';
    const displayName = (localStorage.getItem('lumo_username') || (typeof userName !== 'undefined' ? userName : '') || '').trim();

    try {
      const res = await origFetch(`${API}/auth/google/start`, {
        method: 'POST',
        headers: CLIENT_HDR,
        body: JSON.stringify({ legacy_uid: legacyUid, display_name: displayName }),
        signal: AbortSignal.timeout(10000)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok || !/^https:\/\//i.test(data.url || '') || !data.state) {
        notify(data.error || 'Erro ao iniciar Login Google (confira o /auth/* e os Secrets no Worker).', 4200);
        return;
      }

      if (typeof invoke === 'function') {
        await invoke('open_external_url', { url: data.url }).catch(() => window.open(data.url, '_blank', 'noopener'));
      } else {
        window.open(data.url, '_blank', 'noopener');
      }

      polling = true;
      renderAccountCard();
      notify('Conclua o login na aba do Google que abriu no navegador!', 4000);

      const state = data.state;
      let tries = 0;
      clearInterval(pollTimer);
      pollTimer = setInterval(async () => {
        tries++;
        if (tries > 60) {
          clearInterval(pollTimer);
          polling = false;
          renderAccountCard();
          notify('Tempo limite do Login Google atingido. Tente novamente.', 3200);
          return;
        }
        try {
          const pr = await origFetch(`${API}/auth/poll?state=${encodeURIComponent(state)}`, {
            headers: { 'X-Lumo-Client': 'lumo-desktop-v1' },
            signal: AbortSignal.timeout(7000)
          });
          const pd = await pr.json().catch(() => ({}));
          if (pd.ok && pd.token && pd.account) {
            clearInterval(pollTimer);
            polling = false;
            await writeVaultToken(pd.token);
            account = pd.account;
            applyAccountToLocalProfile(account);
            renderAccountCard();
            if (typeof hopPill === 'function') hopPill();
            if (typeof playChirp === 'function') playChirp(580, 920, 0.22);
            notify(
              pd.migrated
                ? `Conta Lumo ativa! Sua Tag e amigos foram migrados e protegidos no cofre do Windows.`
                : `Bem-vindo(a), ${account.name}! Conta Lumo sincronizada com segurança.`,
              4200
            );
          }
        } catch (_) {}
      }, 2000);
    } catch (_) {
      notify('Sem conexão com o servidor do Lumo para iniciar o login.', 3200);
    }
  }

  async function logout(allDevices = false) {
    clearInterval(pollTimer);
    polling = false;
    if (sessionToken) {
      try {
        await origFetch(`${API}/auth/logout`, {
          method: 'POST',
          headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ all_devices: Boolean(allDevices) }),
          signal: AbortSignal.timeout(7000)
        });
      } catch (_) {}
    }
    await writeVaultToken('');
    account = null;
    renderAccountCard();
    window.dispatchEvent(new CustomEvent('lumo-account-changed', { detail: { loggedOut: true } }));
    notify(allDevices ? 'Sessão encerrada em todos os dispositivos!' : 'Você saiu da Conta Lumo neste PC.', 2800);
  }

  async function deleteAccount(confirmText) {
    if (String(confirmText || '').trim().toUpperCase() !== 'EXCLUIR') {
      notify('Digite EXCLUIR em maiúsculas para confirmar.', 2800);
      return;
    }
    if (!sessionToken) return;
    try {
      const res = await origFetch(`${API}/auth/delete-account`, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ confirm: 'EXCLUIR' }),
        signal: AbortSignal.timeout(10000)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        notify(data.error || 'Não foi possível excluir a conta.', 3400);
        return;
      }
      await writeVaultToken('');
      account = null;
      const purgeExact = ['lumo_ping_tag', 'lumo_ping_uid', 'lumo_ping_room', 'lumo_ping_recents', 'lumo_dm_read_map'];
      purgeExact.forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} });
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && k.startsWith('lumo_dm_hist_')) localStorage.removeItem(k);
        }
      } catch (_) {}
      window.dispatchEvent(new CustomEvent('lumo-account-changed', { detail: { deleted: true } }));
      renderAccountCard();
      notify('Conta Lumo e dados vinculados excluídos definitivamente.', 3800);
    } catch (_) {
      notify('Erro de rede ao excluir conta.', 3000);
    }
  }

  function renderAccountCard() {
    const viewCfg = document.getElementById('view-config');
    if (!viewCfg) return;

    let card = document.getElementById('cfg-lumo-account-card');
    if (!card) {
      card = document.createElement('div');
      card.className = 'card la-card';
      card.id = 'cfg-lumo-account-card';
      viewCfg.prepend(card);
    }

    if (account) {
      const init = (account.name || 'L').trim().charAt(0).toUpperCase();
      const safeAvatar = /^https:\/\/\S+$/i.test(account.avatar || '') ? account.avatar : '';
      const avHtml = safeAvatar
        ? `<img class="la-avatar" src="${esc(safeAvatar)}" alt="${esc(account.name)}" referrerpolicy="no-referrer" />`
        : `<div class="la-avatar">${esc(init)}</div>`;
      const tag = account.tag || localStorage.getItem('lumo_ping_tag') || '';

      card.innerHTML = `
        <div class="la-head">
          <div class="label-xs" style="margin:0;">Conta Lumo</div>
          <span class="la-shield">Cofre Windows OK</span>
        </div>
        <div class="la-profile">
          ${avHtml}
          <div class="la-info">
            <div class="la-name">${esc(account.name)}</div>
            <div class="la-email">${esc(account.email)}</div>
            ${tag ? `<span class="la-tag-pill">${esc(tag)}</span>` : ''}
          </div>
        </div>
        <div class="la-actions">
          <button type="button" class="btn-ghost" id="la-logout-btn" style="padding:5px 9px; font-size:10.4px;">Sair</button>
          <button type="button" class="btn-ghost" id="la-logout-all-btn" style="padding:5px 9px; font-size:10.4px;">Sair de todos PCs</button>
          <button type="button" class="la-btn-danger" id="la-del-toggle-btn" style="margin-left:auto;">Excluir conta</button>
        </div>
        <div class="la-danger-box" id="la-danger-box">
          <div style="font-size:10px; color:#fca5a5; line-height:1.35;">Isso apaga sua Conta Lumo, lista de amigos e histórico no servidor. Digite <strong>EXCLUIR</strong> abaixo:</div>
          <div class="inline-form">
            <input type="text" id="la-del-input" placeholder="EXCLUIR" maxlength="10" />
            <button type="button" class="la-btn-danger" id="la-del-confirm-btn">Confirmar</button>
          </div>
        </div>
      `;

      card.querySelector('#la-logout-btn').addEventListener('click', () => logout(false));
      card.querySelector('#la-logout-all-btn').addEventListener('click', () => logout(true));
      card.querySelector('#la-del-toggle-btn').addEventListener('click', () => {
        card.querySelector('#la-danger-box').classList.toggle('open');
      });
      card.querySelector('#la-del-confirm-btn').addEventListener('click', () => {
        deleteAccount(card.querySelector('#la-del-input').value);
      });
    } else {
      card.innerHTML = `
        <div class="la-head">
          <div class="label-xs" style="margin:0;">Conta Lumo</div>
          <span class="la-shield off">Não conectado</span>
        </div>
        <div class="la-desc">
          Proteja sua <strong>Lumo Tag</strong>, amigos e salas com sessão assinada salva no Cofre nativo do Windows. Sua tag atual é migrada automaticamente no 1º login.
        </div>
        <button type="button" class="la-google-btn" id="la-google-btn">
          ${polling ? 'Aguardando Google no navegador... (Cancelar)' : 'Entrar com Google'}
        </button>
      `;
      card.querySelector('#la-google-btn').addEventListener('click', startGoogleLogin);
    }

    const privRow = document.createElement('div');
    privRow.style.cssText = 'display:flex; justify-content:flex-end; margin-top:2px;';
    privRow.innerHTML = '<button type="button" style="background:none;border:none;padding:0;color:var(--muted);font-size:9.6px;cursor:pointer;text-decoration:underline;">Política de Privacidade</button>';
    privRow.querySelector('button').addEventListener('click', () => {
      const u = 'https://vitorsilva010.github.io/Lumo/privacidade.html';
      if (typeof invoke === 'function') invoke('open_external_url', { url: u }).catch(() => window.open(u, '_blank', 'noopener'));
      else window.open(u, '_blank', 'noopener');
    });
    card.appendChild(privRow);
  }

  renderAccountCard();
  readVaultToken().then((tok) => {
    sessionToken = tok;
    resolveTokenReady(tok);
    validateCurrentSession();
  });

  window.LumoAccount = {
    isLoggedIn: () => Boolean(sessionToken && account),
    getAccount: () => account,
    getAuthHeaders,
    startGoogleLogin,
    logout,
    validateCurrentSession
  };
})();
