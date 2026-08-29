---
feature: noteon
verdict: pass
verified_at: 2026-08-27T17:08:43.964Z
production_entry: "PORT=5262 BACKEND_PORT=3362 AIOSON_APP_DIR=C:/dev/playapps/aioson-noteon AIOSON_APP_SLUG=noteon pnpm dev → http://127.0.0.1:5262/ (webview do Play em dev-link)"
---

# QA Report — noteon

## Veredito e achados bloqueantes

**PASS.** Os 38 critérios de aceite passam no app real, pelo caminho de produção,
gravando em `data/noteon.db`. Nenhum achado bloqueante em aberto.

Este é o segundo ciclo. O primeiro fechou em FAIL com dois bloqueantes; ambos
foram corrigidos pelo `@dev` e reverificados aqui de forma independente, com
evidência nova — não com a alegação do dossiê.

| # | Achado do ciclo 1 | Estado | Evidência da reverificação |
|---|---|---|---|
| Q-01 | AC-noteon-22 não se cumpria na tela: o acesso à mídia ficava com `opacity: 0` até o hover | **Corrigido** | O acesso saiu de `.linha-acoes` e passou a morar no corpo da linha (`LineMedia.tsx`), como chip nomeado "▶ assistir mídia". Medida com o ponteiro longe da linha: **acesso à mídia `0.85`**, contra **`0.00` de um controle que continua no grupo de hover** (`pedir-midia-1`), no mesmo instante. Ver `qa-evidence/shots/repro-sem-hover.png` |
| Q-02 | `rules:check --changed` = FAIL, 3 HIGH de `source-code-language-convention` | **Corrigido** | `aioson rules:check . --changed` → **`RULES=OK`**, 0 violações em 75 arquivos. Os 5 MED e os ~30 identificadores que o scanner não alcançava também saíram |

O teste que era falso positivo deixou de ser: `tests/e2e/media.spec.ts` passou a
medir a opacidade efetiva com o ponteiro afastado, em vez de confiar no
`toBeVisible()`, que passa com `opacity: 0`. A prova de que a medida discrimina
está no próprio artefato de evidência: ela lê `0.85` para o acesso e `0.00` para
o controle escondido, na mesma execução.

A observação não bloqueante do ciclo 1 sobre o contrato de erro também foi
fechada: corpo JSON malformado devolvia `500 internal_error` e agora devolve
`400 malformed_body`, verificado no servidor vivo.

## CAP/AC evidence table

