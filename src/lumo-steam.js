// === LUMO STEAM: perfil público, status e jogos mais jogados ===
(function initLumoSteam() {
  const API = typeof API_BASE !== 'undefined' ? API_BASE : 'https://lumo-ai.sivavieiravitor.workers.dev';
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function mount() {
    const view = document.getElementById('view-resumo') || document.querySelector('.view');
    if (!view || document.getElementById('lumo-steam-card')) return;
    const card = document.createElement('div');
    card.className = 'card';
    card.id = 'lumo-steam-card';
    const saved = localStorage.getItem('lumo_steam_id') || '';
    card.innerHTML = `
      <div class="label-xs">Steam</div>
      <div style="display:flex;gap:6px;margin:6px 0;">
        <input type="text" id="ls-id" placeholder="Seu perfil Steam (nome ou ID)" value="${esc(saved)}" style="flex:1;" />
        <button type="button" class="btn-primary" id="ls-load">Ver perfil</button>
      </div>
      <div id="ls-box" style="font-size:12px;color:var(--muted);">Informe seu perfil público pra ver status e jogos mais jogados.</div>`;
    (view.querySelector('.home-scroll') || view).appendChild(card);
    document.getElementById('ls-load').onclick = load;
    if (saved) load();
  }

  async function load() {
    const id = document.getElementById('ls-id')?.value?.trim();
    const box = document.getElementById('ls-box');
    if (!id || !box) return;
    localStorage.setItem('lumo_steam_id', id);
    box.textContent = 'Buscando perfil...';
    try {
      const r = await fetch(API + '/steam/profile?id=' + encodeURIComponent(id), { headers: { 'X-Lumo-Client': 'lumo-desktop-v1' } });
      const d = await r.json().catch(() => ({}));
      if (!d.ok) { box.textContent = 'Perfil não encontrado ou privado.'; return; }
      box.innerHTML = `<strong style="color:var(--text)">${esc(d.name)}</strong> · ${esc(d.status || d.state || '')}` +
        (d.games?.length ? '<br>' + d.games.map((g) => `${esc(g.name)} (${esc(g.hours)}h)`).join(' · ') : '');
    } catch (_) { box.textContent = 'Sem conexão agora.'; }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
