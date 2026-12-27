# CodeGraph do Repositório Lumo (v4.2.25)

> **Método de geração:** Mapeamento **CodeGraph manual** complementado por análise estática dos arquivos-fonte da branch `main` (commit base `14c3877`, versão `4.2.25`). Não usa indexação externa nem envia código a terceiros. Nenhum segredo, token, chave privada ou dado de usuário foi incluído.

---

## 1. Mapa de Pastas e Entradas

| Pasta / Arquivo | Quantidade / Volume | Papel e Entrada Principal |
|---|---:|---|
| `src-tauri/` | 7 arquivos (~2.432 linhas) | Backend **Tauri v2 / Rust 2021** (`src-tauri/src/lib.rs`, `src-tauri/src/main.rs`, `Cargo.toml`, `tauri.conf.json`, `capabilities/default.json`, `capabilities/stream-sidebar.json`). Expõe 42 comandos IPC via `generate_handler![]`. |
| `src/` | 83 arquivos (~38.316 linhas) | Frontend Desktop **Vanilla HTML/CSS/JS sem bundler** (`frontendDist: "../src"`, `withGlobalTauri: true`). Entradas HTML: `src/index.html` (janela principal `main`), `src/watch-party.html` (janela `watch_party`), `src/stream-sidebar.html` (child webview `lv-sidebar` dentro de `lumo_stream`). |
| `docs/` | 21 arquivos (~5.151 linhas) | GitHub Pages: landing page (`docs/index.html`), PWA Mobile (`docs/app/index.html`, `mobile-v42.js`, `mobile-v42.css`, `sw.js`, `manifest.json`), pontes iframe de música (`docs/yt-player.html`, `docs/spotify-player.html`, `docs/spotify-cb.html`), áudios MP3 (`docs/audio/`), changelog e páginas legais. |
| `mobile-android/` | 3 arquivos (29 linhas) | Wrapper **Capacitor 6** (`package.json`, `capacitor.config.json`) apontando para o PWA; o projeto nativo `android/` é gerado efemeramente no CI. |
| `scripts/` | 1 arquivo (97 linhas) | `scripts/pack-msix.ps1` — empacotamento MSIX para Microsoft Store. |
| `.github/workflows/` | 2 arquivos (245 linhas) | `build-windows.yml` (NSIS + updater `latest.json` + `.sig` + Release + MSIX) e `build-android.yml` (APK assinado). Disparam apenas em `push` na `main` ou `workflow_dispatch`. |
| `store-assets/` | 3 arquivos (binários) | Ativos visuais para listagem da loja. |

### Observação estrutural crítica sobre CSS e JS em `src/`
- `src/index.html` carrega **apenas um arquivo CSS** (`src/lumo.css`, 9.733 linhas, concatenando 34 seções + bloco consolidado final) e **40 `<script>` sequenciais**.
- Os 34 arquivos `.css` individuais em `src/` **não são carregados** por `src/index.html` (apenas `watch-party.css` e `stream-sidebar.css` são usados por suas respectivas janelas auxiliares). Quatro deles (`styles.css`, `polish.css`, `perf-motion.css`, `lumo-agent.css`) já divergiram de `src/lumo.css`.
- `src/lumo-steam.js` não é carregado por nenhum HTML (código morto junto com `#lumo-steam-card` em `src/lumo.css`).

---

## 2. Grafo de Dependências e Ordem de Carga (`src/index.html`)

Os 40 scripts compartilham o escopo global `window` e se acoplam por ordem de carregamento, `CustomEvent`s e monkey-patching (ex.: `window.openView`, `window.sendMedia`, `window.fetch`, `window.togglePanel`, `window.say`).