| CAP | AC | Result | Evidence |
|---|---|---|---|
| CAP-noteon-catalog | AC-noteon-01 | PASS | Smoke de produção (`qa-evidence/qa-smoke.spec.ts`) contra o `pnpm dev` no ar: raiz sem hash abre `noteons-lista` com `h1` "NoteOns"; catálogo ordenado por atualização (`qa-evidence/shots/catalogo.png`); e2e `noteons.spec.ts:16,28` verdes |
| CAP-noteon-catalog | AC-noteon-02 | PASS | `POST /api/noteons {"title":""}` no servidor vivo → HTTP 422 `title — Dê um nome ao NoteOn.`; e2e `noteons.spec.ts:42,55,85` cobrem `aria-invalid` e o teto de 120 |
| CAP-noteon-catalog | AC-noteon-03 | PASS | Servidor vivo: `/home/alguem/capa.png` → 422 `coverPath`; `../../etc/passwd` → 422. `server/src/services/mediaService.ts:10,24-34,85` impõe extensão permitida, assinatura por magic bytes e teto de 512 MB; `tests/api/media.test.ts` 8/8 |
| CAP-noteon-catalog | AC-noteon-04 | PASS | `qa-evidence/shots/catalogo.png`: NoteOn sem capa mostra o lugar neutro do tamanho da capa; e2e `noteons.spec.ts:68,77` cobre a capa que falha ao carregar |
| CAP-noteon-catalog | AC-noteon-05 | PASS | Smoke: "Apagar" abre o modal nomeando o NoteOn, `Esc` cancela e a linha fica; confirmar apaga e `GET /api/noteons/{id}` → 404. e2e `noteons.spec.ts:99,115,127` prova que nenhum diálogo nativo participa |
| CAP-noteon-catalog | AC-noteon-06 | PASS | Smoke: `page.reload()` traz título, níveis, estilo travado, descrição e link como foram deixados; `tests/api/persistence.test.ts` 9/9; e2e `persistence.spec.ts:10,24` (nada em `localStorage`) |
| CAP-noteon-catalog | AC-noteon-33 | PASS | e2e `persistence.spec.ts:35,67,96` verdes: falha de leitura oferece repetir, falha de escrita preserva o digitado, backend fora do ar é dito na tela |
| CAP-noteon-catalog | AC-noteon-35 | PASS | e2e `noteons.spec.ts:177` verde: esqueleto antes do conteúdo, sem salto de layout |
| CAP-noteon-catalog | AC-noteon-36 | PASS | Smoke: abrir leva a `#/noteon/{id}`, voltar traz a lista, recarregar reabre; e2e `noteons.spec.ts:143,166` cobre a rota inexistente com aviso nomeado |
| CAP-noteon-outline | AC-noteon-07 | PASS | Smoke: NoteOn novo mostra `estado-vazio-estrutura` com "Escrever o primeiro Módulo" |
| CAP-noteon-outline | AC-noteon-08 | PASS | Smoke: primeira linha nasce `data-level="0"`; `adicionar-abaixo-1` cria a irmã no mesmo nível; e2e `outline.spec.ts:53,64` |
| CAP-noteon-outline | AC-noteon-09 | PASS | Smoke: avançar leva a linha 2 a `data-level="1"` e a 3 a `data-level="2"`, com `avancar-3` desabilitado no teto; e2e `outline.spec.ts:128` cobre a subárvore; `tests/unit/outlineTree.test.ts` 29/29 |
| CAP-noteon-outline | AC-noteon-10 | PASS | `qa-evidence/boundary-probe.mjs` no servidor vivo: primeira linha fora do nível 1 → 422 `nodes.0.depth`; salto 0→2 → 422 `nodes.1.depth`; quarto nível → 422 `nodes.3.depth`. Recusa anterior à transação |
| CAP-noteon-outline | AC-noteon-11 | PASS | e2e `outline.spec.ts:173` verde: mover leva a subárvore e preserva a ordem de leitura |
| CAP-noteon-outline | AC-noteon-12 | PASS | e2e `outline.spec.ts:270` verde: modal nomeia quantas linhas vão junto e remove a subárvore inteira |
| CAP-noteon-outline | AC-noteon-13 | PASS | DOM real (`qa-evidence/repro-media.spec.ts`): `input.titulo-linha` com `aria-label="Módulo 1"`, mais `data-level` para o recuo; e2e `outline.spec.ts:201,221` |
| CAP-noteon-outline | AC-noteon-14 | PASS | Servidor vivo: 301 linhas → 422 `nodes — Um NoteOn comporta até 300 linhas…`; exatamente 300 → 200 com 300 persistidas |
| CAP-noteon-outline | AC-noteon-32 | PASS | Smoke: digitar muda `estado-gravacao` de "gravando…" para "gravado", sem botão de salvar; e2e `outline.spec.ts:302,326` |
| CAP-noteon-outline | AC-noteon-34 | PASS | Servidor vivo: título 201 → 422 `title`; descrição 2001 → 422 `description`; título 200 → 200 |
| CAP-noteon-outline | AC-noteon-37 | PASS | Servidor vivo aceitou o `PUT` de 300 linhas com 300 persistidas; e2e `outline.spec.ts:362` rola e edita uma linha sem congelar |
| CAP-noteon-outline | AC-noteon-38 | PASS | e2e `outline.spec.ts:254,270`: linha vazia sai na hora, linha com conteúdo ou filhos passa pelo modal |
| CAP-noteon-style | AC-noteon-15 | PASS | Smoke: `estilo-3` → `bold` muda `data-style` e o campo de título é redesenhado no lugar (`qa-evidence/shots/estrutura.png`) |
| CAP-noteon-style | AC-noteon-16 | PASS | Smoke: linha 1 nasce `h2`, linha 2 `h3`, linha 3 `text`; nenhuma nasce `h1`; `tests/unit/lineStyle.test.ts` 10/10 |
| CAP-noteon-style | AC-noteon-17 | PASS | Smoke: `bold` escolhido à mão na linha 3, recuar para nível 1 e avançar de volta — `data-style` continua `bold` |
| CAP-noteon-style | AC-noteon-18 | PASS | `src/features/outline/lineStyle.css:8-38`: os cinco estilos mudam tamanho, altura de linha e cor além do peso; e2e `style.spec.ts:120` compara os desenhos computados |
| CAP-noteon-note | AC-noteon-19 | PASS | Smoke: `descricao-linha-2` não existe até `pedir-descricao-2`; depois o campo aparece com o cursor nele |
| CAP-noteon-note | AC-noteon-20 | PASS | Smoke + `qa-evidence/shots/estrutura.png`: depois de recarregar, a linha mostra "MOSTRAR DESCRIÇÃO" em texto, sem hover, e a descrição começa escondida |
| CAP-noteon-note | AC-noteon-21 | PASS | Smoke: esconder e mostrar devolvem o mesmo texto; e2e `note.spec.ts:92` prova que apagar é botão próprio e passa pelo modal |
| CAP-noteon-media | AC-noteon-22 | PASS | Linha com `mediaUrl`, ponteiro longe: opacidade efetiva do acesso **0.85**, contra **0.00** do controle que segue no grupo de hover — a medida discrimina. O acesso nomeia a ação em texto ("▶ assistir mídia") e abre o modal de verdade. Servidor vivo: gravar um segundo link troca o primeiro (um link por linha). `qa-evidence/shots/repro-sem-hover.png` |
| CAP-noteon-media | AC-noteon-23 | PASS | Smoke: o modal traz `midia-iframe` em `youtube-nocookie.com/embed/dQw4w9WgXcQ`; e2e `media.spec.ts:74` cobre `/watch`, `youtu.be`, `/embed` e `/shorts` |
| CAP-noteon-media | AC-noteon-24 | PASS | Repro: `Esc` fecha o modal e o foco volta ao próprio acesso da linha; e2e `media.spec.ts:106,133,151` cobrem clique fora, saída para nova janela e o vigia trocando o quadro por erro nomeando a linha |
| CAP-noteon-media | AC-noteon-25 | PASS | Smoke: `C:/Users/alguem/video.mp4` no campo → `.erro-campo` visível e `aria-invalid="true"`. Servidor vivo: caminho absoluto → 422 `mediaUrl`; `javascript:alert(1)` → 422 `mediaUrl` |
| CAP-noteon-reset | AC-noteon-26 | PASS | Smoke: `#/rundowns`, `#/board`, `#/stage`, `#/library` e `#/report` caem no catálogo; e2e `platform.spec.ts:64,77` prova que nenhuma rota antiga responde na API |
| CAP-noteon-reset | AC-noteon-27 | PASS | Varredura independente por `grep` em `server/`, `shared/`, `index.html`, `manifest.json`, `package.json` → zero; em `src/` só a lista proibida de `core/vocabulary.ts:15`, que é o guarda. Cabeçalho é `x-noteon-filename`. O smoke varre o texto de tela pelos nove termos de live |
| CAP-noteon-reset | AC-noteon-28 | PASS | `manifest.json` com `slug: noteon`, `port_env` dos dois processos; nenhuma porta fixa fora dos fallbacks de `process.env`. O app subiu nas portas injetadas 5262/3362 |
| CAP-noteon-reset | AC-noteon-29 | PASS | `GET /api/aioson-play` no servidor vivo devolve `slug: noteon` e 11 rotas; `tests/api/platform.test.ts` compara catálogo × rotas registradas nos dois sentidos |
| CAP-noteon-reset | AC-noteon-30 | PASS | Boot: `banco em …\data\noteon.db (schema v1)`. `qa-evidence/db-probe.cjs`: `noteon.db` só com `noteons, outline_nodes`, `user_version=1`; `clave.db` continua em `user_version=4`, nunca aberto. `migrate-check` OK |
| CAP-noteon-reset | AC-noteon-31 | PASS | `src/ui/motion.css:24-33` anula animação e transição em `prefers-reduced-motion: reduce`; e2e `media.spec.ts:217` e `note.spec.ts:150` verdes com contexto `reducedMotion` |

