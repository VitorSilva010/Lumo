// === LUMO MOBILE v4.2.0 — ILHA DINÂMICA, HUB RESUMO, VÍDEO, MEMÓRIA IA & POLLING ECONÔMICO ===
(function initLumoMobileV42() {
  const STREAMINGS = [
    { id: 'netflix', name: 'Netflix', tag: 'Filmes & Séries', bg: '#e50914', abbr: 'N', url: 'https://www.netflix.com' },
    { id: 'max', name: 'Max', tag: 'HBO & Originais', bg: '#2563eb', abbr: 'M', url: 'https://play.max.com' },
    { id: 'disney', name: 'Disney+', tag: 'Disney, Marvel, Star', bg: '#1d4ed8', abbr: 'D+', url: 'https://www.disneyplus.com' },
    { id: 'prime', name: 'Prime Video', tag: 'Amazon Originals', bg: '#0284c7', abbr: 'P', url: 'https://www.primevideo.com' },
    { id: 'crunchyroll', name: 'Crunchyroll', tag: 'Animes', bg: '#f97316', abbr: 'CR', url: 'https://www.crunchyroll.com' },
    { id: 'globoplay', name: 'Globoplay', tag: 'Ao vivo & Séries', bg: '#dc2626', abbr: 'G', url: 'https://globoplay.globo.com' },
    { id: 'youtube', name: 'YouTube', tag: 'Vídeos & Lives', bg: '#ef4444', abbr: 'YT', url: 'https://www.youtube.com' },
    { id: 'twitch', name: 'Twitch', tag: 'Streams', bg: '#9333ea', abbr: 'TW', url: 'https://www.twitch.tv' }
  ];

  // --- 1. Ilha Dinâmica & Balão de Fala ---
  let speechTimer = 0;
  let islandTapTimer = 0;
  let lastTapAt = 0;

  window.lumoSay = function lumoSay(msg, ms = 2500) {
    const el = document.getElementById('lumo-speech');
    if (!el || !msg) return;
    el.textContent = String(msg).trim();
    el.classList.add('show');
    clearTimeout(speechTimer);
    speechTimer = setTimeout(() => el.classList.remove('show'), ms);
  };

  // Substitui toast padrão pelo balão saindo da cápsula
  window.toast = function toast(msg) {
    window.lumoSay(msg, 2400);
  };

  function setFaceMood(mood, resetMs = 0) {
    const face = document.getElementById('m-face');
    if (!face) return;
    face.classList.remove('blink', 'happy', 'love', 'thinking');
    if (mood) face.classList.add(mood);
    if (resetMs > 0) {
      setTimeout(() => {
        if (mood && face.classList.contains(mood)) face.classList.remove(mood);
      }, resetMs);
    }
  }

  window.hopMascot = function hopMascot() {
    const island = document.getElementById('lumo-island');
    if (!island) return;
    island.classList.remove('hop');
    void island.offsetWidth;
    island.classList.add('hop');
  };

  function spawnHearts(el) {
    const r = el.getBoundingClientRect();
    [-22, 0, 22].forEach((dx, i) => {
      const h = document.createElement('span');
      h.className = 'lumo-heart';
      h.textContent = '♥';
      h.style.left = (r.left + r.width / 2 + dx) + 'px';
      h.style.top = (r.top + 8) + 'px';
      h.style.animationDelay = (i * 80) + 'ms';
      document.body.appendChild(h);
      setTimeout(() => h.remove(), 1000);
    });
  }

  // Piscar natural (econômico — pausa em segundo plano)
  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    const face = document.getElementById('m-face');
    if (!face || face.classList.contains('thinking') || face.classList.contains('love')) return;
    face.classList.add('blink');
    setTimeout(() => face.classList.remove('blink'), 150);
  }, 4300);

  const islandEl = document.getElementById('lumo-island');
  if (islandEl) {
    islandEl.addEventListener('click', () => {
      const now = Date.now();
      if (now - lastTapAt < 340) {
        clearTimeout(islandTapTimer);
        lastTapAt = 0;
        window.hopMascot();
        setFaceMood('love', 2000);
        spawnHearts(islandEl);
        const nm = localStorage.getItem('lm_name') || '';
        window.lumoSay(nm ? `Valeu pelo carinho, ${nm}!` : 'Hehe, valeu pelo carinho!', 2200);
      } else {
        lastTapAt = now;
        islandTapTimer = setTimeout(() => {
          window.hopMascot();
          setFaceMood('happy', 1300);
          const tok = localStorage.getItem('lm_token');
          window.lumoSay(tok ? `Conectado ao PC (${tok})` : 'Toque em "Sem PC" para parear!', 2200);
        }, 260);
      }
    });
  }

  // Hook no setAiBusy para animar os olhos pensando
  const origSetAiBusy = window.setAiBusy;
  if (typeof origSetAiBusy === 'function') {
    window.setAiBusy = function wrappedSetAiBusy(busy) {
      origSetAiBusy(busy);
      const island = document.getElementById('lumo-island');
      if (island) island.classList.toggle('thinking', Boolean(busy));
      setFaceMood(busy ? 'thinking' : '');
    };
  }

  // Hook no sendCmd para acender o equalizador ao controlar mídia
  const origSendCmd = window.sendCmd;
  if (typeof origSendCmd === 'function') {
    window.sendCmd = async function wrappedSendCmd(action, value) {
      if (action === 'media') {
        const island = document.getElementById('lumo-island');
        if (island) {
          island.classList.add('media-active');
          clearTimeout(island._eqT);
          island._eqT = setTimeout(() => island.classList.remove('media-active'), 9000);
        }
        window.hopMascot();
      }
      return origSendCmd(action, value);
    };
  }

  // --- 2. Painel de Resumo (Saudação, Relógio, Quick AI e Badges) ---
  function updateResumoHeader() {
    const h = new Date().getHours();
    const greet = h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const nm = (localStorage.getItem('lm_name') || '').trim();
    const gEl = document.getElementById('resumo-greet');
    const cEl = document.getElementById('resumo-clock');
    const sEl = document.getElementById('resumo-sub');
    const pcTile = document.getElementById('hub-pc-desc');
    if (gEl) gEl.textContent = nm ? `${greet}, ${nm}` : `${greet}!`;
    if (cEl) cEl.textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const tok = localStorage.getItem('lm_token');
    if (sEl) sEl.textContent = tok ? `PC pareado · ${tok}` : 'Pronto no celular · Pareie com seu PC';
    if (pcTile) pcTile.textContent = tok ? `Pareado (${tok})` : 'Ctrl+C, Notas & Energia';
  }
  updateResumoHeader();
  setInterval(() => { if (document.visibilityState === 'visible') updateResumoHeader(); }, 15000);

  // Espelha badge de não lidas do Ping no Hub Tile
  const origUpdateBadges = window.updateAllPingBadges;
  if (typeof origUpdateBadges === 'function') {
    window.updateAllPingBadges = function wrappedBadges() {
      origUpdateBadges();
      const navB = document.getElementById('nav-ping-badge');
      const hubB = document.getElementById('hub-ping-badge');
      if (navB && hubB) {
        const n = parseInt(navB.textContent || '0', 10) || 0;
        hubB.textContent = n > 99 ? '99+' : String(n);
        hubB.classList.toggle('show', n > 0);
      }
    };
  }

  // Espelha o status ativo no botão de Ajustes no topo
  const origSwitchTab = window.switchTab;
  if (typeof origSwitchTab === 'function') {
    window.switchTab = function wrappedSwitchTab(id) {
      origSwitchTab(id);
      const cfgBtn = document.getElementById('top-cfg-btn');
      if (cfgBtn) cfgBtn.classList.toggle('active', id === 'cfg');
      if (id === 'resumo') updateResumoHeader();
      if (id === 'video') renderStreamingShelf();
    };
  }

  // Quick AI Dock do Resumo -> envia direto para a aba IA
  window.submitQuickAi = function submitQuickAi(e) {
    e.preventDefault();
    const qInp = document.getElementById('quick-ai-input');
    const text = (qInp?.value || '').trim();
    if (!text) return;
    qInp.value = '';
    window.switchTab('ia');
    const aiInp = document.getElementById('ai-input');
    if (aiInp) {
      aiInp.value = text;
      const form = aiInp.closest('form');
      if (form) form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
  };

  // --- 3. Memória Unificada na IA (igual Desktop v4.1.1) ---
  const AI_HIST_KEY = 'lm_ai_history_v1';
  let aiHistory = [];
  try {
    const saved = JSON.parse(localStorage.getItem(AI_HIST_KEY) || '[]');
    if (Array.isArray(saved)) aiHistory = saved.slice(-14);
  } catch (_) {}

  function saveAiHistory() {
    try { localStorage.setItem(AI_HIST_KEY, JSON.stringify(aiHistory.slice(-14))); } catch (_) {}
  }

  const origAppendChat = window.appendChat;
  if (typeof origAppendChat === 'function') {
    // Restaura histórico salvo ao abrir o app
    if (aiHistory.length) {
      const box = document.getElementById('chat-box');
      if (box) box.innerHTML = '';
      aiHistory.forEach((m) => origAppendChat(m.text, m.role === 'user' ? 'user' : 'ai'));
    }
    window.appendChat = function wrappedAppendChat(text, who) {
      origAppendChat(text, who);
      if (text && (who === 'user' || who === 'ai')) {
        aiHistory.push({ role: who === 'user' ? 'user' : 'assistant', text: String(text).slice(0, 1400) });
        saveAiHistory();
      }
    };
  }

  const origClearChat = window.clearChat;
  if (typeof origClearChat === 'function') {
    window.clearChat = function wrappedClearChat() {
      aiHistory = [];
      saveAiHistory();
      origClearChat();
    };
  }

  // Injeta contexto recente nas chamadas POST para API_BASE (IA)
  const rawFetch = window.fetch.bind(window);
  window.fetch = function lumoSmartFetch(input, init) {
    const url = typeof input === 'string' ? input : (input?.url || '');
    if (url === API_BASE || url === API_BASE + '/') {
      try {
        if (init && typeof init.body === 'string') {
          const parsed = JSON.parse(init.body);
          if (parsed && parsed.prompt && !parsed.history && aiHistory.length > 1) {
            const recent = aiHistory.slice(-9, -1);
            if (recent.length) {
              const ctx = recent.map((m) => `${m.role === 'user' ? 'Usuário' : 'Lumo'}: ${m.text}`).join('\n');
              parsed.history = recent.map((m) => ({ role: m.role, content: m.text }));
              parsed.prompt = `Contexto recente da conversa:\n${ctx}\n\nMensagem atual do usuário: ${parsed.prompt}`;
              init = { ...init, body: JSON.stringify(parsed) };
            }
          }
        }
      } catch (_) {}
    }
    return rawFetch(input, init);
  };

  // --- 4. Lumo Vídeo: Meus Streamings + Watch Party ---
  function renderStreamingShelf() {
    const grid = document.getElementById('stream-grid');
    if (!grid || grid.dataset.built === '1') return;
    grid.dataset.built = '1';
    grid.innerHTML = STREAMINGS.map((s) => `
      <div class="stream-card">
        <div class="stream-head">
          <div class="stream-dot" style="background:${s.bg};">${s.abbr}</div>
          <div style="min-width:0;">
            <div class="stream-name">${s.name}</div>
            <div class="stream-tag">${s.tag}</div>
          </div>
        </div>
        <div class="stream-actions">
          <button type="button" class="btn soft" onclick="openStreamingMobile('${s.url}', '${s.name}')">Abrir</button>
          <button type="button" class="btn primary" onclick="openStreamingPc('${s.url}', '${s.name}')">No PC</button>
        </div>
      </div>
    `).join('');
  }

  window.setVideoSub = function setVideoSub(sub) {
    const isWp = sub === 'party';
    document.querySelectorAll('[data-vsub]').forEach((b) => b.classList.toggle('active', b.dataset.vsub === sub));
    document.getElementById('v-stream-pane')?.classList.toggle('hidden', isWp);
    document.getElementById('v-party-pane')?.classList.toggle('hidden', !isWp);
    if (!isWp) renderStreamingShelf();
  };

  window.openStreamingMobile = function openStreamingMobile(url, name) {
    if (!/^https:\/\//i.test(String(url || ''))) return; // streaming só abre https
    window.hopMascot();
    window.lumoSay(`Abrindo ${name}...`, 1800);
    window.open(url, '_blank', 'noopener');
  };

  window.openStreamingPc = async function openStreamingPc(url, name) {
    if (!/^https:\/\//i.test(String(url || ''))) return; // streaming só abre https (também no PC)
    if (!localStorage.getItem('lm_token')) {
      window.lumoSay('Pareie com o PC primeiro para abrir lá!', 2600);
      return;
    }
    window.hopMascot();
    await window.sendCmd('open_url', url);
    window.lumoSay(`${name} enviado para o PC!`, 2400);
  };

  // Watch Party (YouTube Sync + Chat compatível com Desktop)
  let wpRoom = localStorage.getItem('lm_wp_room') || '';
  let wpLastChatId = 0;
  let wpCurrentYt = '';
  let wpTimer = 0;
  let wpMsgs = [];

  function extractYtId(raw) {
    const s = String(raw || '').trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    const m = s.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : '';
  }

  function renderWpPlayer(ytId) {
    ytId = extractYtId(ytId) || (/^[A-Za-z0-9_-]{6,20}$/.test(String(ytId||'')) ? String(ytId) : '');
    if (!ytId || ytId === wpCurrentYt) return;
    wpCurrentYt = ytId;
    const stage = document.getElementById('wp-stage');
    if (!stage) return;
    stage.innerHTML = `<iframe src="https://www.youtube.com/embed/${ytId}?autoplay=1&playsinline=1&rel=0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    const island = document.getElementById('lumo-island');
    if (island) island.classList.add('media-active');
  }

  function renderWpChat() {
    const box = document.getElementById('wp-chat-box');
    if (!box) return;
    if (!wpMsgs.length) {
      box.innerHTML = '<div style="font-size:11.5px; color:var(--muted); text-align:center; padding:10px;">Nenhuma mensagem ainda nesta sala.</div>';
      return;
    }
    box.innerHTML = wpMsgs.slice(-40).map((m) => {
      const col = /^#[0-9a-fA-F]{6}$/.test(m.sender_color || '') ? m.sender_color : 'var(--accent)';
      const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const nm = escHtml(m.sender_name || m.name || 'Lumo');
      const txt = escHtml(m.body);
      return `<div class="wp-msg"><b style="color:${col}">${nm}</b>${txt}</div>`;
    }).join('');
    box.scrollTop = box.scrollHeight;
  }

  async function pollWpRoom() {
    if (!wpRoom || document.visibilityState !== 'visible') return;
    const tab = document.getElementById('tab-video');
    if (!tab || !tab.classList.contains('active')) return;
    try {
      const uid = localStorage.getItem('lm_ping_uid') || ('mob_' + Math.random().toString(36).slice(2, 8));
      localStorage.setItem('lm_ping_uid', uid);
      const name = localStorage.getItem('lm_name') || 'Celular';
      const res = await rawFetch(`${API_BASE}/party/sync`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Lumo-Client': 'lumo-mobile-v2' },
        body: JSON.stringify({ code: wpRoom, uid, name, color: '#f6b974', since_chat: wpLastChatId, since_sig: 0 })
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      const room = data.room || data;
      if (room && room.yt_id) renderWpPlayer(room.yt_id);
      const incoming = data.chat || data.messages || [];
      if (Array.isArray(incoming) && incoming.length) {
        incoming.forEach((m) => {
          if (m.id && m.id > wpLastChatId) wpLastChatId = m.id;
          if (!wpMsgs.some((x) => x.id && x.id === m.id)) wpMsgs.push(m);
        });
        renderWpChat();
      }
    } catch (_) {}
  }

  window.joinWpRoom = function joinWpRoom(e) {
    if (e) e.preventDefault();
    const inp = document.getElementById('wp-room-input');
    const code = (inp?.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) { window.lumoSay('Digite o código da sala (ex: LUMO12).'); return; }
    wpRoom = code;
    wpLastChatId = 0;
    wpCurrentYt = '';
    wpMsgs = [];
    localStorage.setItem('lm_wp_room', wpRoom);
    const badge = document.getElementById('wp-room-badge');
    if (badge) badge.textContent = 'Sala ' + wpRoom;
    renderWpChat();
    window.lumoSay('Entrou na sala ' + wpRoom + '!');
    pollWpRoom();
    clearInterval(wpTimer);
    wpTimer = setInterval(pollWpRoom, 4500);
  };

  window.setWpYoutube = async function setWpYoutube(e) {
    e.preventDefault();
    const inp = document.getElementById('wp-yt-input');
    const ytId = extractYtId(inp?.value || '');
    if (!ytId) { window.lumoSay('Cole um link válido do YouTube.'); return; }
    inp.value = '';
    renderWpPlayer(ytId);
    if (wpRoom) {
      await rawFetch(`${API_BASE}/party/state`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Lumo-Client': 'lumo-mobile-v2' },
        body: JSON.stringify({ code: wpRoom, mode: 'youtube', yt_id: ytId, yt_playing: true, yt_time: 0 })
      }).catch(() => {});
      window.lumoSay('Vídeo sincronizado com a sala!');
    }
  };

  window.sendWpChatMsg = async function sendWpChatMsg(e) {
    e.preventDefault();
    const inp = document.getElementById('wp-chat-input');
    const body = (inp?.value || '').trim();
    if (!body) return;
    if (!wpRoom) { window.lumoSay('Entre em uma sala primeiro.'); return; }
    inp.value = '';
    const uid = localStorage.getItem('lm_ping_uid') || 'mob';
    const name = localStorage.getItem('lm_name') || 'Celular';
    await rawFetch(`${API_BASE}/party/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Lumo-Client': 'lumo-mobile-v2' },
      body: JSON.stringify({ code: wpRoom, uid, name, color: '#f6b974', kind: 'text', body })
    }).catch(() => {});
    pollWpRoom();
  };

  if (wpRoom) {
    const inp = document.getElementById('wp-room-input');
    const badge = document.getElementById('wp-room-badge');
    if (inp) inp.value = wpRoom;
    if (badge) badge.textContent = 'Sala ' + wpRoom;
    clearInterval(wpTimer);
    wpTimer = setInterval(pollWpRoom, 4500);
  }

  renderStreamingShelf();
})();

