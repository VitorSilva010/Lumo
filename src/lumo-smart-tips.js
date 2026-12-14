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
    const game = window.currentGameName || '';
    if (game && game !== lastGame) {
      lastGame = game;
      // Mostra na inicialização do jogo, enquanto ele ainda está abrindo
      generateTip(game).then(() => {
        if (pendingTip && pendingTip.game === game && typeof say === 'function') {
          say('Enquanto ' + game + ' abre: ' + pendingTip.tip, 9000, true);
        }
      });
    }
    if (!game && lastGame) { lastGame = ''; pendingTip = null; }
  }, 5000);

  window.LumoSmartTips = { generateTip };
})();