Cobertura executada: **38 PASS / 0 FAIL em 38 ACs; 6 de 6 capacidades inteiras.**

## Commands executed and results

- `aioson rules:check . --changed`: **RULES=OK** — 0 violações em 75 arquivos
- `aioson ac:test-audit . --feature=noteon --strict`: **PASS** — 38/38 cobertos, 0 fracos
- `pnpm test`: **PASS** (exit 0) — 8 arquivos, **117/117**
- `pnpm test:e2e`: **PASS** (exit 0) — **57/57** em Chromium, sobre `pnpm dev` real
- `pnpm build`: **PASS** (exit 0)
- `pnpm exec tsx scripts/migrate-check.mjs`: **PASS** — `schema v1, tabelas: noteons, outline_nodes`
- `node scripts/smoke-boot.mjs`: **PASS** — 11 rotas no catálogo, NoteOn sobrevivendo ao restart
- `aioson harness:check . --slug=noteon`: **4/4** — `RG-build`, `RG-migrate`, `RG-boot`, `RG-smoke`
- `pnpm exec playwright test --config=.aioson/context/features/noteon/qa-evidence/smoke.config.ts`: **2/2** — smoke de produção e reprodução dirigida de AC-noteon-22
- `node .aioson/context/features/noteon/qa-evidence/boundary-probe.mjs`: **15/15** sondagens no servidor vivo
- `node .aioson/context/features/noteon/qa-evidence/db-probe.cjs`: banco próprio íntegro, banco anterior intocado
- `curl` com JSON malformado em `POST /api/noteons`: **400 `malformed_body`** (era 500 no ciclo 1)