// Instalação, vibração tátil e aviso offline
(function mobilePolish() {
  let installEvent = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });
  window.lumoInstallMobile = async function () {
    if (!installEvent) { if (window.lumoSay) window.lumoSay('Use o menu do navegador: Adicionar à tela inicial.'); return; }
    installEvent.prompt();
    await installEvent.userChoice.catch(() => {});
    installEvent = null;
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('button, .tab-btn, #lumo-island') && navigator.vibrate) navigator.vibrate(8);
  }, { passive: true });
  const net = () => { if (window.lumoSay) window.lumoSay(navigator.onLine ? 'Conexão de volta!' : 'Você está offline. O Lumo usa o que já está salvo.'); };
  window.addEventListener('online', net);
  window.addEventListener('offline', net);
})();

// Notificações do Ping no celular
window.lumoEnableNotifications = async function () {
  if (!('Notification' in window)) { if (window.lumoSay) window.lumoSay('Este navegador não suporta notificações.'); return; }
  const perm = await Notification.requestPermission().catch(() => 'denied');
  localStorage.setItem('lm_notifications', perm);
  if (window.lumoSay) window.lumoSay(perm === 'granted' ? 'Notificações ativadas!' : 'Notificações não autorizadas.');
};
window.lumoNotify = function (title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (document.visibilityState === 'visible') return;
  try {
    if (!window.Capacitor && navigator.serviceWorker?.controller && navigator.serviceWorker?.ready) {
      navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, { body, icon: './icon.svg', badge: './icon.svg' })).catch(() => {});
    } else new Notification(title, { body, icon: './icon.svg' });
  } catch (_) {}
};

