// === LUMO AGENTE v4.2.1 — AÇÕES NO PC COM CONFIRMAÇÃO, CARDS REATIVOS, MEMÓRIA & BRIEFING ===
(function initLumoAgent() {
  const invoke = window.__TAURI__?.core?.invoke;
  const MEM_KEY = 'lumo_long_memory_v1';
  const LOG_KEY = 'lumo_agent_log_v1';
  function logAction(text) {
    try {
      const list = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
      list.push({ text: String(text || '').slice(0, 160), at: Date.now() });
      localStorage.setItem(LOG_KEY, JSON.stringify(list.slice(-50)));
    } catch (_) {}
  }
  function loadActionLog() {
    try { const a = JSON.parse(localStorage.getItem(LOG_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; }
  }

  function loadMemories() {
    try {
      const arr = JSON.parse(localStorage.getItem(MEM_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }

  function saveMemories(list) {
    try { localStorage.setItem(MEM_KEY, JSON.stringify(list.slice(-30))); } catch (_) {}
    renderMemoryDrawer();
  }

  function addMemory(fact) {
    const clean = String(fact || '').trim().slice(0, 180);
    if (!clean) return false;
    const list = loadMemories();
    if (list.some((x) => x.text.toLowerCase() === clean.toLowerCase())) return false;
    list.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), text: clean, at: Date.now() });
    saveMemories(list);
    return true;
  }

  function removeMemory(id) {
    saveMemories(loadMemories().filter((x) => x.id !== id));
  }

  function esc(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtSize(bytes) {
    if (!bytes) return 'Pasta';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function getTasksSafe() {
    try {
      const t = JSON.parse(localStorage.getItem('lumo_tasks') || '[]');
      return Array.isArray(t) ? t : [];
    } catch (_) { return []; }
  }

  // --- Toolbar (Briefing + Memória + Status PC) no topo do chat IA ---
  function mountAgentToolbar() {
    const chatBox = document.getElementById('chat-box');
    if (!chatBox || document.getElementById('la-toolbar')) return;

    const wrap = document.createElement('div');
    wrap.id = 'la-toolbar';
    wrap.innerHTML = `
      <div class="la-toolbar">
        <div class="la-toolbar-left">
          <button type="button" class="la-pill-btn" id="la-btn-briefing">☀️ Briefing</button>
          <button type="button" class="la-pill-btn" id="la-btn-sys">⚡ PC</button>
          <button type="button" class="la-pill-btn" id="la-btn-mem">🧠 Memória (<span id="la-mem-count">0</span>)</button>
        </div>
      </div>
      <div class="la-mem-drawer" id="la-mem-drawer">
        <div class="la-mem-head">
          <span>Memória de Longo Prazo do Lumo</span>
          <button type="button" class="la-mem-del" id="la-mem-close">✕</button>
        </div>
        <div class="la-mem-list" id="la-mem-list"></div>
        <form class="la-mem-form" id="la-mem-form">
          <input type="text" id="la-mem-input" placeholder="Ex: Prefiro respostas curtas / Estudo ADS..." maxlength="160" />
          <button type="submit" class="la-btn primary">Salvar</button>
        </form>
      </div>
    `;
    chatBox.parentNode.insertBefore(wrap, chatBox);

    document.getElementById('la-btn-briefing')?.addEventListener('click', () => renderBriefingCard(true));
    document.getElementById('la-btn-sys')?.addEventListener('click', () => renderSystemCard());
    document.getElementById('la-btn-mem')?.addEventListener('click', () => {
      document.getElementById('la-mem-drawer')?.classList.toggle('open');
      renderMemoryDrawer();
    });
    document.getElementById('la-mem-close')?.addEventListener('click', () => {
      document.getElementById('la-mem-drawer')?.classList.remove('open');
    });
    document.getElementById('la-mem-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('la-mem-input');
      if (addMemory(inp?.value || '')) {
        inp.value = '';
        if (typeof say === 'function') say('Salvei na minha memória!', 2000, true);
      }
    });
    renderMemoryDrawer();
  }

  function renderMemoryDrawer() {
    const list = loadMemories();
    const cnt = document.getElementById('la-mem-count');
    if (cnt) cnt.textContent = String(list.length);
    const box = document.getElementById('la-mem-list');
    if (!box) return;
    const log = loadActionLog().slice(-8).reverse();
    const logHtml = log.length
      ? '<div style="font-size:11px; font-weight:700; margin:10px 0 4px;">Histórico de ações do Agente</div>' + log.map((l) => `<div class="la-mem-item"><span>${esc(l.text)}</span><small>${new Date(l.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</small></div>`).join('')
      : '';
    if (!list.length) {
      box.innerHTML = '<div style="font-size:11px; color:var(--muted);">Nenhuma memória fixa ainda. Diga algo como "lembre que eu gosto de respostas diretas".</div>' + logHtml;
      return;
    }
    box.innerHTML = list.map((m) => `
      <div class="la-mem-item">
        <span>${esc(m.text)}</span>
        <button type="button" class="la-mem-del" data-mid="${esc(m.id)}" title="Apagar memória">✕</button>
      </div>
    `).join('');
    box.insertAdjacentHTML('beforeend', logHtml);
    box.querySelectorAll('[data-mid]').forEach((b) => {
      b.onclick = () => removeMemory(b.dataset.mid);
    });
  }

  function appendCardToChat(el) {
    const box = document.getElementById('chat-box');
    if (!box || !el) return;
    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
  }

  // --- Cards Reativos ---
  async function fetchWeatherQuick() {
    try {
      const geo = await fetch('https://ipwho.is/?fields=city,latitude,longitude', { signal: AbortSignal.timeout(6000) }).then((r) => r.json());
      if (!geo || typeof geo.latitude !== 'number') return null;
      const w = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${geo.latitude}&longitude=${geo.longitude}&current=temperature_2m,relative_humidity_2m`, { signal: AbortSignal.timeout(6000) }).then((r) => r.json());
      return {
        city: geo.city || 'Sua região',
        temp: Math.round(w?.current?.temperature_2m ?? 0),
        hum: Math.round(w?.current?.relative_humidity_2m ?? 0)
      };
    } catch (_) { return null; }
  }

  async function renderBriefingCard(speakNow = false) {
    const card = document.createElement('div');
    card.className = 'la-card';
    const h = new Date().getHours();
    const greet = h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const nm = (localStorage.getItem('lumo_username') || '').trim();
    const openTasks = getTasksSafe().filter((t) => !t.done);
    const memCount = loadMemories().length;

    card.innerHTML = `
      <div class="la-card-head">
        <span>☀️ Panorama do Dia</span>
        <span>${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
      <div class="la-card-body"><strong>${esc(nm ? greet + ', ' + nm : greet)}!</strong> Carregando sensores e clima...</div>
      <div class="la-metrics">
        <div class="la-metric"><div class="la-metric-k">Clima</div><div class="la-metric-v" data-k="wx">...</div></div>
        <div class="la-metric"><div class="la-metric-k">Tarefas</div><div class="la-metric-v">${openTasks.length} abertas</div></div>
        <div class="la-metric"><div class="la-metric-k">Memória</div><div class="la-metric-v">${memCount} fatos</div></div>
      </div>
      <div class="la-actions">
        <button type="button" class="la-btn primary" data-act="speak">🔊 Ouvir Briefing</button>
        <button type="button" class="la-btn" data-act="tasks">Ver Tarefas</button>
        <button type="button" class="la-btn" data-act="sys">Saúde do PC</button>
      </div>
    `;
    appendCardToChat(card);
    card.querySelector('[data-act="tasks"]').onclick = () => renderTasksCard();
    card.querySelector('[data-act="sys"]').onclick = () => renderSystemCard();

    const [wx, statsRaw] = await Promise.all([
      fetchWeatherQuick(),
      invoke ? invoke('agent_pc_action', { action: 'system_stats' }).catch(() => null) : Promise.resolve(null)
    ]);

    let stats = null;
    try { if (statsRaw) stats = JSON.parse(statsRaw); } catch (_) {}

    const wxEl = card.querySelector('[data-k="wx"]');
    if (wxEl) wxEl.textContent = wx ? `${wx.temp}°C` : 'Indisp.';

    const bodyEl = card.querySelector('.la-card-body');
    const summaryParts = [];
    if (wx) summaryParts.push(`Agora faz ${wx.temp}°C em ${wx.city} (${wx.hum}% umidade)`);
    summaryParts.push(openTasks.length ? `Você tem ${openTasks.length} tarefa(s) pendente(s), começando por "${openTasks[0].text}"` : 'Nenhuma tarefa pendente');
    if (stats) summaryParts.push(`PC com CPU em ${stats.cpu}% e ${stats.ram_used_gb}/${stats.ram_total_gb} GB de RAM`);
    const speechLine = `${nm ? greet + ', ' + nm : greet}. ${summaryParts.join('. ')}.`;

    if (bodyEl) {
      bodyEl.innerHTML = `<strong>${esc(nm ? greet + ', ' + nm : greet)}!</strong> ${esc(summaryParts.join(' · '))}.`;
    }

    card.querySelector('[data-act="speak"]').onclick = () => {
      if (typeof speakText === 'function') speakText(speechLine);
    };

    if (speakNow && typeof speakText === 'function') speakText(speechLine);
  }

  function renderTasksCard() {
    const list = getTasksSafe();
    const card = document.createElement('div');
    card.className = 'la-card';
    card.innerHTML = `
      <div class="la-card-head">
        <span>✅ Tarefas do Lumo</span>
        <span>${list.filter((t) => !t.done).length} abertas</span>
      </div>
      <div class="la-card-body" style="display:flex; flex-direction:column; gap:5px;">
        ${list.length ? list.slice(0, 6).map((t, i) => `
          <div class="la-task-row">
            <label>
              <input type="checkbox" data-tidx="${i}" ${t.done ? 'checked' : ''} />
              <span style="${t.done ? 'text-decoration:line-through; opacity:0.6;' : ''}">${esc(t.text)}</span>
            </label>
          </div>
        `).join('') : '<span style="color:var(--muted);">Nenhuma tarefa cadastrada.</span>'}
      </div>
    `;
    card.querySelectorAll('input[data-tidx]').forEach((chk) => {
      chk.onchange = () => {
        const idx = parseInt(chk.dataset.tidx, 10);
        if (typeof toggleTask === 'function') toggleTask(idx);
        const sp = chk.nextElementSibling;
        if (sp) {
          sp.style.textDecoration = chk.checked ? 'line-through' : '';
          sp.style.opacity = chk.checked ? '0.6' : '1';
        }
      };
    });
    appendCardToChat(card);
  }

  async function renderSystemCard() {
    const card = document.createElement('div');
    card.className = 'la-card';
    card.innerHTML = `
      <div class="la-card-head"><span>⚡ Monitor do Sistema</span><span>Tempo real</span></div>
      <div class="la-card-body">Lendo sensores do Windows...</div>
    `;
    appendCardToChat(card);
    if (!invoke) return;
    try {
      const raw = await invoke('agent_pc_action', { action: 'system_stats' });
      const s = JSON.parse(raw);
      card.innerHTML = `
        <div class="la-card-head"><span>⚡ Monitor do Sistema</span><span>Windows</span></div>
        <div class="la-metrics">
          <div class="la-metric"><div class="la-metric-k">CPU</div><div class="la-metric-v">${esc(s.cpu)}%</div></div>
          <div class="la-metric"><div class="la-metric-k">RAM</div><div class="la-metric-v">${esc(s.ram_used_gb)}/${esc(s.ram_total_gb)}G</div></div>
          <div class="la-metric"><div class="la-metric-k">Disco C:</div><div class="la-metric-v">${esc(s.disk_free_gb)}G livres</div></div>
        </div>
        <div class="la-actions">
          <button type="button" class="la-btn" data-a="screenshot">📸 Tirar Print</button>
          <button type="button" class="la-btn" data-a="downloads">📁 Downloads</button>
        </div>
      `;
      card.querySelector('[data-a="screenshot"]').onclick = () => executeSafeAction('SCREENSHOT');
      card.querySelector('[data-a="downloads"]').onclick = () => renderFilesCard('downloads', '');
    } catch (err) {
      const bodyEl = card.querySelector('.la-card-body');
      if (bodyEl) bodyEl.textContent = String(err);
      else card.innerHTML = `<div class="la-card-head"><span>⚡ Monitor do Sistema</span><span>Erro</span></div><div class="la-card-body">${esc(String(err))}</div>`;
    }
  }

  async function renderFilesCard(folder = 'downloads', query = '') {
    const card = document.createElement('div');
    card.className = 'la-card';
    card.innerHTML = `
      <div class="la-card-head"><span>📁 Arquivos · ${esc(folder)}</span><span>${query ? esc(query) : 'Recentes'}</span></div>
      <div class="la-card-body">Buscando...</div>
    `;
    appendCardToChat(card);
    if (!invoke) return;
    try {
      const files = await invoke('agent_list_files', { folder, query: query || null });
      const body = card.querySelector('.la-card-body');
      if (!files || !files.length) {
        body.textContent = 'Nenhum arquivo encontrado nessa pasta.';
        return;
      }
      body.innerHTML = '<div style="display:flex; flex-direction:column; gap:5px;">' + files.slice(0, 8).map((f) => `
        <div class="la-file-row">
          <span class="la-file-name" title="${esc(f.path)}">${f.is_dir ? '📂' : '📄'} ${esc(f.name)}</span>
          <span class="la-file-size">${fmtSize(f.size_bytes)}</span>
          <button type="button" class="la-btn danger" style="padding:3px 7px; font-size:10px;" data-trash="${esc(f.path)}" data-fname="${esc(f.name)}">Lixeira</button>
        </div>
      `).join('') + '</div>';
      body.querySelectorAll('[data-trash]').forEach((b) => {
        b.onclick = () => renderConfirmCard('TRASH_FILE', b.dataset.trash, `Enviar "${b.dataset.fname}" para a Lixeira?`);
      });
    } catch (err) {
      const body = card.querySelector('.la-card-body');
      if (body) body.textContent = String(err);
    }
  }

  function renderConfirmCard(kind, arg, title) {
    const card = document.createElement('div');
    card.className = 'la-card danger';
    card.innerHTML = `
      <div class="la-card-head"><span>🛡 Confirmação de Segurança</span><span>Aguardando</span></div>
      <div class="la-card-body">${esc(title)}</div>
      <div class="la-actions">
        <button type="button" class="la-btn danger" data-c="yes">Confirmar</button>
        <button type="button" class="la-btn" data-c="no">Cancelar</button>
      </div>
    `;
    card.querySelector('[data-c="no"]').onclick = () => {
      card.classList.remove('danger');
      card.querySelector('.la-actions').innerHTML = '<span style="font-size:11px; color:var(--muted);">Ação cancelada.</span>';
    };
    card.querySelector('[data-c="yes"]').onclick = async () => {
      const actBox = card.querySelector('.la-actions');
      actBox.innerHTML = '<span style="font-size:11px; color:var(--accent);">Executando...</span>';
      try {
        let msg = 'Concluído!';
        if (kind === 'LOCK_SCREEN' && invoke) msg = await invoke('agent_pc_action', { action: 'lock_screen' });
        else if (kind === 'SLEEP_PC' && typeof schedulePcSleep === 'function') {
          const mins = Math.max(1, parseInt(arg || '30', 10) || 30);
          await schedulePcSleep(mins);
          msg = `Desligamento agendado em ${mins} min.`;
        } else if (kind === 'ORGANIZE_DOWNLOADS' && invoke) {
          msg = await invoke('agent_organize_downloads', { preview: false });
        } else if (kind === 'TRASH_FILE' && invoke) {
          msg = await invoke('agent_move_to_trash', { path: arg });
        } else {
          throw new Error('Ação indisponível neste ambiente.');
        }
        logAction(kind + ': ' + msg);
        card.classList.remove('danger');
        actBox.innerHTML = `<span style="font-size:11px; color:#4ade80; font-weight:700;">✓ ${esc(msg)}</span>`;
        if (typeof hopPill === 'function') hopPill();
      } catch (err) {
        actBox.innerHTML = `<span style="font-size:11px; color:#f87171;">Erro: ${esc(String(err))}</span>`;
      }
    };
    appendCardToChat(card);
  }

  async function executeSafeAction(kind, arg = '') {
    if (!invoke) return null;
    const cleanKind = String(kind || '').trim().toUpperCase();
    const cleanArg = String(arg || '').trim();
    try {
      if (cleanKind === 'OPEN_APP') {
        const res = await invoke('agent_launch_app', { target: cleanArg });
        logAction('Abriu aplicativo: ' + cleanArg);
        return res;
      }
      if (cleanKind === 'STREAMING' && typeof openLumoStreaming === 'function') {
        const map = {
          netflix: ['https://www.netflix.com', 'Netflix'],
          max: ['https://play.max.com', 'Max'],
          disney: ['https://www.disneyplus.com', 'Disney+'],
          prime: ['https://www.primevideo.com', 'Prime Video'],
          crunchyroll: ['https://www.crunchyroll.com', 'Crunchyroll'],
          globoplay: ['https://globoplay.globo.com', 'Globoplay'],
          youtube: ['https://www.youtube.com', 'YouTube'],
          twitch: ['https://www.twitch.tv', 'Twitch']
        };
        const hit = map[cleanArg.toLowerCase()];
        if (hit) {
          await openLumoStreaming(hit[0], hit[1]);
          return `Abrindo ${hit[1]} no Lumo Video.`;
        }
      }
      if (cleanKind === 'MEDIA' && typeof sendMedia === 'function') {
        sendMedia(cleanArg || 'play_pause');
        return 'Controle de mídia enviado.';
      }
      if (cleanKind === 'VOLUME') {
        const vLow = cleanArg.toLowerCase();
        const a = vLow === 'down' ? 'volume_down' : vLow === 'mute' ? 'volume_mute' : 'volume_up';
        return await invoke('agent_pc_action', { action: a });
      }
      if (cleanKind === 'SCREENSHOT') {
        const saved = await invoke('agent_pc_action', { action: 'screenshot' });
        return `Print salvo em ${saved}`;
      }
      if (cleanKind === 'ADD_TASK' && cleanArg) {
        const inp = document.getElementById('new-task-input');
        if (inp) {
          const before = getTasksSafe().length;
          inp.value = cleanArg;
          const f = inp.closest('form');
          if (f) f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
          const after = getTasksSafe().length;
          return after > before ? `Tarefa adicionada: "${cleanArg}"` : 'Não foi possível adicionar a tarefa (limite do plano atingido).';
        }
      }
    } catch (err) {
      return 'Aviso: ' + String(err);
    }
    return null;
  }

  // --- API conectada ao executePrompt do src/app.js ---
  window.LumoAgent = {
    enrichPrompt(finalPrompt, rawUserPrompt) {
      const mems = loadMemories();
      const tasks = getTasksSafe().filter((t) => !t.done).slice(0, 5).map((t) => t.text);
      const userPrompt = String(finalPrompt || '');
      // Reserva orçamento para que ask_gemini (limite 8000 chars) nunca corte a pergunta do usuário
      const memBudget = Math.max(400, Math.min(1800, 6200 - userPrompt.length));
      const memLines = [];
      let memUsed = 0;
      for (const m of mems.slice().reverse()) {
        const line = '- ' + m.text;
        if (memUsed + line.length + 1 > memBudget) break;
        memLines.unshift(line);
        memUsed += line.length + 1;
      }
      const memBlock = memLines.length ? memLines.join('\n') : '(nenhuma ainda)';
      const taskBlock = tasks.length ? tasks.join('; ').slice(0, 320) : 'nenhuma';
      const nowStr = new Date().toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });

      const sys = [
        '[LUMO_AGENT_PROTOCOL]',
        `Agora: ${nowStr} | Tarefas abertas: ${taskBlock}`,
        `Memória de longo prazo sobre o usuário:\n${memBlock}`,
        'Se o usuário pedir uma ação no PC, painel ou para lembrar algo, responda de forma curta e natural e adicione ao FINAL da resposta apenas as tags necessárias:',
        '- [[CARD:BRIEFING]] (resumo/panorama do dia, clima)',
        '- [[CARD:TASKS]] (ver tarefas)',
        '- [[CARD:SYSTEM]] (status CPU/RAM/disco do PC)',
        '- [[CARD:FILES:downloads|termo]] (buscar arquivos em downloads, documents, desktop ou pictures)',
        '- [[ACTION:OPEN_APP:nome]] (notepad, calc, explorer, downloads, settings, chrome, edge, spotify, discord, steam, vscode, whatsapp, paint, taskmgr)',
        '- [[ACTION:STREAMING:netflix|max|disney|prime|crunchyroll|globoplay|youtube|twitch]]',
        '- [[ACTION:MEDIA:play_pause|next|prev]] | [[ACTION:VOLUME:up|down|mute]] | [[ACTION:SCREENSHOT]]',
        '- [[ACTION:ADD_TASK:texto da tarefa]]',
        '- [[CONFIRM:LOCK_SCREEN]] | [[CONFIRM:SLEEP_PC:30]] | [[CONFIRM:ORGANIZE_DOWNLOADS]] (organizar Downloads por tipo; sempre pedir confirmação)',
        '- [[REMEMBER:fato curto]] (somente quando o usuário pedir para lembrar ou revelar preferência duradoura)',
        '[/LUMO_AGENT_PROTOCOL]'
      ].join('\n');

      return sys + '\n\n' + userPrompt;
    },

    async processReply(replyText, rawUserPrompt) {
      let clean = String(replyText || '');
      const actions = [];
      const tagRx = /\[\[(CARD|ACTION|CONFIRM|REMEMBER):([^\]]+)\]\]/gi;
      clean = clean.replace(tagRx, (_, type, payload) => {
        actions.push({ type: String(type).toUpperCase(), payload: payload.trim() });
        return '';
      }).trim();

      // Fallback inteligente se o usuário pedir diretamente algo visual e o modelo esquecer a tag
      const low = String(rawUserPrompt || '').toLowerCase();
      if (!actions.length) {
        if (/\b(briefing|panorama do dia|como est[aá] meu dia|resumo do dia)\b/.test(low)) {
          actions.push({ type: 'CARD', payload: 'BRIEFING' });
        } else if (/\b(status do pc|uso de cpu|uso de ram|sa[uú]de do pc)\b/.test(low)) {
          actions.push({ type: 'CARD', payload: 'SYSTEM' });
        } else if (/\b(minhas tarefas|quais tarefas|ver tarefas)\b/.test(low)) {
          actions.push({ type: 'CARD', payload: 'TASKS' });
        }
      }

      return {
        text: clean || 'Feito!',
        runWidgets: async () => {
          for (const a of actions) {
            if (a.type === 'REMEMBER') {
              if (addMemory(a.payload)) {
                const chip = document.createElement('div');
                chip.className = 'la-chip-note';
                chip.textContent = '🧠 Memória salva: ' + a.payload;
                appendCardToChat(chip);
              }
            } else if (a.type === 'CARD') {
              const up = a.payload.toUpperCase();
              if (up === 'BRIEFING') await renderBriefingCard(false);
              else if (up === 'TASKS') renderTasksCard();
              else if (up === 'SYSTEM') await renderSystemCard();
              else if (up.startsWith('FILES:')) {
                const [folder, q] = a.payload.slice(6).split('|');
                await renderFilesCard((folder || 'downloads').trim(), (q || '').trim());
              }
            } else if (a.type === 'ACTION') {
              const colon = a.payload.indexOf(':');
              const k = (colon === -1 ? a.payload : a.payload.slice(0, colon)).trim();
              const v = (colon === -1 ? '' : a.payload.slice(colon + 1)).trim();
              const note = await executeSafeAction(k, v);
              if (note) {
                const chip = document.createElement('div');
                chip.className = 'la-chip-note';
                chip.textContent = '⚡ ' + note;
                appendCardToChat(chip);
              }
            } else if (a.type === 'CONFIRM') {
              const up = a.payload.toUpperCase();
              if (up === 'LOCK_SCREEN') {
                renderConfirmCard('LOCK_SCREEN', '', 'Deseja bloquear a tela do Windows agora?');
              } else if (up === 'ORGANIZE_DOWNLOADS') {
                let prev = 'Organizar os arquivos de Downloads em pastas por tipo?';
                try { if (invoke) prev = await invoke('agent_organize_downloads', { preview: true }); } catch (_) {}
                renderConfirmCard('ORGANIZE_DOWNLOADS', '', 'Organizar Downloads? ' + prev);
              } else if (up.startsWith('SLEEP_PC')) {
                const mins = (a.payload.split(':')[1] || '30').trim();
                renderConfirmCard('SLEEP_PC', mins, `Agendar desligamento do PC em ${mins} minutos?`);
              }
            }
          }
        }
      };
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAgentToolbar);
  else mountAgentToolbar();
})();