```mermaid
flowchart TD
  HTML["src/index.html + src/lumo.css"] --> APP["1. app.js (core estado, IPC, IA, tema, tarefas, notas, backup)"]
  APP --> BASE["2-9. cinema, daily, custom, docs, alive, player, skins, motion"]
  BASE --> SOCIAL["10-16. ping, rgb, music-trivia, pill-hud, pocket-sync, game-guard, ping-friends"]
  SOCIAL --> UX["17-23. perf-motion, download-hud, capsule-skins, hover-fx, spotlight-reminders, hit-region, chat-ux"]
  UX --> MEDIA["24-28. lumo-music, lumo-jam, pill-visualizer, lumo-alive-pro, lumo-ambient"]
  MEDIA --> SHELL["29-35. v36-upgrade, v37-tools, v38-appearance, lumo-stream, v310-polish, lumo-video, lumo-streamings"]
  SHELL --> CLOUD["36-40. lumo-agent, lumo-account, lumo-drive, lumo-smart-tips, lumo-points"]

  APP <-->|IPC 42 cmds| RUST["src-tauri/src/lib.rs (Tauri v2)"]
  RUST --> WP["Janela watch_party (watch-party.html/js/css)"]
  RUST --> LS["Janela lumo_stream: lv-stage (HTTPS) + lv-sidebar (stream-sidebar.html/js/css)"]
  RUST --> YTL["Janela youtube_login (OAuth cookies)"]

  CLOUD -->|fetch + Bearer| WORKER["Cloudflare Worker lumo-ai (externo ao repo)"]
  MEDIA -->|postMessage iframe| BRIDGES["GitHub Pages: yt-player.html / spotify-player.html / spotify-cb.html"]
  PWA["docs/app/index.html + mobile-v42.js + sw.js"] -->|fetch| WORKER
```

