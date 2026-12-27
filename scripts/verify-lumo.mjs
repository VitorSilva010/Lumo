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
test('Identidade preservada: cor âmbar #f6b974, cápsula parada e musicBob alternando (0.52s / 0.26s)', () => {
  const css = fs.readFileSync(path.join(ROOT, 'src/lumo.css'), 'utf8');
  assert.ok(css.includes('--accent: #f6b974'), 'Cor original âmbar #f6b974 ausente');
  assert.ok(css.includes('@keyframes musicBob'), '@keyframes musicBob ausente');
  assert.ok(css.includes('animation-delay: 0.26s;'), 'Delay alternado 0.26s do olho direito ausente');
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
test('CSP permite data: em connect-src e comandos IPC batem 1-para-1 com lib.rs', () => {
  const conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri/tauri.conf.json'), 'utf8'));
  const csp = conf.app.security.csp;
  assert.ok(/connect-src[^;]*\bdata:/.test(csp), 'data: ausente em connect-src da CSP');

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

console.log(`\nResultado: ${passed} passou(aram), ${failed} falhou(aram).`);
if (failed > 0) process.exit(1);