## Production-path smoke

- Entry: `PORT=5262 BACKEND_PORT=3362 AIOSON_APP_DIR=C:/dev/playapps/aioson-noteon AIOSON_APP_SLUG=noteon pnpm dev`, depois `http://127.0.0.1:5262/` — as mesmas variáveis que o AIOSON Play injeta no spawn do dev-link.
- Trigger: o autor abre a raiz sem hash, cria um NoteOn pelo modal, escreve o primeiro Módulo, acrescenta a irmã pelo `+`, avança para Item e Subitem, troca o estilo do Subitem para negrito à mão, recua e avança de novo, pede a descrição do Item e escreve nela, esconde e mostra, prende um link do YouTube, abre a mídia, fecha por `Esc`, tenta um caminho absoluto no campo de link, recarrega, visita as cinco rotas do domínio anterior e apaga o NoteOn pelo modal.
- Real boundary: `POST /api/noteons`, `PUT /api/noteons/:id/outline`, `PATCH /api/noteons/:id/nodes/:nodeId` e `DELETE /api/noteons/:id` no Express real, gravando por `better-sqlite3` em `C:\dev\playapps\aioson-noteon\data\noteon.db` dentro de `db.transaction`.
- State change: `db-probe.cjs` leu o arquivo no disco — `noteons` e `outline_nodes`, `user_version=1`. O conteúdo voltou intacto depois de `page.reload()`; `data/clave.db` continua em `user_version=4`, nunca aberto. Depois da exclusão, `GET /api/noteons/{id}` responde 404 e o NoteOn do dono permanece intacto.
- Visible result: `qa-evidence/shots/estrutura.png` mostra `MÓDULO Fundamentos` em h2, `1 Aula inaugural` em h3 com "MOSTRAR DESCRIÇÃO" e "▶ ASSISTIR MÍDIA" logo abaixo — **os dois visíveis sem hover** —, `1.1 Detalhe da aula` em negrito e a marca "GRAVADO". Nenhum termo do domínio anterior aparece no texto de tela.

## Fidelidade ao protótipo e desvios aprovados

Não se aplica. `prototype_status: none` no PRD e no plano, confirmado por
`aioson prototype:check . --feature=noteon --strict` → `not_applicable`. A
verificação foi feita contra PRD, plano, repositório e comportamento de
produção; nenhuma comparação histórica foi usada como critério.

## Resolução do vínculo de protótipo

- **Dono/caminho corrente:** nenhum. `prototype: null`, `prototype_status: none`,
  `identity: none`, `prototype_feature: null`.
- **Referências históricas excluídas:** `.aioson/briefings/clave/prototype.html`,
  `prototype-manifest.md`, `review.html` e `identity.md` — todas de dono `clave`,
  encontradas na busca e deliberadamente não vinculadas.

## Evidência dos controles de engenharia e recuperação