### Principais pontos de acoplamento implícito
1. `lumo-account.js` (#37) envolve `window.fetch` quase no fim da cadeia — requisições disparadas durante o boot por scripts anteriores (`ping.js`, `lumo-drive.js`, etc.) podem sair antes da injeção do header `Authorization: Bearer`.
2. `ping-friends.js` (#16) depende de `ping.js` (#10) ter criado `#view-ping` e compartilha `#tile-ping`, `lumo_ping_uid` e `lumo_ping_muted`.
3. `window.openView` é sobrescrito em cadeia por `alive.js`, `player.js`, `ping.js` e consumido por `v36-upgrade.js`, `v37-tools.js` e `v38-appearance.js`.
4. `lumo-music.js` (#24) envolve `window.sendMedia` (definido em `app.js`/`player.js`) e interage com `pill-visualizer.js`, `lumo-jam.js`, `music-trivia.js`, `lumo-ambient.js` e `lumo-alive-pro.js`.
5. `v38-appearance.js` (#31) e `v37-tools.js` (#30) reorganizam cards do DOM em `#view-config` e `#view-aparencia` usando correspondência de texto/regex dos títulos dos cards.

---

## 3. Cápsula, Painel, Olhos e Animações

### Identidade intocável mapeada no código
- **Cor original âmbar:** `--accent: #f6b974` (`src/lumo.css:1-30`, `src/app.js`).
- **Cápsula fixa e parada (`#lumo-pill`):** dimensões base e ancoragem em `src/lumo.css` + geometria de janela gerenciada em `src-tauri/src/lib.rs` (`set_window_mode`, `spawn_hit_test_loop`) e `src/hit-region.js` (`set_hit_rects`).
- **Olhos no modo música (`musicBob`):**
  - Definição dos keyframes e face `.face.music` em `src/lumo.css` (seção inicial de olhos/expressões + regra `#lumo-pill.dancing .eye` com `musicBob 0.52s infinite alternate cubic-bezier(0.22, 1, 0.36, 1)` e `.eye.right { animation-delay: 0.26s; }`).
  - Um olho cai enquanto o outro permanece erguido alternadamente, com a cápsula parada.
- **Motor de expressões e vida:**
  - `src/app.js`: piscar (`scheduleBlink`), expressões (`setFace`), balão de fala (`say`), painel (`togglePanel`).
  - `src/alive.js`: interações no rosto/cápsula, som/reações, rastreio de olhos.
  - `src/motion.js`: parallax leve e respostas de movimento.
  - `src/perf-motion.js`: modo Eco (`body.lumo-eco`), `body.reduced-motion` e integração com `prefers-reduced-motion`.
  - `src/hover-fx.js`: brilho radial no hover de cards/tiles via CSS vars `--mx`/`--my` e `--tilt`.
  - `src/pill-visualizer.js`: canvas `#pill-wave-canvas` para ondas reativas na cápsula.
  - `src/lumo-alive-pro.js`: expressões Pro (`expr-jamming`, `dyncolor`, karaokê, detector `sleepy`/`dizzy`).
  - `src/cinema.js`: animação de chegada da nave (`#mothership`) na primeira abertura / "Rever Intro".
- **Sistema de clique transparente (Click-Through):**
  - `src/hit-region.js` mede `getBoundingClientRect()` dos elementos interativos visíveis (`#lumo-pill`, `#panel`, `#speech-bubble`, `#pill-mini-player`, overlays) e envia `invoke('set_hit_rects', ...)` ao Rust.
  - `src-tauri/src/lib.rs` (`spawn_hit_test_loop`) lê o cursor Win32 e alterna `set_ignore_cursor_events`, emitindo `lumo-cursor-outside` quando o cursor sai das regiões ativas.

---

## 4. Skins, Cores, Cosméticos e Persistência

| Recurso | Arquivos | Chaves `localStorage` | Comportamento / Ponto de atenção |
|---|---|---|---|
| **Tema / Cor personalizada** | `src/app.js`, `src/rgb.js`, `src/lumo-alive-pro.js` | `lumo_theme`, `lumo_custom_hex`, `lumo_colors`, `lumo_rgb_hue`, `lumo_pro_dyncolor` | Cor padrão `#f6b974`. Cor escolhida pelo usuário deve sobreviver a atualizações; `dyncolor` só deve alterar temporariamente durante música e restaurar a cor do usuário ao parar. |
| **Superfície / Raio / Opacidade / Posição** | `src/custom.js`, `src/v38-appearance.js` | `lumo_surface`, `lumo_radius`, `lumo_opacity`, `lumo_pos`, `lumo_widgets` | Classes `body.surface-*`, `body.radius-*`, posição da janela (`top-center`, `bottom-right`, etc.). |
| **Skins e Olhos** | `src/skins.js`, `src/capsule-skins.js` | `lumo_skin`, `lumo_capsule_skin`, `lumo_eyestyle` | **Ponto crítico:** a preferência salva do usuário não pode ser apagada no boot antes da sincronização real de conta/licença. |
| **Cosméticos (Loja de Pontos)** | `src/lumo-points.js` | `lumo_points` (JSON contendo saldo, itens comprados e equipados) | Classes `skin-neon`, `skin-galaxia`, `skin-ouro`, `efeito-brilho` só devem ser aplicadas em `#lumo-pill` quando explicitamente equipadas pelo usuário. |
| **Backup / Exportação** | `src/app.js` (`exportLumoBackup`, `importLumoBackup`) | Prefixo `lumo*` filtrado por `BACKUP_SKIP_KEY` e `BACKUP_SKIP_EXACT` | Deve carregar apenas preferências/dados do usuário — nunca tokens, credenciais, `lumo_wp_boot`, `pixKey` ou flags de plano/licença. |

---

## 5. Sub-sistemas Principais (Spotify, Jam, Watch Party, Ping, Stream, Agente)

### Spotify, YouTube, Rádio e Lumo Jam
- **Core de música:** `src/lumo-music.js` (Spotify Web Playback SDK + OAuth PKCE com `lumo_sp_tokens`, YouTube via iframe ponte, Audius e Radio Browser, fila, letras via `lrclib.net`, playlists em `localStorage`).
- **Pontes GitHub Pages:** `docs/yt-player.html` (YouTube IFrame API), `docs/spotify-player.html` (Spotify Web Playback SDK), `docs/spotify-cb.html` (callback PKCE). Comunicação via `window.postMessage`.
- **Sincronização GSMTC / Mini-player:** `src/player.js` consulta `get_media_info` (WinRT GSMTC no Rust) e atualiza a faixa no mini-player; `src/lumo-ambient.js` mistura sons ambientes (`chuva`, `lofi`, etc.).
- **Lumo Jam:** `src/lumo-jam.js` usa o canal DM do `ping-friends.js` (prefixo `::LJAM::`) para sincronizar faixa/posição/estado entre amigos.

### Watch Party e Streamings DRM
- **Lobby:** `src/lumo-video.js` (cria/entra via `/party/create` e `/party/join`, grava `lumo_wp_boot` e chama `open_watch_party_window`) + `src/lumo-streamings.js` (prateleira de streamings DRM chamando `open_lumo_stream_window`).
- **Janela dedicada Watch Party:** `src/watch-party.html` + `src/watch-party.js` (WebRTC P2P tela + áudio + voz com STUN Google/Cloudflare, sincronização YouTube IFrame, fila, chat + stickers SVG + upload de imagens `/chat/upload`). Escuta evento Tauri `wp-switch-room`.
- **Janela multi-webview Streaming:** `src-tauri/src/lib.rs` (`lumo_stream` contendo `lv-stage` externa e `lv-sidebar` interna com `src/stream-sidebar.html`/`js`). Fallback single-window: `lumo_stream_single`.

### Ping, Amigos e Modo Streamer
- **Ping legado (salas por código):** `src/ping.js` (`/ping` GET/POST, comando `/ping`).
- **Amigos & DMs:** `src/ping-friends.js` (`/friends` GET/POST, presença/jogo atual, DMs, pedidos de amizade, Web Worker de tick de 2s, integração com `lumo-jam.js`).
- **Modo Streamer:** `src/lumo-stream.js` (WebSocket IRCv3 Twitch `wss://irc-ws.chat.twitch.tv:443`, OAuth/Helix via Worker `/twitch/*`, moderação IA `/stream/moderate`, alertas LivePix `/livepix/*`, invisibilidade OBS via `set_obs_invisible`).

### Agente IA, Bolso, Drive e Conta
- **Agente IA:** `src/lumo-agent.js` (memória longa `lumo_long_memory_v1`, protocolo `[LUMO_AGENT_PROTOCOL]` com tags `[[CARD:...]]`, `[[ACTION:...]]`, `[[CONFIRM:...]]`, `[[REMEMBER:...]]`; IPC `agent_launch_app`, `agent_pc_action`, `agent_list_files`, `agent_organize_downloads`, `agent_move_to_trash`).
- **Bolso / Documentos:** `src/docs.js` + `src/pocket-sync.js` (leitura de arquivos locais, transcrição, resumo `/summarize`, sync mobile `/pocket` e `/sync`).
- **Conta Lumo & Drive:** `src/lumo-account.js` (OAuth Google via Worker `/auth/*`, sessão no Windows Credential Manager via `keyring` em `save_session_token`/`get_session_token`/`clear_session_token`) e `src/lumo-drive.js` (`/drive/start`, `/drive/list`, `/drive/stream`).

---

## 6. Backend Cloudflare Worker & Site (Fora do Repo)

- **Worker em produção (somente leitura verificada via Cloudflare MCP):**
  - Nome: `lumo-ai` (`lumo-ai.sivavieiravitor.workers.dev`), código-fonte **não versionado** neste repositório.
  - Bindings observados via diagrama de arquitetura: D1 `LUMO_DB` → `lumo-ping`, KV `LUMO_KVI` → `LUMO_KV`, KV `LUMO_KV` → `LUMO_LICENSES`. Logs e traces desativados.
- **Endpoints consumidos pelo cliente:** `/`, `/activate`, `/report-error`, `/sync`, `/pocket`, `/ping`, `/friends`, `/party/create`, `/party/join`, `/party/sync`, `/party/signal`, `/party/state`, `/party/chat`, `/party/leave`, `/summarize`, `/transcribe`, `/news`, `/yt-search`, `/chat/upload`, `/auth/*`, `/twitch/*`, `/stream/moderate`, `/livepix/*`, `/drive/*`, `/tts/tip`.
- **Site & PWA (`docs/`):** hospedados via GitHub Pages na branch `main` (`docs/index.html`, `docs/app/`, pontes de mídia e áudios).

---

## 7. Arquivos Sensíveis (Requerem Revisão Redobrada)

| Arquivo | Motivo da Sensibilidade |
|---|---|
| `src-tauri/tauri.conf.json` | CSP do WebView2, `withGlobalTauri`, configuração de janela transparente e chave pública/endpoint do auto-updater. |
| `src-tauri/capabilities/*.json` | Quais janelas/webviews podem invocar IPC Tauri. |
| `src-tauri/src/lib.rs` | Execução de processos OS (`agent_launch_app`, `agent_pc_action`, `schedule_shutdown`), acesso a arquivos/lixeira, cofre `keyring`, Win32 hit-testing, validação de janelas (`ensure_main_window`, `ensure_internal_window`). |
| `src/app.js` | Orquestrador global, `exportLumoBackup`/`importLumoBackup`, `executePrompt`, ativação de licença, persistência de cor/tema. |
| `src/lumo-account.js` | Interceptor global `window.fetch` com `Bearer` token e sessão do cofre Windows. |
| `src/lumo-agent.js` | Interpretação de tags vindas da resposta da IA e disparo de comandos no PC do usuário. |
| `src/watch-party.js` & `src/stream-sidebar.js` | Leitura de `lumo_wp_boot`, envio do `Bearer` token do cofre, WebRTC P2P e renderização de chat/stickers. |
| `src/lumo.css` | Folha monolítica (9.733 linhas, >560 `!important`); alterações mal localizadas podem afetar cápsula fixa, `musicBob`, skins ou `prefers-reduced-motion`. |
| `src/hit-region.js` | Controla quais áreas recebem clique vs click-through; qualquer regressão pode travar a cápsula ou bloquear cliques no desktop. |
| `.github/workflows/*.yml` & `scripts/pack-msix.ps1` | Pipeline de release pública (NSIS, MSIX Store, APK Android) e uso de segredos de assinatura. |
