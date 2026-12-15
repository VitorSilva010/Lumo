(function initStreamSidebar() {
  const invoke = window.__TAURI__?.core?.invoke;
  const API = 'https://lumo-ai.sivavieiravitor.workers.dev';

  const STREAMINGS = [
    { name: 'Netflix', color: '#e50914', url: 'https://www.netflix.com' },
    { name: 'Max', color: '#2563eb', url: 'https://play.max.com' },
    { name: 'Disney+', color: '#1d4ed8', url: 'https://www.disneyplus.com' },
    { name: 'Prime', color: '#0284c7', url: 'https://www.primevideo.com' },
    { name: 'Crunchyroll', color: '#f97316', url: 'https://www.crunchyroll.com' },
    { name: 'Globoplay', color: '#dc2626', url: 'https://globoplay.globo.com' },
    { name: 'YouTube', color: '#ef4444', url: 'https://www.youtube.com' },
    { name: 'Twitch', color: '#9333ea', url: 'https://www.twitch.tv' }
  ];

  const myUid = localStorage.getItem('lumo_ping_uid') || ('u_' + Date.now().toString(36));
  const myName = localStorage.getItem('lumo_username') || 'Lumo';
  const myColor = '#f6b974';
  let sessionToken = '';
  const tokenReady = invoke
    ? invoke('get_session_token').then((t) => { sessionToken = typeof t === 'string' ? t.trim() : ''; }).catch(() => {})
    : Promise.resolve();

  async function apiFetch(path, body) {
    await tokenReady;
    const headers = { 'Content-Type': 'application/json', 'X-Lumo-Client': 'lumo-desktop-v1' };
    if (sessionToken) headers.Authorization = 'Bearer ' + sessionToken;
    return fetch(API + path, { method: 'POST', headers, body: JSON.stringify(body) });
  }

  // Render chips de troca rápida de streaming
  const chipsEl = document.getElementById('sb-stream-chips');
  if (chipsEl) {
    chipsEl.innerHTML = STREAMINGS.map((s) =>
      `<button type="button" class="sb-chip" data-url="${s.url}" data-name="${s.name}"><i style="background:${s.color}"></i>${s.name}</button>`
    ).join('');
    chipsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.sb-chip');
      if (!btn || !invoke) return;
      invoke('navigate_lumo_stream', { url: btn.dataset.url, title: btn.dataset.name }).catch(() => {});
    });
  }

  // Controle recolher / expandir
  async function setCollapsed(val) {
    document.body.classList.toggle('collapsed', Boolean(val));
    if (invoke) {
      try {
        const res = await invoke('toggle_stream_sidebar', { collapsed: Boolean(val) });
        document.body.classList.toggle('collapsed', Boolean(res));
      } catch (_) {}
    }
  }

  document.getElementById('btn-collapse')?.addEventListener('click', () => setCollapsed(true));
  document.getElementById('btn-expand')?.addEventListener('click', () => setCollapsed(false));
  const closeWin = () => invoke && invoke('close_lumo_stream_window').catch(() => {});
  document.getElementById('btn-close')?.addEventListener('click', closeWin);
  document.getElementById('btn-rail-close')?.addEventListener('click', closeWin);

  if (invoke) {
    invoke('toggle_stream_sidebar', { collapsed: null })
      .then((c) => document.body.classList.toggle('collapsed', Boolean(c)))
      .catch(() => {});
  }

  // Watch Party: Chat + Voz P2P (WebRTC)
  const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  let roomCode = '';
  let lastChatId = 0;
  let lastSigId = 0;
  let pollTimer = 0;
  let msgs = [];
  let micStream = null;
  let micEnabled = false;
  const peersMap = new Map();

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderMsgs() {
    const feed = document.getElementById('sb-chat-feed');
    if (!feed) return;
    if (!msgs.length) {
      feed.innerHTML = '<div class="sb-sys">Sala conectada! Mande um oi ou ligue o microfone.</div>';
      return;
    }
    feed.innerHTML = msgs.slice(-60).map((m) =>
      `<div class="sb-msg"><b style="color:${/^#[0-9a-fA-F]{6}$/.test(m.sender_color || '') ? m.sender_color : '#f6b974'}">${esc(m.sender_name || m.name || 'Lumo')}</b>${esc(m.body)}</div>`
    ).join('');
    feed.scrollTop = feed.scrollHeight;
  }

  async function sendSignal(toUid, kind, payload) {
    if (!roomCode) return;
    await apiFetch('/party/signal', {
      code: roomCode,
      from_uid: myUid,
      to_uid: toUid,
      kind,
      payload: JSON.stringify(payload)
    }).catch(() => {});
  }

  function getOrCreatePeer(peerUid) {
    if (peersMap.has(peerUid)) return peersMap.get(peerUid);
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    const entry = { pc };
    peersMap.set(peerUid, entry);

    pc.onicecandidate = (ev) => {
      if (ev.candidate) sendSignal(peerUid, 'ice', ev.candidate);
    };
    pc.ontrack = (ev) => {
      const stream = ev.streams?.[0];
      if (!stream) return;
      let aud = document.getElementById('aud-' + peerUid);
      if (!aud) {
        aud = document.createElement('audio');
        aud.id = 'aud-' + peerUid;
        aud.autoplay = true;
        document.getElementById('sb-audios')?.appendChild(aud);
      }
      aud.srcObject = stream;
    };
    if (micStream) {
      micStream.getAudioTracks().forEach((tr) => pc.addTrack(tr, micStream));
    }
    return entry;
  }

  async function handleSignal(sig) {
    if (!sig || !sig.from_uid || sig.from_uid === myUid) return;
    let payload = null;
    try { payload = JSON.parse(sig.payload); } catch (_) { return; }
    const { pc } = getOrCreatePeer(sig.from_uid);
    try {
      if (sig.kind === 'offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(payload));
        const ans = await pc.createAnswer();
        await pc.setLocalDescription(ans);
        await sendSignal(sig.from_uid, 'answer', ans);
      } else if (sig.kind === 'answer') {
        await pc.setRemoteDescription(new RTCSessionDescription(payload));
      } else if (sig.kind === 'ice') {
        await pc.addIceCandidate(new RTCIceCandidate(payload));
      }
    } catch (_) {}
  }

  async function toggleMic() {
    const btn = document.getElementById('btn-mic');
    const railBtn = document.getElementById('btn-rail-mic');
    if (micEnabled) {
      micEnabled = false;
      if (micStream) {
        micStream.getTracks().forEach((t) => t.stop());
        micStream = null;
      }
      if (btn) { btn.textContent = '🎙 Mic: OFF'; btn.classList.remove('mic-on'); }
      railBtn?.classList.remove('active');
      return;
    }
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      micEnabled = true;
      if (btn) { btn.textContent = '🎙 Mic: ON'; btn.classList.add('mic-on'); }
      railBtn?.classList.add('active');
      for (const [peerUid, { pc }] of peersMap.entries()) {
        micStream.getAudioTracks().forEach((tr) => pc.addTrack(tr, micStream));
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await sendSignal(peerUid, 'offer', offer);
      }
    } catch (_) {
      if (btn) btn.textContent = '🎙 Sem permissão';
    }
  }
  document.getElementById('btn-mic')?.addEventListener('click', toggleMic);
  document.getElementById('btn-rail-mic')?.addEventListener('click', toggleMic);

  async function pollRoom() {
    if (!roomCode || document.visibilityState !== 'visible') return;
    try {
      const res = await apiFetch('/party/sync', {
        code: roomCode,
        uid: myUid,
        name: myName,
        color: myColor,
        mic_on: micEnabled ? 1 : 0,
        sharing: 0,
        since_chat: lastChatId,
        since_sig: lastSigId
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => ({}));
      const peerList = Array.isArray(data.peers) ? data.peers : [];
      const info = document.getElementById('sb-peers-info');
      if (info) info.textContent = `${peerList.length || 1} na sala`;

      for (const p of peerList) {
        if (p.uid && p.uid !== myUid && !peersMap.has(p.uid)) {
          const { pc } = getOrCreatePeer(p.uid);
          if (myUid < p.uid) {
            const offer = await pc.createOffer({ offerToReceiveAudio: true });
            await pc.setLocalDescription(offer);
            await sendSignal(p.uid, 'offer', offer);
          }
        }
      }

      const sigs = Array.isArray(data.signals) ? data.signals : [];
      for (const s of sigs) {
        if (s.id && s.id > lastSigId) lastSigId = s.id;
        await handleSignal(s);
      }

      const incoming = data.chat || data.messages || [];
      if (Array.isArray(incoming) && incoming.length) {
        incoming.forEach((m) => {
          if (m.id && m.id > lastChatId) lastChatId = m.id;
          if (!msgs.some((x) => x.id && x.id === m.id)) msgs.push(m);
        });
        renderMsgs();
      }
    } catch (_) {}
  }

  document.getElementById('sb-room-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('sb-room-input');
    const code = (inp?.value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) return;
    roomCode = code;
    lastChatId = 0;
    lastSigId = 0;
    msgs = [];
    document.getElementById('sb-room-tag').textContent = 'Sala ' + roomCode;
    renderMsgs();
    clearInterval(pollTimer);
    pollRoom();
    pollTimer = setInterval(pollRoom, 3500);
  });

  async function sendText(body) {
    if (!roomCode || !body) return;
    await apiFetch('/party/chat', {
      code: roomCode,
      uid: myUid,
      name: myName,
      color: myColor,
      kind: 'text',
      body
    }).catch(() => {});
    pollRoom();
  }

  document.getElementById('sb-chat-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('sb-chat-input');
    const txt = (inp?.value || '').trim();
    if (!txt) return;
    inp.value = '';
    sendText(txt);
  });

  document.getElementById('sb-reactions')?.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-rx]');
    if (b) sendText(b.dataset.rx);
  });
})();