// === Exclusivos do Mobile: agitar, voz e bateria ===
(function mobileExclusive() {
  const resumo = document.getElementById('tab-resumo');
  if (resumo && !document.getElementById('lm-exclusive')) {
    const card = document.createElement('div');
    card.className = 'card';
    card.id = 'lm-exclusive';
    card.innerHTML = `
      <div class="card-title" style="margin-bottom:4px !important;">Só no Mobile</div>
      <div style="display:flex;gap:7px;flex-wrap:wrap;">
        <button type="button" class="btn sm primary" id="lm-voice">Falar com o Lumo</button>
        <button type="button" class="btn sm soft" id="lm-shake-toggle">Agitar p/ enviar texto</button>
      </div>
      <div id="lm-battery" style="font-size:12px;color:var(--muted);margin-top:2px;"></div>
      <div style="font-size:11px;color:var(--muted);">Agite o celular para preparar o texto copiado pro PC.</div>`;
    resumo.appendChild(card);

    document.getElementById('lm-voice').onclick = () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { if (window.lumoSay) window.lumoSay('Voz não suportada neste navegador.'); return; }
      const rec = new SR();
      rec.lang = 'pt-BR';
      rec.onresult = (e) => {
        const text = e.results?.[0]?.[0]?.transcript || '';
        const input = document.querySelector('#tab-ia textarea, #tab-ia input[type="text"], #tab-ia input:not([type="file"]):not([type="hidden"]):not([type="checkbox"])');
        if (input && text) { input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })); }
        if (window.lumoSay) window.lumoSay(text ? 'Ouvi: ' + text : 'Não entendi, tenta de novo.');
      };
      rec.onerror = () => { if (window.lumoSay) window.lumoSay('Não consegui ouvir agora.'); };
      rec.start();
      if (window.lumoSay) window.lumoSay('Pode falar...');
    };

    let shakeOn = localStorage.getItem('lm_shake') === '1';
    let lastShake = 0;
    const btn = document.getElementById('lm-shake-toggle');
    const paint = () => { btn.textContent = shakeOn ? 'Agitar: ligado' : 'Agitar p/ enviar texto'; };
    paint();
    btn.onclick = async () => {
      if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
        await DeviceMotionEvent.requestPermission().catch(() => {});
      }
      shakeOn = !shakeOn;
      localStorage.setItem('lm_shake', shakeOn ? '1' : '0');
      paint();
    };
    window.addEventListener('devicemotion', async (e) => {
      if (!shakeOn) return;
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const force = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
      if (force > 55 && Date.now() - lastShake > 2500) {
        lastShake = Date.now();
        if (navigator.vibrate) navigator.vibrate(60);
        try {
          const text = await navigator.clipboard.readText();
          if (text && window.lumoSay) window.lumoSay('Texto pronto pra enviar ao PC: ' + text.slice(0, 60));
        } catch (_) {
          if (window.lumoSay) window.lumoSay('Agitou! Cole o texto na aba Bolso pra enviar ao PC.');
        }
      }
    });

    if (navigator.getBattery) {
      navigator.getBattery().then((b) => {
        const el = document.getElementById('lm-battery');
        const paintB = () => { if (el) el.textContent = 'Bateria do celular: ' + Math.round(b.level * 100) + '%' + (b.charging ? ' (carregando)' : ''); };
        paintB();
        b.addEventListener('levelchange', paintB);
        b.addEventListener('chargingchange', paintB);
      }).catch(() => {});
    }
  }
})();

