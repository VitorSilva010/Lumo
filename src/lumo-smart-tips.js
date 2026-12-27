// === LUMO INTELIGENTE: dica de jogo gerada por IA, sem interromper a partida ===
(function initSmartTips() {
  const invoke = window.__TAURI__?.core?.invoke;
  let lastGame = '';
  let pendingTip = null;
  let generating = false;

  function cache() {
    try { return JSON.parse(localStorage.getItem('lumo_game_tips_ai') || '{}'); } catch (_) { return {}; }
  }

  async function generateTip(game) {
    if (!invoke || generating) return;
    const c = cache();
    if (c[game]) { pendingTip = { game, tip: c[game] }; return; }
    generating = true;
    try {
      const reply = await invoke('ask_gemini', {
        prompt: `O usuário está jogando "${game}" no PC. Escreva UMA dica prática e curta para esse jogo em português do Brasil, máximo 140 caracteres, texto corrido sem markdown e sem aspas. Se não conhecer o jogo com certeza, dê uma dica geral de desempenho e conforto para jogar no PC, sem inventar mecânicas.`,
        userName: null
      });
      const tip = String(reply || '').replace(/[*_`#]/g, '').replace(/\s+/g, ' ').trim().slice(0, 170);
      if (tip && !/^erro\b/i.test(tip)) {
        c[game] = tip;
        localStorage.setItem('lumo_game_tips_ai', JSON.stringify(c));
        pendingTip = { game, tip };
      }
    } catch (_) {} finally { generating = false; }
  }

  setInterval(() => {
    if (typeof isShuttingDown !== 'undefined' && isShuttingDown) return;
    const game = window.currentGameName || '';
    if (game && game !== lastGame) {
      lastGame = game;
      // Mostra na inicialização do jogo, enquanto ele ainda está abrindo (respeitando Furtivo/Mudo/Oculto)
      generateTip(game).then(() => {
        if (!pendingTip || pendingTip.game !== game) return;
        const stealth = typeof isStealth === 'function' && isStealth();
        const hiddenInGame = typeof isHiddenInGame !== 'undefined' && isHiddenInGame;
        if (stealth || hiddenInGame) return;
        if (typeof say === 'function') {
          say('Enquanto ' + game + ' abre: ' + pendingTip.tip, 9000);
        }
        const muted = typeof voiceMode !== 'undefined' && voiceMode === 'mute';
        if (!muted && localStorage.getItem('lumo_voice_tips') === '1') {
          Promise.resolve(window.LumoVoiceTip?.('game-' + game.toLowerCase().replace(/[^a-z0-9]+/g, '-'), pendingTip.tip))
            .then((played) => { if (!played && typeof speakText === 'function') speakText(pendingTip.tip); });
        }
      });
    }
    if (!game && lastGame) { lastGame = ''; pendingTip = null; }
  }, 5000);

  window.LumoSmartTips = { generateTip };
})();


// Opção: falar as dicas em voz alta
(function voiceTipsToggle() {
  const host = document.getElementById('autohide-toggle')?.closest('.card');
  if (!host || document.getElementById('voice-tips-toggle')) return;
  const row = document.createElement('label');
  row.style.cssText = 'display:flex;gap:6px;align-items:center;margin-top:8px;font-size:12px;';
  row.innerHTML = '<input type="checkbox" id="voice-tips-toggle" /> Falar dicas de jogo e música em voz alta';
  host.appendChild(row);
  const chk = row.querySelector('#voice-tips-toggle');
  chk.checked = localStorage.getItem('lumo_voice_tips') === '1';
  chk.onchange = () => localStorage.setItem('lumo_voice_tips', chk.checked ? '1' : '0');
})();


// Voz premium com cache compartilhado: gera uma vez, todos reutilizam
window.LumoVoiceTip = async function (key, text) {
  if ((typeof voiceMode !== 'undefined' && voiceMode === 'mute') || (typeof isStealth === 'function' && isStealth())) {
    return false;
  }
  try {
    const slug = key.replace(/^game-/, '');
    const staticAudio = new Audio('https://vitorsilva010.github.io/Lumo/audio/dica-' + slug + '.mp3');
    const playedStatic = await staticAudio.play().then(() => true).catch(() => false);
    if (playedStatic) return true;
    const API = typeof API_BASE !== 'undefined' ? API_BASE : 'https://lumo-ai.sivavieiravitor.workers.dev';
    const r = await fetch(API + '/tts/tip', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Lumo-Client': 'lumo-desktop-v1' },
      body: JSON.stringify({ key, text })
    });
    const d = await r.json().catch(() => ({}));
    if (!d.ok || !d.audio) return false;
    const audio = new Audio('data:audio/mpeg;base64,' + d.audio);
    await audio.play();
    return true;
  } catch (_) { return false; }
};
