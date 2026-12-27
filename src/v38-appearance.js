// === LUMO v3.8.0 — SEPARAÇÃO DE APARÊNCIA (MASCOTE · CÁPSULA · INTERFACE) E CONFIGURAÇÕES ===
(function initLumoAppearanceView() {
  const viewApp = document.getElementById('view-aparencia');
  const viewCfg = document.getElementById('view-config');
  if (!viewApp || !viewCfg || window.LumoV38Appearance) return;

  const S = (b) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${b}</svg>`;
  const IC = {
    mascot:  S('<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5s1.4 1.8 3.5 1.8 3.5-1.8 3.5-1.8"/><line x1="9" y1="9.5" x2="9.01" y2="9.5"/><line x1="15" y1="9.5" x2="15.01" y2="9.5"/>'),
    capsule: S('<rect x="2" y="6" width="20" height="12" rx="6"/><circle cx="9" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.5" fill="currentColor" stroke="none"/>'),
    points:  S('<circle cx="12" cy="8" r="6"/><path d="M15.5 13 17 22l-5-3-5 3 1.5-9"/>'),
    ui:      S('<circle cx="13.5" cy="6.5" r=".8" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".8" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".8" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".8" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.6 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.6 1.6-1.6H16c3.3 0 6-2.7 6-6 0-4.9-4.5-8.6-10-8.6z"/>')
  };

  let activeTab = 'mascot';

  viewApp.innerHTML = `
    <div class="v37-subtabs cols-4" id="v38-app-tabs" style="grid-template-columns:repeat(4,1fr);">
      <button type="button" class="v37-subtab active" data-atab="mascot">${IC.mascot}<span>Mascote</span></button>
      <button type="button" class="v37-subtab" data-atab="capsule">${IC.capsule}<span>Cápsula</span></button>
      <button type="button" class="v37-subtab" data-atab="ui">${IC.ui}<span>Interface</span></button>
      <button type="button" class="v37-subtab" data-atab="points">${IC.points}<span>Pontos</span></button>
    </div>
    <div class="v38-pane" id="v38-pane-mascot"></div>
    <div class="v38-pane v37-hidden" id="v38-pane-capsule"></div>
    <div class="v38-pane v37-hidden" id="v38-pane-ui"></div>
    <div class="v38-pane v37-hidden" id="v38-pane-points"></div>`;

  const paneMascot  = document.getElementById('v38-pane-mascot');
  const paneCapsule = document.getElementById('v38-pane-capsule');
  const paneUi      = document.getElementById('v38-pane-ui');
  const panePoints  = document.getElementById('v38-pane-points');

  function setAppTab(tab) {
    activeTab = ['capsule', 'ui', 'points'].includes(tab) ? tab : 'mascot';
    document.querySelectorAll('#v38-app-tabs [data-atab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.atab === activeTab);
    });
    paneMascot.classList.toggle('v37-hidden', activeTab !== 'mascot');
    paneCapsule.classList.toggle('v37-hidden', activeTab !== 'capsule');
    paneUi.classList.toggle('v37-hidden', activeTab !== 'ui');
    panePoints.classList.toggle('v37-hidden', activeTab !== 'points');
  }

  document.getElementById('v38-app-tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-atab]');
    if (b) setAppTab(b.dataset.atab);
  });

  // Organiza os blocos visuais de #view-config -> #view-aparencia sem perder eventos
  function organizeBlocks() {
    // 1. Expressões Rápidas (#lp-expr-card) -> Mascote
    const exprCard = document.getElementById('lp-expr-card');
    if (exprCard && exprCard.parentNode !== paneMascot) {
      paneMascot.appendChild(exprCard);
    }

    // 2. Skins da Cápsula + Karaokê + Cor Dinâmica (#lp-studio-card) -> Cápsula
    const studioCard = document.getElementById('lp-studio-card');
    if (studioCard && studioCard.parentNode !== paneCapsule) {
      paneCapsule.insertBefore(studioCard, paneCapsule.firstChild);
    }

    // 3. Bloco #capsule-skins-section (Skin da Cápsula + Estilo dos Olhos estendido) -> Card próprio em Cápsula
    const capSec = document.getElementById('capsule-skins-section');
    if (capSec && !document.getElementById('v38-capsule-extra-card')) {
      const wrap = document.createElement('div');
      wrap.className = 'card';
      wrap.id = 'v38-capsule-extra-card';
      wrap.appendChild(capSec);
      paneCapsule.appendChild(wrap);
    }

    // 4. Bloco #hud-mode-block ("Na cápsula fechada") -> Card próprio em Cápsula
    const hudBlk = document.getElementById('hud-mode-block');
    if (hudBlk && !document.getElementById('v38-hud-card')) {
      const wrap = document.createElement('div');
      wrap.className = 'card';
      wrap.id = 'v38-hud-card';
      wrap.appendChild(hudBlk);
      paneCapsule.appendChild(wrap);
    }

    // 5. Varre os cards restantes dentro de #view-config
    const cfgCards = Array.from(viewCfg.querySelectorAll(':scope > .card'));
    for (const card of cfgCards) {
      if (card.id === 'v38-pos-card' || card.id === 'v38-skins-card') continue;
      const txt = (card.textContent || '').replace(/\s+/g, ' ').trim();

      // Card combinado "FUNDO & FORMATO" que também contém "Posição na tela" e "Skins do Lumo"
      if (/Fundo\s*&\s*Formato/i.test(txt) || card.querySelector('#opacity-slider')) {
        // Extrai "Posição na tela" para #view-config
        if (!document.getElementById('v38-pos-card')) {
          const posGrid =
            card.querySelector('#pos-grid, .pos-grid') ||
            Array.from(card.children).find((el) => /Topo Esq/i.test(el.textContent || ''));
          if (posGrid) {
            const posCard = document.createElement('div');
            posCard.className = 'card';
            posCard.id = 'v38-pos-card';
            posCard.innerHTML = '<div class="label-xs">Posição na Tela</div>';
            const prev = posGrid.previousElementSibling;
            if (prev && /Posição na tela/i.test(prev.textContent || '')) prev.remove();
            posCard.appendChild(posGrid);
            viewCfg.appendChild(posCard);
          }
        }
        // Extrai "Skins do Lumo" (e #capsule-skins-section se montado nele) para Mascote
        const skinGrid = card.querySelector('.skin-grid');
        if (skinGrid && !document.getElementById('v38-skins-card')) {
          const skinsCard = document.createElement('div');
          skinsCard.className = 'card';
          skinsCard.id = 'v38-skins-card';
          skinsCard.innerHTML = '<div class="label-xs">Skins do Lumo</div>';
          const prev = skinGrid.previousElementSibling;
          if (prev && /Skins do Lumo/i.test(prev.textContent || '')) prev.remove();
          skinsCard.appendChild(skinGrid);
          const capSec = card.querySelector('#capsule-skins-section');
          if (capSec) skinsCard.appendChild(capSec);
          paneMascot.insertBefore(skinsCard, paneMascot.firstChild);
        }
        paneUi.appendChild(card);
        continue;
      }

      // Card isolado "Skins do Lumo" -> Mascote
      if (/Skins do Lumo/i.test(txt) && /Reativo/i.test(txt)) {
        paneMascot.insertBefore(card, paneMascot.firstChild);
        continue;
      }

      // Card "ESTILO DOS OLHOS" (Clássico / Fofo / Cyber) -> Mascote
      if (/Estilo dos Olhos/i.test(txt) && /Fofo/i.test(txt)) {
        paneMascot.appendChild(card);
        continue;
      }

      // Card "TEMA LUMINOSO" -> Interface
      if (/Tema Luminoso/i.test(txt)) {
        paneUi.insertBefore(card, paneUi.firstChild);
        continue;
      }
    }

    // Pontos: aba própria
    const pointsBox = document.getElementById('lumo-points-box');
    if (pointsBox && pointsBox.parentNode !== panePoints) panePoints.appendChild(pointsBox);

    // 6. Garante atalho limpo no rodapé de Configurações para abrir Aparência
    if (!document.getElementById('v38-goto-look')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'v38-goto-look';
      btn.className = 'v38-goto-look';
      btn.innerHTML = `
        <div class="v38-goto-left">
          <span class="v38-goto-ic">${IC.ui}</span>
          <div>
            <div class="v38-goto-title">Aparência, Skins & Temas</div>
            <div class="v38-goto-sub">Mascote, cápsula, expressões, cores e fundo</div>
          </div>
        </div>
        <span style="font-size:15px; color:var(--accent); font-weight:800;">›</span>`;
      btn.onclick = () => { if (typeof openView === 'function') openView('aparencia'); };
      viewCfg.appendChild(btn);
    }

    // 7. Atalho de Aparência, Skins & Temas logo abaixo da grade 3x2 no Resumo (embaixo do Kit Rápido)
    const hubGrid = document.querySelector('#view-resumo .hub-grid');
    if (hubGrid && !document.getElementById('v38-resumo-look')) {
      const rbtn = document.createElement('button');
      rbtn.type = 'button';
      rbtn.id = 'v38-resumo-look';
      rbtn.className = 'v38-resumo-look';
      rbtn.innerHTML = `
        <div class="v38-goto-left">
          <span class="v38-goto-ic">${IC.ui}</span>
          <div>
            <div class="v38-goto-title">Aparência, Skins & Temas</div>
            <div class="v38-goto-sub">Mascote · Cápsula · Expressões · Cores</div>
          </div>
        </div>
        <span style="font-size:15px; color:var(--accent); font-weight:800;">›</span>`;
      rbtn.onclick = () => { if (typeof openView === 'function') openView('aparencia'); };
      hubGrid.insertAdjacentElement('afterend', rbtn);
    }
  }


  // Configurações por grupos: classifica cartões (inclusive injetados) e ordena com títulos
  const CFG_GROUPS = [
    ['conta', 'Conta e plano', /como devo te chamar|plano|conta lumo|licença|chave lumo/i],
    ['comportamento', 'Comportamento', /bandeja|encolher ao clicar|iniciar com o windows|auto-esconder|posição na tela|montar o seu resumo/i],
    ['voz', 'Personalidade e voz', /personalidade|voz|dicas de jogo e música em voz/i],
    ['ia', 'IA e integrações', /gemini|api|persona|steam|discord|twitch|stream/i],
    ['sistema', 'Atualizações e backup', /backup|suporte|atalhos|atualizar automaticamente|status da versão/i],
    ['outros', 'Outros', /./]
  ];
  let groupingCfg = false;
  function organizeConfigGroups() {
    if (groupingCfg) return;
    const cards = Array.from(viewCfg.querySelectorAll(':scope > .card, :scope > #v38-goto-look'));
    if (!cards.length) return;
    groupingCfg = true;
    try {
      const buckets = new Map(CFG_GROUPS.map(([id]) => [id, []]));
      for (const card of cards) {
        const txt = (card.textContent || '').replace(/\s+/g, ' ');
        const hit = CFG_GROUPS.find(([, , re]) => re.test(txt));
        buckets.get(hit ? hit[0] : 'outros').push(card);
      }
      const desired = [];
      for (const [id] of CFG_GROUPS) if (buckets.get(id).length) desired.push('h:' + id, ...buckets.get(id).map((c) => c.id || c.textContent.slice(0, 24)));
      const current = Array.from(viewCfg.children).map((el) => el.classList.contains('cfg-group-title') ? 'h:' + el.dataset.group : (el.id || el.textContent.slice(0, 24)));
      if (desired.join('|') === current.join('|')) return;
      for (const [id, title] of CFG_GROUPS) {
        const items = buckets.get(id);
        let head = viewCfg.querySelector(':scope > .cfg-group-title[data-group="' + id + '"]');
        if (!items.length) { if (head) head.remove(); continue; }
        if (!head) {
          head = document.createElement('div');
          head.className = 'cfg-group-title';
          head.dataset.group = id;
          head.textContent = title;
        }
        viewCfg.appendChild(head);
        for (const card of items) viewCfg.appendChild(card);
      }
    } finally { groupingCfg = false; }
  }

  // Garante título "Aparência" no cabeçalho quando a view estiver ativa
  function syncHeaderTitle() {
    if (!viewApp.classList.contains('active')) return;
    const h = document.getElementById('panel-title') || document.getElementById('view-title') || document.querySelector('.panel-title, .header-title');
    if (h) {
      h.textContent = 'Aparência';
      return;
    }
    const cfgBtn = document.querySelector('[onclick*="openView(\'config\')"]');
    const header = cfgBtn?.closest('header, div');
    if (header) {
      const titleNode = header.querySelector('#view-name, .top-title, strong, span');
      if (titleNode && !titleNode.querySelector('svg')) titleNode.textContent = 'Aparência';
    }
  }

  new MutationObserver(syncHeaderTitle).observe(viewApp, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => { organizeBlocks(); organizeConfigGroups(); }).observe(viewCfg, { childList: true });

  organizeBlocks(); organizeConfigGroups();
  setTimeout(() => { organizeBlocks(); organizeConfigGroups(); }, 200);
  setTimeout(organizeBlocks, 750);
  setTimeout(organizeBlocks, 1500);

  window.LumoV38Appearance = { setTab: setAppTab, organize: organizeBlocks, organizeConfig: organizeConfigGroups };
})();