// Lembrete por localização e leitura de QR pela câmera
(function mobileGeoCam() {
  const card = document.getElementById('lm-exclusive');
  if (!card || document.getElementById('lm-geo-btn')) return;
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:7px;flex-wrap:wrap;';
  row.innerHTML = `
    <button type="button" class="btn sm soft" id="lm-geo-btn">Lembrar ao chegar aqui</button>
    <button type="button" class="btn sm soft" id="lm-qr-btn">Escanear QR</button>`;
  card.appendChild(row);

  document.getElementById('lm-geo-btn').onclick = () => {
    if (!navigator.geolocation) { if (window.lumoSay) window.lumoSay('Localização não suportada.'); return; }
    const text = prompt('Lembrar do quê ao chegar neste lugar?');
    if (!text) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const list = JSON.parse(localStorage.getItem('lm_geo_reminders') || '[]');
      // Só arma quando o usuário sair do raio (>250m) para não disparar no ato da criação
      list.push({ text, lat: pos.coords.latitude, lon: pos.coords.longitude, done: false, armed: false });
      localStorage.setItem('lm_geo_reminders', JSON.stringify(list));
      if (window.lumoSay) window.lumoSay('Lembrete salvo pra quando você voltar a este lugar!');
      watchGeo();
    }, () => { if (window.lumoSay) window.lumoSay('Não consegui sua localização.'); });
  };

  let watchId = null;
  function stopGeoWatch() {
    if (watchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }
  }
  function watchGeo() {
    if (watchId !== null || !navigator.geolocation) return;
    watchId = navigator.geolocation.watchPosition((pos) => {
      const list = JSON.parse(localStorage.getItem('lm_geo_reminders') || '[]');
      let changed = false;
      list.forEach((r) => {
        if (r.done) return;
        const dLat = (pos.coords.latitude - r.lat) * 111000;
        const dLon = (pos.coords.longitude - r.lon) * 111000 * Math.cos((r.lat * Math.PI) / 180);
        const dist = Math.hypot(dLat, dLon);
        if (r.armed === false) {
          if (dist > 250) { r.armed = true; changed = true; }
          return;
        }
        if (dist < 150) {
          r.done = true; changed = true;
          if (window.lumoNotify) window.lumoNotify('Lumo lembrete', r.text);
          if (window.lumoSay) window.lumoSay('Lembrete: ' + r.text);
          if (navigator.vibrate) navigator.vibrate([80, 40, 80]);
        }
      });
      if (changed) localStorage.setItem('lm_geo_reminders', JSON.stringify(list));
      if (!list.some((r) => !r.done)) stopGeoWatch();
    }, () => {}, { enableHighAccuracy: false, maximumAge: 60000 });
  }
  if (JSON.parse(localStorage.getItem('lm_geo_reminders') || '[]').some((r) => !r.done)) watchGeo();

  document.getElementById('lm-qr-btn').onclick = async () => {
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
      if (window.lumoSay) window.lumoSay('Leitura de QR não suportada neste navegador.');
      return;
    }
    let stream = null;
    let video = null;
    const stop = () => {
      if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
      if (video) { video.remove(); video = null; }
    };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      video = document.createElement('video');
      video.srcObject = stream;
      video.setAttribute('playsinline', '');
      video.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:9999;background:#000;';
      document.body.appendChild(video);
      await video.play();
      const detector = new BarcodeDetector({ formats: ['qr_code'] });
      video.onclick = stop;
      const scan = async () => {
        if (!video || !video.isConnected) return;
        try {
          const codes = await detector.detect(video);
          if (codes.length) {
            const value = codes[0].rawValue || '';
            stop();
            if (navigator.vibrate) navigator.vibrate(60);
            if (window.lumoSay) window.lumoSay('QR lido: ' + value.slice(0, 80));
            if (/^https?:\/\//i.test(value) && confirm('Abrir link do QR?\n' + value.slice(0, 140))) {
              window.open(value, '_blank', 'noopener');
            }
            return;
          }
        } catch (_) {}
        requestAnimationFrame(scan);
      };
      scan();
    } catch (_) {
      stop();
      if (window.lumoSay) window.lumoSay('Câmera não autorizada.');
    }
  };
})();