| Controle | Verificação executada | Resultado | Recuperação |
|---|---|---|---|
| compatibility / base de dados | `migrate-check` + `smoke-boot` + `tests/api/persistence.test.ts` | PASS — banco novo nasce em v1 com as duas tabelas do produto | **Exercitada:** o smoke-boot cria e descarta o banco num diretório temporário e o app recria vazio |
| validation (SEC-SBD-01) | 8 sondagens no servidor vivo (níveis, teto de 300, 200/2000 caracteres) | PASS — 422 antes de qualquer escrita, com `field` nomeando a linha | Confirmado: a estrutura anterior seguiu íntegra depois de cada 422 |
| upload e URL externa (SEC-SBD-02/06) | Sondagem viva (`/home/…`, `../../etc/passwd`, `javascript:`) + `tests/api/media.test.ts` 8/8 | PASS — origem inválida recusada nos dois lados; `rel="noreferrer noopener"` e `referrerPolicy="no-referrer"` no modal | `storeUpload` remove o temporário no `catch` |
| concurrency / idempotência | `PUT /outline` duas vezes com a mesma lista, no servidor vivo | PASS — mesmos ids nas duas escritas | Recarregar relê a lista do servidor, confirmado no smoke |
| falha de escrita / retry | e2e `persistence.spec.ts:35` e `outline.spec.ts:326` com a rota abortada | PASS — a faixa nomeia a ação e o digitado continua na tela | **Exercitada:** o retry reenvia o mesmo payload |
| performance | e2e `outline.spec.ts:362` + `PUT` vivo de 300 linhas | PASS — 300 persistidas, edição sem congelar | Não altera estado persistente |
| identidade de linha (crud-surface-integrity) | Sondagem viva: `PATCH` com o id de linha de outro NoteOn | PASS — 404 `Linha não encontrada neste NoteOn.` | Recarregar adota a lista do servidor |
| acessibilidade | DOM real: `aria-label="Módulo 1"`, `aria-invalid="true"` no campo inválido; e2e de `reducedMotion` | PASS | Não altera estado persistente |
| regressão de vocabulário | `tests/unit/vocabulary.test.ts` 8/8 + e2e `vocabulary.spec.ts` 2/2 + varredura independente | PASS | Não altera estado persistente |

## Notas de regressão e segurança

- Sem findings de `@pentester`: `.aioson/context/security-findings-noteon.json` não
  existe. Nada a adjudicar.
- Sondagens próprias, todas recusadas no servidor real: caminho absoluto POSIX e
  Windows, travessia `..`, esquema `javascript:` e escrita numa linha de outro
  NoteOn. Upload segue com allowlist de extensão, magic bytes e teto de 512 MB.
- Contrato de erro melhorou no ciclo 2: corpo malformado agora é `400
  malformed_body` e corpo grande demais é `413 body_too_large`, preservando o
  `status` que o parser já traz, em vez de virar `500`.
- Nenhum dado do produto vai para `localStorage`.
- A revisão independente do diff de correção não achou regressão: o alvo do modal
  de mídia passou de índice para id de linha, o que fecha um caso que o índice
  deixava aberto (mover ou remover uma linha com o modal aberto trocaria o vídeo
  por baixo). As renomeações do Q-02 tocaram só arquivos de teste e preservaram
  strings e comentários em pt-BR.

## Conselho, não bloqueio

- **Classes CSS novas em português.** O plano decidiu que "classe nova do NoteOn
  nasce em inglês" e a entrega criou ~40 classes em pt-BR. `rules:check` não mede
  nome de classe CSS, então isto não bloqueia. O `@dev` registrou desvio
  consciente no dossiê com a justificativa e deixou como passe único separado,
  junto da decisão sobre os `data-testid`, que também são pt-BR. **Precisa de
  decisão do dono para ser agendado.**
- **Adições fora do PRD aprovado, pedidas pelo dono.** Nenhuma contradiz uma AC e
  todas estão cobertas por teste, mas precisam ser absorvidas por `@product` para
  o PRD voltar a descrever o produto entregue:
  1. botão `+` por linha, que escreve uma linha logo abaixo, no mesmo nível;
  2. numeração da coluna de nível (Módulo nomeado, Itens `1`, Subitens `1.2`);
  3. grupo de controles fora do fluxo, aparecendo no hover — **e a regra que o
     ciclo 1 tornou explícita: sinal de estado não mora nesse grupo, só controle.**
- **Pendência ainda em aberto:** o seletor de largura da página (70/80/90/95/100%)
  pedido pelo dono não foi implementado — exige preferência persistida e o app
  ficou sem superfície de preferências no reset. Continua precisando de decisão de
  `@product` e de migração própria.
