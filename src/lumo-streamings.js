// === LUMO VIDEO v4.2 — PRATELEIRA MEUS STREAMINGS (MULTI-WEBVIEW COM DRM) ===
(function initLumoStreamings() {
  const invoke = window.__TAURI__?.core?.invoke;
  const STREAMINGS = [
    { id: 'netflix', name: 'Netflix', sub: 'DRM Nativo', abbr: 'N', bg: '#e50914', url: 'https://www.netflix.com', host: 'netflix.com' },
    { id: 'max', name: 'Max', sub: 'HBO & Séries', abbr: 'M', bg: '#2563eb', url: 'https://play.max.com', host: 'max.com' },
    { id: 'disney', name: 'Disney+', sub: 'Disney & Marvel', abbr: 'D+', bg: '#1d4ed8', url: 'https://www.disneyplus.com', host: 'disneyplus.com' },
    { id: 'prime', name: 'Prime Video', sub: 'Amazon', abbr: 'P', bg: '#0284c7', url: 'https://www.primevideo.com', host: 'primevideo.com' },
    { id: 'crunchyroll', name: 'Crunchyroll', sub: 'Animes', abbr: 'CR', bg: '#f97316', url: 'https://www.crunchyroll.com', host: 'crunchyroll.com' },
    { id: 'globoplay', name: 'Globoplay', sub: 'Ao vivo & VOD', abbr: 'G', bg: '#dc2626', url: 'https://globoplay.globo.com', host: 'globoplay.globo.com' },
    { id: 'youtube', name: 'YouTube', sub: 'Vídeos & Lives', abbr: 'YT', bg: '#ef4444', url: 'https://www.youtube.com', host: 'youtube.com' },
    { id: 'twitch', name: 'Twitch', sub: 'Streams', abbr: 'TW', bg: '#9333ea', url: 'https://www.twitch.tv', host: 'twitch.tv' }
  ];

  window.isLumoStreamingUrl = function isLumoStreamingUrl(url) {
    let host = '';
    try { host = new URL(String(url || '')).hostname.toLowerCase(); } catch (_) { return null; }
    return STREAMINGS.find((s) => host === s.host || host.endsWith('.' + s.host)) || null;
  };

  const SEARCH_URLS = {
    netflix: 'https://www.netflix.com/search?q=',
    max: 'https://play.max.com/search?q=',
    disney: 'https://www.disneyplus.com/search?q=',
    prime: 'https://www.primevideo.com/search/ref=atv_nb_sr?phrase=',
    crunchyroll: 'https://www.crunchyroll.com/search?q=',
    globoplay: 'https://globoplay.globo.com/busca/?q=',
    youtube: 'https://www.youtube.com/results?search_query=',
    twitch: 'https://www.twitch.tv/search?term='
  };
  window.lumoStreamingSearch = function lumoStreamingSearch(serviceId, query) {
    const s = STREAMINGS.find((x) => x.id === serviceId);
    if (!s || !query) return;
    window.openLumoStreaming((SEARCH_URLS[serviceId] || s.url) + encodeURIComponent(query), s.name);
  };

  let streamOpenSeq = 0;
  window.openLumoStreaming = async function openLumoStreaming(url, title, forceCollapsed) {
    url = String(url || '').trim();
    if (!/^https:\/\//i.test(url)) return; // streaming só abre https (igual ao nativo); não salva link inválido como último
    try { localStorage.setItem('lumo_stream_last', JSON.stringify({ url, title: title || 'Streaming', at: Date.now() })); } catch (_) {}
    const collapsed = typeof forceCollapsed === 'boolean'
      ? forceCollapsed
      : localStorage.getItem('lumo_stream_start_collapsed') === '1';
    if (!invoke) {
      window.open(url, '_blank', 'noopener');
      return;
    }
    const mySeq = ++streamOpenSeq;
    let fellBack = false;
    let raceTimer = 0;
    if (typeof say === 'function') say(`Abrindo ${title || 'streaming'} no Lumo...`, 4000, true);
    // Se a janela interna travar (Promise pendurada), o timeout aciona o
    // fallback; só fecha se caiu no fallback (nunca fecha uma janela mais nova).
    const internal = invoke('open_lumo_stream_window', { url, title: title || 'Streaming', collapsed })
      .then(async () => {
        if (fellBack && mySeq === streamOpenSeq) {
          try { await invoke('close_lumo_stream_window'); } catch (_) {}
          return;
        }
        if (mySeq !== streamOpenSeq) return;
        if (typeof hopPill === 'function') hopPill();
        if (typeof say === 'function') say(`Abrindo ${title || 'Lumo Video'} com DRM!`, 2400, true);
      });
    internal.catch(() => {});
    try {
      await Promise.race([
        internal,
        new Promise((_, reject) => { raceTimer = setTimeout(() => reject(new Error('timeout')), 15000); })
      ]);
    } catch (err) {
      if (mySeq !== streamOpenSeq) return;
      fellBack = true;
      try { await invoke('open_external_url', { url }); if (typeof say === 'function') say(`Janela interna falhou (${String(err && err.message || err).slice(0, 120)}). Abrindo no navegador.`, 7000, true); }
      catch (_) {
        const win = window.open(url, '_blank', 'noopener');
        if (!win && typeof say === 'function') say('Erro ao abrir Lumo Video: ' + err, 4200, true);
      }
    } finally {
      clearTimeout(raceTimer);
    }
  };

  function findVideoViewContainer() {
    const direct = document.getElementById('view-video')
      || document.getElementById('view-lumo-video')
      || document.getElementById('view-watch-party')
      || document.getElementById('view-cinema');
    if (direct) return direct;
    const views = Array.from(document.querySelectorAll('.view'));
    return views.find((v) => /watch\s*party|lumo\s*v[ií]deo/i.test(v.textContent || '') && v.id !== 'view-resumo') || null;
  }

  function mountShelf() {
    if (document.getElementById('lv-streamings-shelf')) return true;
    const container = findVideoViewContainer();
    if (!container) return false;

    const startCollapsed = localStorage.getItem('lumo_stream_start_collapsed') === '1';
    const card = document.createElement('div');
    card.id = 'lv-streamings-shelf';
    card.className = 'lv-shelf-card';
    card.innerHTML = `
      <div class="lv-shelf-head">
        <span class="lv-shelf-title">Meus Streamings · DRM Nativo</span>
        <label class="lv-shelf-opt" title="Abre ocupando a janela toda com a barra de chat recolhida">
          <input type="checkbox" id="lv-start-collapsed" ${startCollapsed ? 'checked' : ''} />
          Barra recolhida
        </label>
      </div>
      <div style="display:flex;gap:6px;margin:8px 0;flex-wrap:wrap;align-items:center;">
        <input type="text" id="lv-search-input" placeholder="Buscar filme ou série..." style="flex:1 1 130px;min-width:0;" />
        <select id="lv-search-service" style="flex:0 1 auto;min-width:90px;">${STREAMINGS.map((s) => `<option value="${s.id}">${s.name}</option>`).join('')}</select>
        <button type="button" class="lv-stream-btn" id="lv-search-btn">Buscar</button>
        <button type="button" class="lv-stream-btn" id="lv-continue-btn">Continuar</button>
      </div>
      <div class="lv-shelf-grid">
        ${STREAMINGS.map((s) => `
          <button type="button" class="lv-stream-btn" data-url="${s.url}" data-name="${s.name}">
            <span class="lv-stream-badge" style="background:${s.bg};">${s.abbr}</span>
            <span class="lv-stream-meta">
              <div class="lv-stream-name">${s.name}</div>
              <div class="lv-stream-sub">${s.sub}</div>
            </span>
          </button>
        `).join('')}
      </div>
    `;

    const shell = container.querySelector('.lv-shell') || container;
    const firstCard = shell.querySelector('.card, .lv-card, .subtabs');
    if (firstCard && firstCard.parentNode) firstCard.parentNode.insertBefore(card, firstCard);
    else shell.prepend(card);

    card.querySelector('#lv-start-collapsed')?.addEventListener('change', (ev) => {
      localStorage.setItem('lumo_stream_start_collapsed', ev.target.checked ? '1' : '0');
    });

    card.querySelector('#lv-search-btn')?.addEventListener('click', () => {
      const q = card.querySelector('#lv-search-input')?.value?.trim();
      const svc = card.querySelector('#lv-search-service')?.value;
      if (q) window.lumoStreamingSearch(svc, q);
    });
    card.querySelector('#lv-continue-btn')?.addEventListener('click', () => {
      try {
        const last = JSON.parse(localStorage.getItem('lumo_stream_last') || 'null');
        if (last?.url) window.openLumoStreaming(last.url, last.title);
        else if (typeof say === 'function') say('Nenhum streaming aberto ainda.', 2400, true);
      } catch (_) {}
    });
    card.querySelector('#lv-search-input')?.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      card.querySelector('#lv-search-btn')?.click();
    });
    card.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.lv-stream-btn');
      // Buscar/Continuar têm handler próprio; só tiles (com data-url) abrem aqui.
      if (!btn || !btn.dataset.url) return;
      window.openLumoStreaming(btn.dataset.url, btn.dataset.name);
    });
    return true;
  }

  let obs = null;
  function onDocClick() {
    setTimeout(() => {
      if (mountShelf()) stopWatching();
    }, 80);
  }
  function stopWatching() {
    if (obs) { obs.disconnect(); obs = null; }
    document.removeEventListener('click', onDocClick);
  }
  if (!mountShelf()) {
    obs = new MutationObserver(() => {
      if (mountShelf()) stopWatching();
    });
    obs.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('click', onDocClick, { passive: true });
  }
})();
