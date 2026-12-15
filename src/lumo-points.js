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
  const load = () => { try { return JSON.parse(localStorage.getItem('lumo_points') || '{"balance":0,"owned":[],"lastDay":""}'); } catch (_) { return { balance: 0, owned: [], lastDay: '' }; } };
  const save = (s) => localStorage.setItem('lumo_points', JSON.stringify(s));
  const pro = () => (typeof isPro !== 'undefined' && isPro) || localStorage.getItem('lumo_pro') === 'true';

  function earn(amount, reason) {
    const s = load();
    s.balance += amount;
    save(s);
    render();
    if (typeof say === 'function') say('+' + amount + ' pontos Lumo (' + reason + ')', 2600, true);
  }

  // Bônus diário por abrir o Lumo
  const today = new Date().toISOString().slice(0, 10);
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
          ${owned ? `<button type="button" class="btn-primary" data-equip="${item.id}">${s.equipped === item.id ? 'Equipado' : 'Equipar'}</button>` : `<button type="button" class="btn-primary" data-buy="${item.id}">${item.cost} pts</button>`}
        </div>`;
      }).join('')}`;
    box.querySelectorAll('[data-equip]').forEach((b) => { b.onclick = () => { const st = load(); st.equipped = st.equipped === b.dataset.equip ? '' : b.dataset.equip; save(st); render(); applyCosmetics(); }; });
    box.querySelectorAll('[data-buy]').forEach((b) => {
      b.onclick = () => {
        const item = CATALOG.find((x) => x.id === b.dataset.buy);
        const st = load();
        if (!item || st.balance < item.cost) { if (typeof say === 'function') say('Pontos insuficientes ainda. Continue usando o Lumo!', 3000, true); return; }
        st.balance -= item.cost;
        st.owned.push(item.id);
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
    const equipped = load().equipped || ''; const owned = equipped ? [equipped] : [];
    ['skin-neon','skin-galaxia','skin-ouro','efeito-brilho'].forEach((id) => pill.classList.toggle(id, owned.includes(id)));
    let acc = document.getElementById('lumo-accessory');
    if (!acc) {
      acc = document.createElement('div');
      acc.id = 'lumo-accessory';
      acc.style.cssText = 'position:absolute;top:-14px;right:-6px;font-size:18px;pointer-events:none;z-index:5;';
      pill.style.position = pill.style.position || 'relative';
      pill.appendChild(acc);
    }
    acc.textContent = owned.includes('acessorio-chapeu') ? '🎉' : (owned.includes('acessorio-oculos') ? '🕶️' : '');
  }
  setTimeout(applyCosmetics, 1500);
  window.LumoPoints = { earn, balance: () => load().balance, owned: () => load().owned, applyCosmetics };
})();
