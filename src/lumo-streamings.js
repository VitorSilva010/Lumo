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
    const low = String(url || '').toLowerCase();
    return STREAMINGS.find((s) => low.includes(s.host)) || null;
  };

  window.openLumoStreaming = async function openLumoStreaming(url, title, forceCollapsed) {
    const collapsed = typeof forceCollapsed === 'boolean'
      ? forceCollapsed
      : localStorage.getItem('lumo_stream_start_collapsed') === '1';
    if (!invoke) {
      window.open(url, '_blank', 'noopener');
      return;
    }
    try {
      await invoke('open_lumo_stream_window', { url, title: title || 'Streaming', collapsed });
      if (typeof hopPill === 'function') hopPill();
      if (typeof say === 'function') say(`Abrindo ${title || 'Lumo Video'} com DRM!`, 2400, true);
    } catch (err) {
      if (typeof say === 'function') say('Erro ao abrir Lumo Video: ' + err, 3200, true);
    }
  };

  function findVideoViewContainer() {
    const direct = document.getElementById('view-video')
      || document.getElementById('view-lumo-video')
      || document.getElementById('view-watch-party')
      || document.getElementById('view-cinema');
    if (direct) return direct;
    const views = Array.from(document.querySelectorAll('.view'));
    return views.find((v) => /watchs*party|lumos*v[ií]deo/i.test(v.textContent || '') && v.id !== 'view-resumo') || null;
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

    card.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.lv-stream-btn');
      if (!btn) return;
      window.openLumoStreaming(btn.dataset.url, btn.dataset.name);
    });
    return true;
  }

  mountShelf();
  const obs = new MutationObserver(() => { mountShelf(); });
  obs.observe(document.body, { childList: true, subtree: true });
  document.addEventListener('click', () => setTimeout(mountShelf, 80));
})();
