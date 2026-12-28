#!/usr/bin/env node
/**
 * Suite mínima de verificação estática, unitária e de identidade do Lumo.
 * Execução: node scripts/verify-lumo.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}\n    -> ${err.message}`);
    failed++;
  }
}

console.log('=== Verificação Lumo (sintaxe, unidade, identidade e segurança) ===\n');

// 1. Sintaxe JS de todos os scripts desktop e mobile
const jsFiles = [
  ...fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.js')).map((f) => path.join('src', f)),
  ...fs.readdirSync(path.join(ROOT, 'docs/app')).filter((f) => f.endsWith('.js')).map((f) => path.join('docs/app', f))
];

test(`Sintaxe JS válida em todos os ${jsFiles.length} arquivos`, () => {
  for (const rel of jsFiles) {
    execFileSync(process.execPath, ['--check', path.join(ROOT, rel)], { stdio: 'pipe' });
  }
});

// 2. Avaliador aritmético seguro sem Function()/eval()
test('Nenhum Function() ou eval() nos scripts desktop src/*.js', () => {
  for (const rel of jsFiles.filter((f) => f.startsWith('src/'))) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(/\bnew\s+Function\s*\(|\bFunction\s*\(|\beval\s*\(/.test(code), false, `Encontrado eval/Function em ${rel}`);
  }
});

test('lumoSafeEvalMath avalia aritmética válida e rejeita injeções', () => {
  const appCode = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8');
  const m = appCode.match(/function lumoSafeEvalMath\(expr\) \{[\s\S]*?\n\}/);
  assert.ok(m, 'lumoSafeEvalMath não encontrada em src/app.js');
  const ctx = {};
  vm.runInNewContext(`${m[0]}; this.fn = lumoSafeEvalMath;`, ctx);
  const fn = ctx.fn;
  assert.equal(fn('2 + 3 * 4'), 14);
  assert.equal(fn('(2 + 3) * 4'), 20);
  assert.equal(fn('2 ** 3 ** 2'), 512);
  assert.equal(fn('-5 + 10.5'), 5.5);
  assert.equal(fn('10 % 3'), 1);
  assert.ok(Number.isNaN(fn('10 / 0')));
  assert.ok(Number.isNaN(fn('alert(1)')));
  assert.ok(Number.isNaN(fn('process.exit(1)')));
  assert.ok(Number.isNaN(fn('(1+2')));
});

// 3. Sanitização de backup preserva preferências de cor/skin e exclui dados sensíveis
test('Backup preserva cores/skins do usuário e exclui lumo_wp_boot, licenças e pixKey', () => {
  const appCode = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8');
  const m = appCode.match(/const BACKUP_SKIP_KEY =[\s\S]*?function sanitizeBackupValue\(k, v\) \{[\s\S]*?\n\}/);
  assert.ok(m, 'Helpers de backup não encontrados em src/app.js');
  const ctx = {};
  vm.runInNewContext(`${m[0]}; this.isBackupKey = isBackupKey; this.sanitizeBackupValue = sanitizeBackupValue;`, ctx);

  // Preferências que DEVEM ser preservadas
  for (const keep of ['lumo_theme', 'lumo_custom_hex', 'lumo_skin', 'lumo_capsule_skin', 'lumo_eyestyle', 'lumo_points', 'lumo_reduced_motion']) {
    assert.equal(ctx.isBackupKey(keep), true, `Chave ${keep} deveria ser preservada no backup`);
  }
  // Dados sensíveis / plano que NUNCA podem entrar no backup
  for (const drop of ['lumo_wp_boot', 'lumo_pro', 'lumo_license_key', 'lumo_sync_token', 'lumo_sp_tokens', 'lumo_stream_twitch_auth_v1']) {
    assert.equal(ctx.isBackupKey(drop), false, `Chave ${drop} não deveria entrar no backup`);
  }
  const cleaned = JSON.parse(ctx.sanitizeBackupValue('lumo_stream_cfg_v1', JSON.stringify({ channel: 'teste', pixKey: 'segredo-simulado', noGameMode: true })));
  assert.equal(cleaned.channel, 'teste');
  assert.equal(cleaned.noGameMode, true);
  assert.equal('pixKey' in cleaned, false, 'pixKey deveria ser removido do backup');
});

// 4. Escape HTML / CSS e orçamento de prompt do Agente
test('lumo-agent.js escapa aspas duplas/simples e protege prompt do usuário', () => {
  const code = fs.readFileSync(path.join(ROOT, 'src/lumo-agent.js'), 'utf8');
  const m = code.match(/function esc\(s\) \{[\s\S]*?\n  \}/);
  assert.ok(m, 'esc() não encontrada em lumo-agent.js');
  const ctx = {};
  vm.runInNewContext(`${m[0]}; this.esc = esc;`, ctx);
  assert.equal(ctx.esc(`"a" 'b' <c> &`), '&quot;a&quot; &#39;b&#39; &lt;c&gt; &amp;');
  assert.ok(code.includes('memBudget'), 'Orçamento de memória no enrichPrompt ausente');
});

test('chat-ux.js protege <code> inline contra formatação de asteriscos', () => {
  const code = fs.readFileSync(path.join(ROOT, 'src/chat-ux.js'), 'utf8');
  const m = code.match(/function escHtml\(s\)[\s\S]*?function renderInlineMarkdown\(raw\) \{[\s\S]*?\n  \}/);
  assert.ok(m, 'renderInlineMarkdown não encontrada em chat-ux.js');
  const ctx = {};
  vm.runInNewContext(`${m[0]}; this.md = renderInlineMarkdown;`, ctx);
  assert.equal(ctx.md('Use `a * b * c` e 2 * 3 * 4 e *italico*'), 'Use <code>a * b * c</code> e 2 * 3 * 4 e <em>italico</em>');
});

// 5. Integridade da identidade intocável e acessibilidade reduced-motion
test('Identidade preservada: âmbar, cápsula parada, musicBob 0.12s fora da dança e lumoJamBob restaurado', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/lumo.css'), 'utf8');
  assert.ok(css.includes('--accent: #f6b974'), 'Cor original âmbar #f6b974 ausente');
  assert.ok(css.includes('@keyframes musicBob'), '@keyframes musicBob ausente');
  assert.ok(/\.face\.music \.eye\.right \{ animation-delay: 0\.12s; \}/.test(css), 'Delay original 0.12s do olho direito fora da dança ausente');
  assert.ok(css.includes('@keyframes lumoJamBob'), '@keyframes lumoJamBob ausente');
  assert.ok(/#lumo-pill\.expr-jamming #lumo-face \{\s*animation: lumoJamBob/.test(css), 'Balanço do rosto no Jam não restaurado');
  assert.equal(/#lumo-pill\.dancing\s*\{\s*animation:\s*none\s*!important/.test(css), false, 'Override !important em #lumo-pill.dancing não deve esmagar animações/reduced-motion');
  assert.equal(/#lumo-pill\.dancing\s+\.eye\s*\{[^}]*!important/.test(css), false, 'Override !important em #lumo-pill.dancing .eye não deve derrotar prefers-reduced-motion');
});

test('prefers-reduced-motion presente no Desktop, janelas auxiliares, PWA Mobile e Landing', () => {
  for (const rel of ['src/lumo.css', 'src/watch-party.css', 'src/stream-sidebar.css', 'docs/app/mobile-v42.css', 'docs/index.html']) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(txt.includes('prefers-reduced-motion: reduce'), `Falta prefers-reduced-motion em ${rel}`);
  }
});

// 6. Contrato IPC Rust <-> JS e CSP
test('CSP: data: em connect-src só p/ fetch(f.dataUrl) do Bolso; IPC bate 1-para-1 com lib.rs', () => {
  const conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri/tauri.conf.json'), 'utf8'));
  const csp = conf.app.security.csp;
  // data: é dependência real: app.js/docs.js fazem fetch(f.dataUrl) nos
  // arquivos do Bolso. Sem isso o leitor/conversor quebra. Não remover.
  assert.ok(/connect-src[^;]*\bdata:/.test(csp), 'data: ausente em connect-src da CSP');
  const bolso = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'src/docs.js'), 'utf8');
  assert.ok(bolso.includes('fetch(f.dataUrl)'), 'fetch(f.dataUrl) sumiu: reavaliar data: na CSP');

  const rs = fs.readFileSync(path.join(ROOT, 'src-tauri/src/lib.rs'), 'utf8');
  const mh = rs.match(/generate_handler!\[([\s\S]*?)\]/);
  assert.ok(mh, 'generate_handler! não encontrado');
  const rustCmds = new Set(mh[1].split(',').map((s) => s.trim()).filter(Boolean));
  const jsCorpus = jsFiles.filter((f) => f.startsWith('src/')).map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  const invoked = new Set([...jsCorpus.matchAll(/invoke\(\s*['"]([a-z0-9_]+)['"]/g)].map((m) => m[1]));
  for (const cmd of invoked) {
    assert.ok(rustCmds.has(cmd), `Comando JS '${cmd}' não existe em generate_handler![]`);
  }
  assert.ok(rs.includes('fn navigate_lumo_stream(webview: tauri::Webview'), 'navigate_lumo_stream deve aceitar tauri::Webview');
  assert.ok(rs.includes('fn toggle_stream_sidebar(webview: tauri::Webview'), 'toggle_stream_sidebar deve aceitar tauri::Webview');
  assert.ok(rs.includes('fn get_session_token(webview: tauri::Webview'), 'get_session_token deve aceitar tauri::Webview');
});

// 7. Watch Party segurança de origem e cores
test('watch-party.js valida origem da API e sanitiza cores dos stickers', () => {
  const wp = fs.readFileSync(path.join(ROOT, 'src/watch-party.js'), 'utf8');
  assert.ok(wp.includes('ALLOWED_API_ORIGINS'), 'Whitelist de origem ausente em watch-party.js');
  assert.ok(wp.includes('safeHexColor'), 'Sanitizador de cor hex ausente em watch-party.js');
});

// 8. Varredura rápida contra segredos hardcoded acidentais
test('Nenhum padrão de segredo privado hardcoded no código', () => {
  const secretRx = /(AIza[0-9A-Za-z_-]{35}|sk-[a-zA-Z0-9]{24,}|ghp_[a-zA-Z0-9]{30,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)/;
  const checkFiles = [...jsFiles, 'src-tauri/src/lib.rs', 'src-tauri/tauri.conf.json', 'docs/CODEGRAPH-LUMO.md'];
  for (const rel of checkFiles) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(secretRx.test(txt), false, `Possível segredo privado detectado em ${rel}`);
  }
});

// 9. Gerador de QR Code 100% local e offline (zero vazamento para api.qrserver.com)
test('lumoLocalQrSvgDataUrl gera SVG ISO-18004 decodificável round-trip (v1, v4, v6, v7) sem api.qrserver.com', () => {
  for (const rel of jsFiles) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.equal(txt.includes('api.qrserver.com'), false, `Vazamento externo api.qrserver.com ainda presente em ${rel}`);
  }
  const appCode = fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8');
  const m = appCode.match(/function lumoLocalQrSvgDataUrl\(rawText\) \{[\s\S]*?\n\}/);
  assert.ok(m, 'lumoLocalQrSvgDataUrl não encontrada em src/app.js');
  const ctx = { TextEncoder };
  vm.runInNewContext(`${m[0]}; this.qr = lumoLocalQrSvgDataUrl;`, ctx);
  assert.equal(ctx.qr(''), '');
  assert.equal(ctx.qr('X'.repeat(300)), '', 'Texto acima do limite local (271 bytes) deve retornar vazio');

  // Decodificador round-trip independente a partir do SVG gerado + verificação de síndromes Reed-Solomon = 0
  const SPECS = [null, [7,[19]], [10,[34]], [15,[55]], [20,[80]], [26,[108]], [18,[68,68]], [20,[78,78]]];
  const ALIGN = [null, [], [6,18], [6,22], [6,26], [6,30], [6,34], [6,22,38]];
  const exp = new Uint8Array(512), log = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { exp[i] = exp[i + 255] = x; log[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
  const mul = (a, b) => (a && b) ? exp[log[a] + log[b]] : 0;

  function decodeQrSvg(dataUrl) {
    assert.ok(dataUrl.startsWith('data:image/svg+xml;utf8,'));
    const svg = decodeURIComponent(dataUrl.slice('data:image/svg+xml;utf8,'.length));
    const vb = Number(svg.match(/viewBox="0 0 (\d+) \1"/)[1]);
    const size = vb - 8;
    const ver = (size - 17) / 4;
    const mat = Array.from({ length: size }, () => new Uint8Array(size));
    for (const pm of svg.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) {
      mat[Number(pm[2]) - 4][Number(pm[1]) - 4] = 1;
    }
    // Verifica format word (0x77c4) nas duas cópias
    const tlCols = [0, 1, 2, 3, 4, 5, 7, 8], tlRows = [7, 5, 4, 3, 2, 1, 0];
    let fmt1 = 0, fmt2 = 0;
    for (let k = 0; k < 8; k++) fmt1 = (fmt1 << 1) | mat[8][tlCols[k]];
    for (let k = 0; k < 7; k++) fmt1 = (fmt1 << 1) | mat[tlRows[k]][8];
    for (let k = 0; k < 7; k++) fmt2 = (fmt2 << 1) | mat[size - 1 - k][8];
    for (let k = 0; k < 8; k++) fmt2 = (fmt2 << 1) | mat[8][size - 8 + k];
    assert.equal(fmt1, 0x77c4, 'Format info cópia 1 inválida');
    assert.equal(fmt2, 0x77c4, 'Format info cópia 2 inválida');
    assert.equal(mat[size - 8][8], 1, 'Dark module ausente');

    // Marca módulos funcionais para extrair o fluxo zigzag
    const isF = Array.from({ length: size }, () => new Uint8Array(size));
    const mark = (r, c) => { if (r >= 0 && r < size && c >= 0 && c < size) isF[r][c] = 1; };
    for (const [cr, cc] of [[0,0],[0,size-7],[size-7,0]]) {
      for (let dy = -1; dy <= 7; dy++) for (let dx = -1; dx <= 7; dx++) mark(cr + dy, cc + dx);
    }
    for (let i = 8; i < size - 8; i++) { mark(6, i); mark(i, 6); }
    for (const ar of ALIGN[ver]) for (const ac of ALIGN[ver]) {
      if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(ar + dy, ac + dx);
    }
    mark(size - 8, 8);
    for (let i = 0; i <= 8; i++) { mark(8, i); mark(i, 8); }
    for (let i = 0; i < 8; i++) { mark(8, size - 1 - i); if (i < 7) mark(size - 1 - i, 8); }
    if (ver >= 7) {
      for (let i = 0; i < 18; i++) { const a = Math.floor(i / 3), b = (i % 3) + size - 11; mark(a, b); mark(b, a); }
    }

    const rawBits = [];
    let up = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let s = 0; s < size; s++) {
        const r = up ? (size - 1 - s) : s;
        for (let dc = 0; dc < 2; dc++) {
          const c = right - dc;
          if (!isF[r][c]) rawBits.push(mat[r][c] ^ (((r + c) & 1) === 0 ? 1 : 0));
        }
      }
      up = !up;
    }
    const [ecLen, blocks] = SPECS[ver];
    const totalCw = blocks.reduce((a, b) => a + b, 0) + ecLen * blocks.length;
    const cws = [];
    for (let i = 0; i < totalCw; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | rawBits[i * 8 + j];
      cws.push(b);
    }
    // Desintercala blocos e valida síndromes Reed-Solomon == 0 em todos os pontos alpha^0..alpha^(ecLen-1)
    const dBlocks = blocks.map(() => []), eBlocks = blocks.map(() => []);
    let ptr = 0;
    const maxD = Math.max(...blocks);
    for (let c = 0; c < maxD; c++) for (let b = 0; b < blocks.length; b++) if (c < blocks[b]) dBlocks[b].push(cws[ptr++]);
    for (let c = 0; c < ecLen; c++) for (let b = 0; b < blocks.length; b++) eBlocks[b].push(cws[ptr++]);
    for (let b = 0; b < blocks.length; b++) {
      const poly = [...dBlocks[b], ...eBlocks[b]];
      for (let r = 0; r < ecLen; r++) {
        let syn = 0;
        for (const coeff of poly) syn = mul(syn, exp[r]) ^ coeff;
        assert.equal(syn, 0, `Síndrome RS não-zero no bloco ${b}, raiz ${r} (v${ver})`);
      }
    }
    const dataStream = dBlocks.flat();
    const dBits = [];
    for (const byte of dataStream) for (let j = 7; j >= 0; j--) dBits.push((byte >> j) & 1);
    const readBits = (off, n) => { let v = 0; for (let i = 0; i < n; i++) v = (v << 1) | dBits[off + i]; return v; };
    assert.equal(readBits(0, 4), 0b0100, 'Modo Byte (0100) esperado');
    const len = readBits(4, 8);
    const out = new Uint8Array(len);
    for (let i = 0; i < len; i++) out[i] = readBits(12 + i * 8, 8);
    return new TextDecoder().decode(out);
  }

  for (const sample of [
    'LUMO',
    'https://vitorsilva010.github.io/Lumo/app/?pair=LUMO-ABCDEF1234',
    'Texto com acentuação UTF-8: Olá Vitor & Rafael! Cápsula âmbar #f6b974 — 100% local e privado (v6 multi-block)!',
    'https://vitorsilva010.github.io/Lumo/?payload=' + 'Q'.repeat(102)
  ]) {
    assert.equal(decodeQrSvg(ctx.qr(sample)), sample);
  }
});

// 10. GameGuard resiliente a localStorage corrompido e sem falsos positivos em Explorer/Spotify/VS Code
test('game-guard.js ignora títulos de jogos em Explorer/Spotify/Code e detecta jogos reais/cloud', () => {
  const ggCode = fs.readFileSync(path.join(ROOT, 'src/game-guard.js'), 'utf8');
  const store = { lumo_custom_games: '{}', lumo_ignored_games: '"invalido"' };
  const sandbox = {
    window: {},
    localStorage: {
      getItem: (k) => store[k] ?? null,
      setItem: (k, v) => { store[k] = v; }
    },
    document: { getElementById: () => null },
    gameTipsDB: [{ name: 'Valorant', keys: ['valorant'], tips: ['Dica'] }]
  };
  sandbox.window = sandbox;
  vm.runInNewContext(ggCode, sandbox);
  assert.equal(sandbox.evaluateUniversalGame({ active_exe: 'explorer.exe', active_window: 'Valorant Clips', is_game: false }).detected, false);
  assert.equal(sandbox.evaluateUniversalGame({ active_exe: 'spotify.exe', active_window: 'Valorant Official Soundtrack', is_game: false }).detected, false);
  assert.equal(sandbox.evaluateUniversalGame({ active_exe: 'code.exe', active_window: 'valorant.rs', is_game: false }).detected, false);
  assert.equal(sandbox.evaluateUniversalGame({ active_exe: 'explorer.exe', active_window: 'GeForce NOW Prints', is_game: false }).detected, false);
  assert.equal(sandbox.evaluateUniversalGame({ active_exe: 'valorant-win64-shipping.exe', active_window: 'VALORANT', is_game: true, game_name: 'Valorant' }).detected, true);
  assert.equal(sandbox.evaluateUniversalGame({ active_exe: 'chrome.exe', active_window: 'Cyberpunk 2077 - GeForce NOW', is_game: false }).detected, true);
});

// 11. Invariantes visuais (drop alinhado ao padding real de 22px, grade original de 5 olhos, sem content-visibility em .card)
test('Invariantes visuais de CSS desktop e mobile verificados estaticamente', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/lumo.css'), 'utf8');
  assert.ok(/#drop-capsule\s*\{[^}]*top:\s*22px;/.test(css), '#drop-capsule deve alinhar em top: 22px com #app padding-top: 22px');
  assert.ok(/\.cs-grid\.eyes-grid\s*\{\s*grid-template-columns:\s*repeat\(5,\s*1fr\)/.test(css), '.eyes-grid deve voltar às 5 colunas originais');
  assert.equal(/\.card\s*\{\s*content-visibility:\s*auto/.test(css), false, '.card não deve ter content-visibility: auto que recorta popovers');
  assert.ok(css.includes('mask-image: url("data:image/svg+xml'), 'Onda musical da cápsula deve usar mask-image acoplado a var(--accent)');
  assert.ok(css.includes('#view-resumo .card { border-radius: var(--card-radius, 18px); }'), '#view-resumo .card deve respeitar --card-radius');

  const mobCss = fs.readFileSync(path.join(ROOT, 'docs/app/mobile-v42.css'), 'utf8');
  assert.ok(/main\s*\{[^}]*padding:\s*0\s*!important/.test(mobCss), 'main do PWA mobile não deve duplicar padding de .tab');
  assert.ok(mobCss.includes('.btn-primary'), '.btn-primary deve ter estilo consistente no PWA mobile');
  assert.ok(mobCss.includes('body.surface-light #lumo-speech'), 'Modo Claro do balão mobile deve existir');
});

// 12. Hardening Rust, CSP pdf.js exato, Conta Lumo sem getToken global e links delegados no Ping
test('Hardening de segurança Rust (sysinfo nativo, Known Folders, symlinks) e frontend', () => {
  const conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri/tauri.conf.json'), 'utf8'));
  const csp = conf.app.security.csp;
  assert.ok(csp.includes('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'), 'pdf.min.js exato deve constar na CSP');
  assert.equal(/script-src[^;]*https:\/\/cdnjs\.cloudflare\.com(?:\s|;)/.test(csp), false, 'Domínio cdnjs inteiro não deve ser aberto em script-src');
  const docsJs = fs.readFileSync(path.join(ROOT, 'src/docs.js'), 'utf8');
  assert.ok(docsJs.includes("s.integrity = 'sha384-"), 'pdf.js remoto sem trava SRI em docs.js');
  assert.ok(docsJs.includes("s.crossOrigin = 'anonymous'"), 'pdf.js SRI exige crossOrigin anonymous');

  const rs = fs.readFileSync(path.join(ROOT, 'src-tauri/src/lib.rs'), 'utf8');
  assert.equal(rs.includes('Get-CimInstance'), false, 'system_stats não deve invocar PowerShell Get-CimInstance');
  assert.ok(rs.includes('sysinfo::Disks::new_with_refreshed_list'), 'system_stats deve usar sysinfo::Disks nativo');
  assert.ok(rs.includes('.desktop_dir()') && rs.includes('.download_dir()'), 'Comandos de arquivos devem resolver Known Folders via PathResolver');
  assert.ok(rs.includes('std::fs::symlink_metadata(entry.path())'), 'Organizador de Downloads deve ignorar symlinks via symlink_metadata');

  const acc = fs.readFileSync(path.join(ROOT, 'src/lumo-account.js'), 'utf8');
  assert.equal(/getToken\s*:/.test(acc), false, 'window.LumoAccount não deve expor getToken bruto');
  const pf = fs.readFileSync(path.join(ROOT, 'src/ping-friends.js'), 'utf8');
  assert.equal(/pf-msg-link[^>]*onclick=/.test(pf), false, 'Links do chat Ping devem usar delegação sem onclick inline');
});

// 13. Deduplicação de loops em segundo plano e sincronismo da grade de 8 tiles
test('Clipboard sem polling duplicado, soneca/sacudida Pro restauradas com guardas e sem guardar segredo', () => {
  const alivePro = fs.readFileSync(path.join(ROOT, 'src/lumo-alive-pro.js'), 'utf8');
  assert.equal(alivePro.includes('setInterval(pollClipboardOnce'), false, 'Polling duplicado de clipboard deve ser removido de lumo-alive-pro.js');
  assert.ok(alivePro.includes('lumo-clipboard-seen'), 'lumo-alive-pro.js deve escutar lumo-clipboard-seen');
  assert.ok(alivePro.includes("setAliveExpression('sleepy', 0)"), 'Soneca automática Pro não restaurada');
  assert.ok(alivePro.includes("setAliveExpression('dizzy', 2300)"), 'Sacudida Pro não restaurada');
  assert.ok(alivePro.includes("face.classList.contains('dizzy')"), 'Sacudida Pro sem guarda contra duplicar o app.js');
  assert.ok(alivePro.includes('function looksLikeSecret(text)'), 'Purga de segredo do clipboard ausente');
  assert.ok(alivePro.includes('if (looksLikeSecret(text)) return;'), 'Clipboard aceita segredo na entrada');
  const mSecret = alivePro.match(/function looksLikeSecret\(text\) \{[\s\S]*?\n  \}/);
  assert.ok(mSecret, 'looksLikeSecret não extraível');
  const ctxSecret = {};
  vm.runInNewContext(`${mSecret[0]}; this.fn = looksLikeSecret;`, ctxSecret);
  assert.equal(ctxSecret.fn('sk-abc123456789'), true);
  assert.equal(ctxSecret.fn('senha: exemplo'), true);
  assert.equal(ctxSecret.fn('https://exemplo.com/pagina'), false);
  assert.equal(ctxSecret.fn('texto comum copiado'), false);
  const streamJs = fs.readFileSync(path.join(ROOT, 'src/lumo-stream.js'), 'utf8');
  assert.ok(streamJs.includes("byId('tile-video')"), 'ensureStreamTile deve preservar posição de tile-video');
});

// 14. Correções da revisão: Watch Party mantém cor, barra única e versão 4.2.26
test('Watch Party mantém cor anterior, barra única visível e versão 4.2.26 consistente', () => {
  const wp = fs.readFileSync(path.join(ROOT, 'src/watch-party.js'), 'utf8');
  assert.ok(wp.includes('safeHexColor(color, currentThemeColor)'), 'applyTheme ainda pode resetar cor pra âmbar');
  for (const rel of ['src/docs.js', 'src/app.js']) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(txt.includes('Área de Trabalho&#92;Lumo_Arquivos'), `Barra única ausente em ${rel}`);
    assert.equal(txt.includes('Área de Trabalho\\\\Lumo_Arquivos'), false, `Barra dupla no fonte de ${rel}`);
  }
  const cargo = fs.readFileSync(path.join(ROOT, 'src-tauri/Cargo.toml'), 'utf8');
  const conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri/tauri.conf.json'), 'utf8'));
  const sw = fs.readFileSync(path.join(ROOT, 'docs/app/sw.js'), 'utf8');
  assert.ok(cargo.includes('version = "4.2.26"'), 'Cargo.toml fora de 4.2.26');
  assert.equal(conf.version, '4.2.26');
  assert.ok(sw.includes('lumo-mobile-v4.2.26-1'), 'Cache do PWA fora de 4.2.26');
});

console.log(`\nResultado: ${passed} passou(aram), ${failed} falhou(aram).`);
if (failed > 0) process.exit(1);
