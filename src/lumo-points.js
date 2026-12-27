// === LUMO PONTOS: use o Lumo, acumule e troque por cosméticos ===
(function initLumoPoints() {
  const CATALOG = [
    { id: 'skin-neon', name: 'Skin Neon', cost: 100 },
    { id: 'skin-galaxia', name: 'Skin Galáxia', cost: 200 },
    { id: 'skin-ouro', name: 'Skin Ouro', cost: 350 },
    { id: 'acessorio-oculos', name: 'Óculos de sol', cost: 80 },
    { id: 'acessorio-chapeu', name: 'Chapéu festa', cost: 120 },
    { id: 'efeito-brilho', name: 'Efeito brilho', cost: 150 }
  ];
  const slotOf = (id) => id.startsWith('skin-') ? 'skin' : (id.startsWith('acessorio-') ? 'acessorio' : 'efeito');
  const load = () => {
    let raw = {};
    try { raw = JSON.parse(localStorage.getItem('lumo_points') || '{}') || {}; } catch (_) { raw = {}; }
    const balance = Number.isFinite(Number(raw.balance)) ? Math.max(0, Math.floor(Number(raw.balance))) : 0;
    const owned = Array.isArray(raw.owned) ? [...new Set(raw.owned.filter((id) => CATALOG.some((i) => i.id === id)))] : [];
    const slots = { skin: '', acessorio: '', efeito: '' };
    if (raw.equippedSlots && typeof raw.equippedSlots === 'object') {
      for (const k of Object.keys(slots)) {
        const id = raw.equippedSlots[k];
        if (typeof id === 'string' && slotOf(id) === k && CATALOG.some((i) => i.id === id)) slots[k] = id;
      }
    } else if (typeof raw.equipped === 'string' && CATALOG.some((i) => i.id === raw.equipped)) {
      slots[slotOf(raw.equipped)] = raw.equipped; // migração do slot único antigo
    }
    const taskEarned = Number.isFinite(Number(raw.taskEarned)) ? Math.max(0, Math.floor(Number(raw.taskEarned))) : 0;
    return { balance, owned, lastDay: typeof raw.lastDay === 'string' ? raw.lastDay : '', equippedSlots: slots, taskDay: typeof raw.taskDay === 'string' ? raw.taskDay : '', taskEarned };
  };
  const save = (s) => localStorage.setItem('lumo_points', JSON.stringify(s));
  const pro = () => (typeof isPro !== 'undefined' && isPro) || localStorage.getItem('lumo_pro') === 'true';

  function earn(amount, reason) {
    const amt = Math.floor(Number(amount));
    if (!Number.isFinite(amt) || amt === 0) return;
    const s = load();
    s.balance = Math.max(0, s.balance + amt);
    save(s);
    render();
    if (typeof say === 'function') say('+' + amt + ' pontos Lumo (' + reason + ')', 2600, true);
  }

  const todayKey = () => { const n = new Date(); return n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0'); }; // dia local, não UTC

  // Pontos por tarefa com teto diário: apagar e recriar a mesma tarefa não vira farm.
  const TASK_POINTS = 5, TASK_DAILY_CAP = 25;
  function earnTask() {
    const s = load();
    const today = todayKey();
    if (s.taskDay !== today) { s.taskDay = today; s.taskEarned = 0; }
    if (s.taskEarned >= TASK_DAILY_CAP) {
      save(s);
      if (typeof say === 'function') say('Teto diário de pontos por tarefas atingido. Amanhã tem mais!', 3000, true);
      return false;
    }
    const amt = Math.min(TASK_POINTS, TASK_DAILY_CAP - s.taskEarned);
    s.taskEarned += amt;
    s.balance += amt;
    save(s);
    render();
    if (typeof say === 'function') say('+' + amt + ' pontos Lumo (tarefa concluída)', 2600, true);
    return true;
  }

  // Bônus diário por abrir o Lumo
  const today = todayKey();
  const s0 = load();
  if (s0.lastDay !== today) { s0.lastDay = today; s0.balance += 10; save(s0); }

  function render() {
    const box = document.getElementById('lumo-points-box');
    if (!box) return;
    const s = load();
    box.innerHTML = `
      <div class="label-xs">Pontos Lumo: ${s.balance} pontos acumulados${pro() ? ' · tudo liberado no seu plano' : ''}</div>
      <div style="font-size:11px;color:var(--muted);margin:4px 0 8px;">Ganhe pontos usando o Lumo todo dia e troque por skins e cosméticos. Quem tem plano já tem tudo.</div>
      ${CATALOG.map((item) => {
        const owned = pro() || s.owned.includes(item.id);
        return `<div style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:12px;">
          <span>${item.name}</span>
          ${owned ? `<button type="button" class="btn-primary" data-equip="${item.id}" aria-pressed="${s.equippedSlots[slotOf(item.id)] === item.id}">${s.equippedSlots[slotOf(item.id)] === item.id ? 'Equipado' : 'Equipar'}</button>` : `<button type="button" class="btn-primary" data-buy="${item.id}">${item.cost} pts</button>`}
        </div>`;
      }).join('')}`;
    box.querySelectorAll('[data-equip]').forEach((b) => { b.onclick = () => { const st = load(); const slot = slotOf(b.dataset.equip); st.equippedSlots[slot] = st.equippedSlots[slot] === b.dataset.equip ? '' : b.dataset.equip; save(st); render(); applyCosmetics(); }; });
    box.querySelectorAll('[data-buy]').forEach((b) => {
      b.onclick = () => {
        const item = CATALOG.find((x) => x.id === b.dataset.buy);
        const st = load();
        if (!item || st.balance < item.cost) { if (typeof say === 'function') say('Pontos insuficientes ainda. Continue usando o Lumo!', 3000, true); return; }
        st.balance -= item.cost;
        if (!st.owned.includes(item.id)) st.owned.push(item.id);
        save(st);
        render();
        if (typeof say === 'function') say(item.name + ' liberado!', 3000, true);
        if (typeof hopPill === 'function') hopPill();
        applyCosmetics();
      };
    });
  }

  function mount() {
    const host = document.getElementById('v38-pane-points') || document.getElementById('view-aparencia') || document.getElementById('autohide-toggle')?.closest('.card');
    if (!host || document.getElementById('lumo-points-box')) return;
    const box = document.createElement('div');
    box.id = 'lumo-points-box';
    box.className = 'card'; box.style.marginTop = '10px';
    host.appendChild(box);
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
  function applyCosmetics() {
    const pill = document.getElementById('lumo-pill');
    if (!pill) return;
    const st = load();
    const equipped = Object.values(st.equippedSlots || {}).filter((id) => id && (pro() || st.owned.includes(id)));
    ['skin-neon', 'skin-galaxia', 'skin-ouro', 'efeito-brilho'].forEach((id) => pill.classList.toggle(id, equipped.includes(id)));
    const accGlyph = equipped.includes('acessorio-chapeu') ? '🎉' : (equipped.includes('acessorio-oculos') ? '🕶️' : '');
    let acc = document.getElementById('lumo-accessory');
    if (accGlyph) {
      if (!acc) {
        acc = document.createElement('div');
        acc.id = 'lumo-accessory';
        acc.style.cssText = 'position:absolute;top:-14px;right:-6px;font-size:18px;pointer-events:none;z-index:5;';
        pill.style.position = pill.style.position || 'relative';
        pill.appendChild(acc);
      }
      acc.textContent = accGlyph;
    } else if (acc) {
      acc.remove();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyCosmetics);
  else applyCosmetics();
  window.LumoPoints = { earn, earnTask, balance: () => load().balance, owned: () => load().owned, applyCosmetics };
})();
