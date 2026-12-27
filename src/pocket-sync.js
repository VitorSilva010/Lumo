// === LUMO v2.8.0 — BOLSO NUVEM SINCRONIZADO (CELULAR <-> WINDOWS) ===
(function initCloudPocket() {
  const POCKET_API = (typeof API_BASE !== 'undefined' ? API_BASE : 'https://lumo-ai.sivavieiravitor.workers.dev') + '/pocket';
  let items = [];
  let knownIds = new Set();
  let initialized = false;
  let busy = false;

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtBytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / (1024 * 1024)).toFixed(2) + ' MB';
  }
  function getToken() {
    if (typeof syncToken !== 'undefined' && syncToken) return String(syncToken).toUpperCase();
    return (localStorage.getItem('lumo_sync_token') || '').toUpperCase();
  }
  function isSyncOn() {
    if (typeof mobileSyncEnabled !== 'undefined') return Boolean(mobileSyncEnabled);
    return localStorage.getItem('lumo_mobile_sync') === 'true';
  }

  // Controle fluido das abas Bandeja / Bolso Nuvem + feedback visual de arraste
  window.switchBolsoTab = function (tab) {
    const next = tab === 'cloud' ? 'cloud' : 'local';
    const seg = document.getElementById('bolso-tabs');
    if (seg) {
      seg.dataset.active = next;
      seg.querySelectorAll('.bolso-seg-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.btab === next);
      });
    }
    const pLocal = document.getElementById('bolso-pane-local');
    const pCloud = document.getElementById('bolso-pane-cloud');
    if (pLocal) pLocal.classList.toggle('active', next === 'local');
    if (pCloud) pCloud.classList.toggle('active', next === 'cloud');
    if (next === 'cloud' && typeof refreshCloudPocket === 'function') refreshCloudPocket(false);
  };

  const dz = document.getElementById('drop-zone');
  if (dz && !dz.dataset.dragFxBound) {
    dz.dataset.dragFxBound = '1';
    dz.addEventListener('dragenter', () => dz.classList.add('is-over'));
    dz.addEventListener('dragover', () => dz.classList.add('is-over'));
    dz.addEventListener('dragleave', () => dz.classList.remove('is-over'));
    dz.addEventListener('drop', () => {
      dz.classList.remove('is-over');
      dz.classList.add('is-dropped');
      setTimeout(() => dz.classList.remove('is-dropped'), 420);
    });
  }

  // Injeta Bolso Nuvem dentro da aba dedicada (#cloud-pocket-slot)
  const cloudSlot = document.getElementById('cloud-pocket-slot') || document.getElementById('view-bolso');
  if (cloudSlot && !document.getElementById('cloud-pocket-card')) {
    cloudSlot.insertAdjacentHTML(
      'afterbegin',
      `<div class="cloud-pocket-card" id="cloud-pocket-card">
        <div class="cp-head">
          <div class="cp-head-text">
            <span class="cp-title">Celular ↔ PC</span>
            <span class="cp-sub" id="cp-status-sub">Sincronia instantânea</span>
          </div>
          <button type="button" class="cp-refresh" id="cp-refresh-btn" title="Atualizar" onclick="this.classList.add('spin'); setTimeout(() => this.classList.remove('spin'), 520); refreshCloudPocket(true)">
            <svg class="ic ic-xs" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg>
          </button>
        </div>
        <div class="cp-actions">
          <button type="button" class="cp-btn primary" onclick="pushClipboardToCloudPocket()">
            <svg class="ic ic-xs" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            <span>Enviar Ctrl+C</span>
          </button>
          <label class="cp-btn">
            <svg class="ic ic-xs" viewBox="0 0 24 24"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
            <span>Enviar Arquivo</span>
            <input type="file" id="cp-file-input" style="display:none;" onchange="pushFileToCloudPocket(this)" />
          </label>
        </div>
        <div class="cp-list" id="cp-list">
          <div class="bolso-empty"><div class="bolso-empty-sub">Carregando Bolso Nuvem...</div></div>
        </div>
      </div>`
    );
  }

  function renderList() {
    const list = document.getElementById('cp-list');
    const dot = document.getElementById('bolso-cloud-dot');
    const cnt = document.getElementById('bolso-cnt-cloud');
    const sub = document.getElementById('cp-status-sub');
    const token = getToken();
    const online = Boolean(token && isSyncOn());

    if (dot) dot.classList.toggle('on', online);
    if (cnt) {
      cnt.textContent = String(items.length);
      cnt.hidden = !online || items.length === 0;
    }
    if (sub) {
      sub.textContent = online
        ? (items.length ? `${items.length} item(ns) sincronizado(s)` : 'Conectado · pronto para receber')
        : 'Pareamento desativado';
    }
    if (!list) return;

    let listHtml;
    if (!online) {
      listHtml = `<div class="bolso-empty">
        <div class="bolso-empty-title">Conecte seu celular</div>
        <div class="bolso-empty-sub">Abra o ícone de <strong>Celular</strong> no topo para parear o Lumo Mobile e trocar arquivos ou Ctrl+C em segundos.</div>
      </div>`;
    } else if (!items.length) {
      listHtml = `<div class="bolso-empty">
        <div class="bolso-empty-title">Bolso Nuvem vazio</div>
        <div class="bolso-empty-sub">Envie um Ctrl+C ou arquivo acima, ou compartilhe direto pelo Lumo Mobile.</div>
      </div>`;
    } else {

    const icPhone = '<svg class="ic ic-xs" viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>';
    const icPc = '<svg class="ic ic-xs" viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>';
    const icClose = '<svg class="ic ic-xs" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

    listHtml = items.map((it, idx) => {
      const isMob = it.source === 'mobile';
      const srcTag = isMob ? 'Celular' : 'PC';
      const safeId = Number(it.id) || 0;
      const primaryBtn = it.kind === 'file'
        ? `<button type="button" class="cp-mini primary" onclick="downloadCloudPocketItem(${safeId})">Baixar</button>`
        : (it.kind === 'url'
            ? `<button type="button" class="cp-mini primary" onclick="openCloudPocketItem(${safeId})">Abrir</button>`
            : `<button type="button" class="cp-mini primary" onclick="copyCloudPocketItem(${safeId})">Copiar</button>`);
      return `<div class="cp-item" style="--stagger:${Math.min(idx, 6)}">
        <div class="cp-ico ${isMob ? 'mob' : ''}">${isMob ? icPhone : icPc}</div>
        <div class="cp-info">
          <div class="cp-name" title="${esc(it.name)}">${esc(it.name)}</div>
          <div class="cp-meta"><span class="bolso-kind">${srcTag}</span><span>${fmtBytes(it.size || 0)}</span></div>
        </div>
        <div class="cp-mini-row">
          ${primaryBtn}
          <button type="button" class="bolso-del" title="Apagar" onclick="deleteCloudPocketItem(${safeId})">${icClose}</button>
        </div>
      </div>`;
    }).join('');
    }

    // Polling de 9s sem mudança não recria a lista (preserva rolagem e foco nos botões).
    if (list._lumoHtml === listHtml) return;
    const prevScrollTop = list.scrollTop;
    const focusables = list.querySelectorAll('button, a, input, [tabindex]');
    const focusIdx = Array.prototype.indexOf.call(focusables, document.activeElement);
    list._lumoHtml = listHtml;
    list.innerHTML = listHtml;
    list.scrollTop = prevScrollTop;
    if (focusIdx >= 0) list.querySelectorAll('button, a, input, [tabindex]')[focusIdx]?.focus();
  }

    async function refreshCloudPocket(manual = false) {
    const token = getToken();
    if (!token || !isSyncOn() || busy) { renderList(); return; }
    busy = true;
    try {
      const res = await fetch(POCKET_API, { headers: { 'x-lumo-pair': token } });
      if (!res.ok) return;
      const data = await res.json();
      const next = Array.isArray(data.items) ? data.items : [];
      if (initialized) {
        const brandNew = next.find((it) => !knownIds.has(it.id) && it.source === 'mobile');
        if (brandNew) {
          if (typeof hopPill === 'function') hopPill();
          if (typeof playChirp === 'function') playChirp(560, 860, 0.15);
          if (typeof say === 'function') say(`📱 Chegou no Bolso: ${brandNew.name}`, 4200, true);
        }
      }
      knownIds = new Set(next.map((x) => x.id));
      items = next;
      initialized = true;
      renderList();
      if (manual && typeof say === 'function') say('Bolso Nuvem atualizado!', 1800, true);
    } catch (_) {} finally { busy = false; }
  }

  async function pushClipboardToCloudPocket() {
    const token = getToken();
    if (!token) { if (typeof say === 'function') say('Ative o Pareamento Mobile no topo primeiro!', 2600, true); return; }
    if (!isSyncOn() && typeof toggleMobileSync === 'function') toggleMobileSync(true);
    let txt = '';
    if (typeof invoke === 'function') txt = (await invoke('get_clipboard_text').catch(() => '')) || '';
    if (!txt && navigator.clipboard) txt = (await navigator.clipboard.readText().catch(() => '')) || '';
    txt = txt.trim();
    if (!txt) { if (typeof say === 'function') say('Nenhum texto no Ctrl+C para enviar.', 2200, true); return; }
    const isUrl = /^https?:\/\/\S+$/i.test(txt);
    const res = await fetch(POCKET_API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Lumo-Client': 'lumo-desktop-v1' },
      body: JSON.stringify({
        token,
        source: 'pc',
        kind: isUrl ? 'url' : 'text',
        name: isUrl ? txt.replace(/^https?:\/\//i, '').slice(0, 48) : 'Ctrl+C do PC',
        mime: 'text/plain',
        content: txt,
        size: txt.length
      })
    }).catch(() => null);
    if (res && res.ok) {
      if (typeof hopPill === 'function') hopPill();
      if (typeof playChirp === 'function') playChirp(540, 820, 0.14);
      if (typeof say === 'function') say('Enviado pro Bolso do celular!', 2200, true);
      refreshCloudPocket(false);
    }
  }

  function pushFileToCloudPocket(input) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const token = getToken();
    if (!token) { if (typeof say === 'function') say('Ative o Pareamento Mobile no topo primeiro!', 2600, true); return; }
    if (!isSyncOn() && typeof toggleMobileSync === 'function') toggleMobileSync(true);
    if (file.size > 1.5 * 1024 * 1024) {
      if (typeof say === 'function') say('Limite do Bolso Nuvem: 1,5 MB.', 2600, true);
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await fetch(POCKET_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Lumo-Client': 'lumo-desktop-v1' },
        body: JSON.stringify({
          token,
          source: 'pc',
          kind: 'file',
          name: file.name,
          mime: file.type || 'application/octet-stream',
          content: String(reader.result || ''),
          size: file.size
        })
      }).catch(() => null);
      if (res && res.ok) {
        if (typeof hopPill === 'function') hopPill();
        if (typeof say === 'function') say(`Arquivo "${file.name}" enviado pro celular!`, 2600, true);
        refreshCloudPocket(false);
      }
    };
    reader.readAsDataURL(file);
  }

  function copyCloudPocketItem(id) {
    const it = items.find((x) => x.id === id);
    if (!it) return;
    if (typeof invoke === 'function') invoke('set_clipboard_text', { text: it.content }).catch(() => {});
    navigator.clipboard?.writeText(it.content).catch(() => {});
    if (typeof say === 'function') say('Copiado pro Ctrl+C!', 1800, true);
  }
  function openCloudPocketItem(id) {
    const it = items.find((x) => x.id === id);
    if (!it) return;
    // Conteúdo vem do aparelho pareado: só abre http(s), inclusive no fallback
    // (antes, se o nativo recusava a URL, o window.open abria mesmo assim).
    const url = String(it.content || '').trim();
    if (!/^https?:\/\/\S+$/i.test(url)) {
      if (typeof say === 'function') say('Esse link do Bolso não é um endereço web válido.', 2800, true);
      return;
    }
    if (typeof invoke === 'function') invoke('open_external_url', { url }).catch(() => window.open(url, '_blank', 'noopener'));
    else window.open(url, '_blank', 'noopener');
  }
  async function downloadCloudPocketItem(id) {
    const it = items.find((x) => x.id === id);
    if (!it) return;
    const href = String(it.content || '').trim();
    const safeName = String(it.name || 'arquivo').replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_').slice(0, 120) || 'arquivo';
    if (/^https?:\/\/\S+$/i.test(href)) {
      if (typeof invoke === 'function') invoke('open_external_url', { url: href }).catch(() => window.open(href, '_blank', 'noopener,noreferrer'));
      else window.open(href, '_blank', 'noopener,noreferrer');
      return;
    }
    if (/^data:/i.test(href)) {
      try {
        const res = await fetch(href);
        const buf = await res.arrayBuffer();
        const blobUrl = URL.createObjectURL(new Blob([buf], { type: 'application/octet-stream' }));
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = safeName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
        return;
      } catch (_) {}
    }
    if (/^blob:/i.test(href)) {
      const a = document.createElement('a');
      a.href = href;
      a.download = safeName;
      a.click();
      return;
    }
    if (typeof say === 'function') say('Esse arquivo do Bolso não pôde ser baixado com segurança.', 2800, true);
  }
  async function deleteCloudPocketItem(id) {
    const token = getToken();
    if (!token) return;
    await fetch(`${POCKET_API}?id=${id}`, { method: 'DELETE', headers: { 'x-lumo-pair': token } }).catch(() => {});
    items = items.filter((x) => x.id !== id);
    renderList();
  }

  window.refreshCloudPocket = refreshCloudPocket;
  window.pushClipboardToCloudPocket = pushClipboardToCloudPocket;
  window.pushFileToCloudPocket = pushFileToCloudPocket;
  window.copyCloudPocketItem = copyCloudPocketItem;
  window.openCloudPocketItem = openCloudPocketItem;
  window.downloadCloudPocketItem = downloadCloudPocketItem;
  window.deleteCloudPocketItem = deleteCloudPocketItem;

  renderList();
  setTimeout(() => refreshCloudPocket(false), 2500);
  setInterval(() => {
    if (typeof isShuttingDown !== 'undefined' && isShuttingDown) return;
    refreshCloudPocket(false);
  }, 9000);
})();
