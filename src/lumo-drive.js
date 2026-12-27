// === LUMO DRIVE: biblioteca musical da conta própria do usuário ===
(function initLumoDrive() {
  const API = typeof API_BASE !== 'undefined' ? API_BASE : 'https://lumo-ai.sivavieiravitor.workers.dev';
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  let audio = null;
  let currentBlobUrl = '';
  let playSeq = 0;
  let files = [];

  function stopDriveAudio() {
    playSeq++;
    if (audio) {
      try { audio.pause(); } catch (_) {}
      audio.src = '';
      audio = null;
    }
    if (currentBlobUrl) {
      URL.revokeObjectURL(currentBlobUrl);
      currentBlobUrl = '';
    }
  }

  function mount() {
    const view = document.getElementById('lm-music-pane') || document.getElementById('view-midia');
    if (!view || document.getElementById('lumo-drive-card')) return;
    const card = document.createElement('div');
    card.className = 'card';
    card.id = 'lumo-drive-card';
    card.innerHTML = `
      <div class="label-xs">Minha biblioteca no Google Drive</div>
      <div style="font-size:11px;color:var(--muted);margin:4px 0 8px;">Suas músicas, sua nuvem. Conecte seu Drive e toque os arquivos de áudio da sua conta, organizados por pasta.</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn-primary" id="ld-connect">Conectar Drive</button>
        <button type="button" class="btn-primary" id="ld-refresh">Atualizar lista</button>
        <button type="button" class="btn-primary" id="ld-stop">Parar</button>
        <button type="button" class="btn-primary" id="ld-share">Compartilhar lista</button>
      </div>
      <div id="ld-list" style="margin-top:8px;font-size:12px;"></div>`;
    view.appendChild(card);
    document.getElementById('ld-connect').onclick = connect;
    document.getElementById('ld-refresh').onclick = refresh;
    document.getElementById('ld-stop').onclick = stopDriveAudio;
    document.getElementById('ld-share').onclick = async () => {
      if (!files.length) { if (typeof say === 'function') say('Conecte o Drive e atualize a lista primeiro.', 2800, true); return; }
      const list = files.map((f) => f.name.replace(/\.[^.]+$/, '')).join('\n');
      try { await navigator.clipboard.writeText('Minha playlist no Lumo:\n' + list); if (typeof say === 'function') say('Lista copiada! Cole onde quiser compartilhar.', 3000, true); } catch (_) {}
    };
    const box = document.getElementById('ld-list');
    if (window.LumoAccount?.isLoggedIn && window.LumoAccount.isLoggedIn()) {
      refresh();
    } else if (box) {
      box.innerHTML = '<span style="color:var(--muted)">Toque em Atualizar lista após entrar na Conta Lumo.</span>';
    }
  }

  async function connect() {
    try {
      const r = await fetch(API + '/drive/start', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Lumo-Client': 'lumo-desktop-v1' }, body: '{}' });
      const d = await r.json().catch(() => ({}));
      if (!d.ok || !/^https:\/\//i.test(d.url || '')) { if (typeof say === 'function') say(d.error || 'Entre na Conta Lumo primeiro.', 3200, true); return; }
      const invoke = window.__TAURI__?.core?.invoke;
      if (invoke) await invoke('open_external_url', { url: d.url }).catch(() => window.open(d.url, '_blank', 'noopener'));
      else window.open(d.url, '_blank', 'noopener');
      if (typeof say === 'function') say('Autorize o Drive no navegador e depois toque em Atualizar lista.', 4200, true);
    } catch (_) {}
  }

  async function refresh() {
    const box = document.getElementById('ld-list');
    if (!box) return;
    try {
      const r = await fetch(API + '/drive/list', { headers: { 'X-Lumo-Client': 'lumo-desktop-v1' }, signal: AbortSignal.timeout(8000) });
      const d = await r.json().catch(() => ({}));
      if (!d.connected) { box.innerHTML = '<span style="color:var(--muted)">Drive ainda não conectado.</span>'; return; }
      files = Array.isArray(d.files) ? d.files : [];
      if (!files.length) { box.innerHTML = '<span style="color:var(--muted)">Nenhum arquivo de áudio encontrado no seu Drive. Envie músicas pra uma pasta e atualize.</span>'; return; }
      box.innerHTML = files.slice(0, 100).map((f, i) =>
        `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06)"><span>${esc(f.name.replace(/\.[^.]+$/, ''))}</span><button type="button" class="btn-primary" data-ld-play="${i}">Tocar</button></div>`
      ).join('');
      box.querySelectorAll('[data-ld-play]').forEach((b) => { b.onclick = () => play(files[Number(b.dataset.ldPlay)]); });
    } catch (_) { box.innerHTML = '<span style="color:var(--muted)">Não consegui falar com o servidor agora.</span>'; }
  }

  async function play(file) {
    if (!file) return;
    const mySeq = ++playSeq;
    try {
      if (typeof say === 'function') say('Carregando do seu Drive: ' + file.name, 2600, true);
      const r = await fetch(API + '/drive/stream?id=' + encodeURIComponent(file.id), { headers: { 'X-Lumo-Client': 'lumo-desktop-v1' } });
      if (!r.ok) throw new Error('stream');
      const blob = await r.blob();
      if (mySeq !== playSeq) return;
      stopDriveAudio();
      playSeq = mySeq;
      currentBlobUrl = URL.createObjectURL(blob);
      audio = new Audio(currentBlobUrl);
      audio.onended = () => {
        if (mySeq === playSeq) stopDriveAudio();
      };
      await audio.play();
    } catch (_) {
      if (mySeq === playSeq && typeof say === 'function') say('Não consegui tocar esse arquivo do Drive.', 3000, true);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
  window.LumoDrive = { refresh, connect, stop: stopDriveAudio };
})();
