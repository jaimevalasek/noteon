---
feature: check-mode
verdict: pass
verified_at: 2026-08-28T07:25:19.239Z
production_entry: janela do AIOSON Play em http://localhost:3528 (`.aioson/preview.json`, `pnpm dev` → frontend :3528 / backend :3527, banco real `data/noteon.db`)
---

# QA — Modo Check no NoteOn

## Verdict and blocking findings

**PASS.** As cinco capacidades exigidas foram exercidas no app real que o autor
abre pelo Play, com a marcação chegando ao SQLite do disco e voltando à tela.
Nenhum bloqueio Critical ou High. Nenhuma correção pendente.

O que sustenta o veredito, e não só a suíte:

- A migração 4 já rodou **sobre o banco do criador**: `data/noteon.db.bak` está em
  `user_version=3` sem `view_mode` e sem `checked`, e `data/noteon.db` está em
  `user_version=4` com os mesmos 2 NoteOns e as mesmas 8 linhas, zero desvio de
  conteúdo e toda linha existente em `checked=0`.
- Marcar uma linha na janela do Play grava em `outline_nodes.checked` e é lido de
  volta do arquivo, conferido com uma leitura direta do SQLite a cada passo.
- Os dados reais do autor continuam intactos depois da verificação: os 2 NoteOns,
  com o mesmo `updatedAt` de antes. Os NoteOns de smoke foram removidos.

## CAP/AC evidence table

| CAP | AC | Result | Evidence |
|---|---|---|---|
| CAP-check-mode | AC-check-01 | PASS | App real: NoteOn novo abre com `modo-outline aria-pressed=true` e `modo-check=false`; `view_mode` no disco é `outline`. `pnpm test:e2e` (`tests/e2e/check.spec.ts:52`) |
| CAP-check-mode | AC-check-02 | PASS | Troca de modo com 0 navegações do `mainFrame` e `window.__marcaDeSessao` sobrevivendo; nível+numeração+título idênticos nos dois modos: `["0:Módulo:Fundamentos","1:1:O que e","2:1.1:Definicao","2:1.2:Exemplo"]` nos dois. `tests/e2e/check.spec.ts:67` |
| CAP-check-mode | AC-check-03 | PASS | Clique em **Check** → `PATCH /api/noteons/{id}/view-mode`, `view_mode='check'` no disco; `page.reload()` reabre em Check com `modo-check aria-pressed=true`. Os outros NoteOns do autor seguem em `outline`. `tests/e2e/check.spec.ts:96` |
| CAP-check-mode | AC-check-04 | PASS | No modo Check `document.querySelectorAll('input.titulo-linha').length === 0`; nenhum controle de estrutura na árvore; título renderizado em `<span class="titulo-check">`. `tests/e2e/check.spec.ts:115` |
| CAP-check-mode | AC-check-05 | PASS | Linha com descrição e link: `.descricao-check` = "Uma descricao de leitura", `data-level=1` e número `1` visíveis; `check-abrir-midia-2` abre o mesmo `[role="dialog"]` de mídia. `tests/e2e/check.spec.ts:145` |
| CAP-check-mode | AC-check-06 | PASS | NoteOn sem linha nenhuma em Check: `estado-vazio-check` visível, `[role=checkbox]` = 0, `progresso-check` = 0 ocorrências, botão "Ir para o modo Estrutura". `tests/e2e/check.spec.ts:170` |
| CAP-check-mode | AC-check-26 | PASS | Com `GET /api/noteons/{id}` atrasado 2,5 s e `page.reload()`: `.skeleton` = 1, caixas = 0, contador = 0, `"0 de 0"` ausente do texto da página; depois de carregar, `lista-check` com 2 caixas e `0 de 1 marcadas`. `tests/e2e/check.spec.ts:314` |
| CAP-check-mode | AC-check-27 | PASS | Viewport 900×800 no app real: `scrollWidth - clientWidth = 0`, `modos-noteon` e caixas com largura > 0, contador `1 de 2 marcadas`; caixa acionável no clique → `2 de 2 marcadas`. `tests/e2e/check.spec.ts:335` |
| CAP-check-mode | AC-check-22 | PASS | Com `prefers-reduced-motion: reduce`: `transitionDuration`/`animationDuration` = `0.001s` (regra global de `src/ui/motion.css:24`); após marcar, opacidade efetiva 1, `aria-checked=true`, fundo `rgb(232,186,82)` = `--ouro` `#e8ba52` de `src/ui/tokens.css:19`. `tests/e2e/check.spec.ts:355` |
| CAP-check-mark | AC-check-07 | PASS | Clique na caixa → `PATCH .../nodes/{nodeId}` → disco `2:Definicao*`; clique de novo desmarca e o disco volta; recarregar mantém. `tests/api/check.test.ts`, `tests/e2e/check.spec.ts:184` |
| CAP-check-mark | AC-check-08 | PASS | Rota interceptada com 500: `aria-checked` volta a `false`, faixa "Não foi possível **gravar a marcação desta linha**" com "Tentar de novo", disco `3 linhas / 0 marcadas`; liberada a rota, o reenvio grava `1 marcada` e a caixa fica `true`. `tests/e2e/check.spec.ts:262` |
| CAP-check-mark | AC-check-09 | PASS | `updated_at` do NoteOn idêntico antes e depois de marcar/desmarcar/cascatar: `2026-08-28T07:18:38.664Z → 2026-08-28T07:18:38.664Z`; ordem do catálogo inalterada. `tests/api/check.test.ts` |
| CAP-check-mark | AC-check-14 | PASS | Folha marcada; avançar a irmã para baixo dela preserva `1:Folha marcada*` no disco e a mãe passa a `aria-checked=false` (derivada); recuar devolve `aria-checked=true`. `tests/e2e/check.spec.ts:540`, `tests/api/check.test.ts` |
| CAP-check-mark | AC-check-15 | PASS | Criar linha nova não apagou a marcação (`1:Folha marcada*` intacta, contador `1 de 2`); remover a subárvore marcada levou a marca junto e o progresso caiu para `0 de 1`. `tests/api/check.test.ts` |
| CAP-check-mark | AC-check-20 | PASS | `aria-label="Marcar o Subitem 1.1: Definicao"`; `focus()` alcança a caixa (`document.activeElement` = `check-caixa-3`) e `Space` aciona → `aria-checked=false` + disco atualizado; mãe parcial anuncia `mixed`, nunca `true`. `tests/e2e/check.spec.ts:244` |
| CAP-check-mark | AC-check-23 | PASS | Depois da resposta do servidor a linha e toda a subárvore alcançada pela cascata mostram o estado novo sem recarregar: `0:Fundamentos* \| 1:O que e* \| 2:Definicao* \| 2:Exemplo* \| 1:Instalacao*` na tela e no disco. `src/core/store.ts:31` compara `checked` em `adoptNodes` |
| CAP-check-mark | AC-check-24 | PASS | `GET http://localhost:3528/api/aioson-play` do app rodando: `PATCH /nodes/:nodeId` params = `["id","nodeId","title","style","styleLocked","description","mediaUrl","checked"]`; `/view-mode` declarado com `["id","viewMode"]`; 14 rotas anunciadas e `tests/api/platform.test.ts` casa catálogo com `registeredApiRoutes()` nos dois sentidos |
| CAP-check-mark | AC-check-25 | PASS | Banco real do criador: `noteon.db.bak` `user_version=3`, 2 NoteOns / 8 linhas, sem `view_mode` e sem `checked`; `noteon.db` `user_version=4`, mesmos 2 NoteOns / 8 linhas, **0 desvios** em title/depth/description/media_url/style/position, todas as 8 linhas em `checked=0` e os dois NoteOns em `view_mode='outline'` na migração. `pnpm exec tsx scripts/migrate-check.mjs` + `tests/api/persistence.test.ts` |
| CAP-check-cascade | AC-check-10 | PASS | Clique no Módulo com 4 linhas abaixo: disco passa de 1 para 5 marcadas com **uma única** escrita observada (`["PATCH .../nodes/4976dad5…"]`). `tests/api/check.test.ts` |
| CAP-check-cascade | AC-check-11 | PASS | Desmarcar o Módulo (confirmado no modal): disco volta a `0:Fundamentos \| 1:O que e \| 2:Definicao \| 2:Exemplo \| 1:Instalacao` com **uma única** escrita. `tests/api/check.test.ts` |
| CAP-check-cascade | AC-check-19 | PASS | Desmarcar o Módulo com 3 marcadas abaixo abre `[role=dialog]`: "Desmarcar o Módulo "Fundamentos"? Vão junto 3 linhas marcadas abaixo dele. Marcar de novo marca todas as 3 linhas abaixo, não só estas 3. Esta ação não pode ser desfeita." — 0 diálogos nativos, `Cancelar`/`Desmarcar btn-danger`, foco preso no modal, `Esc` e `Cancelar` não escrevem nada. Marcar nunca abriu modal. `tests/e2e/check.spec.ts:467` e `:518` |
| CAP-check-cascade | AC-check-21 | PASS | NoteOn no teto de 300 linhas no app real: 300 caixas na tela; do `click()` no Módulo até todas as caixas em `aria-checked=true` → **65 ms** (teto 200 ms); disco `300 linhas / 300 marcadas`, contador `299 de 299 marcadas` |
| CAP-check-rollup | AC-check-12 | PASS | Uma folha marcada de duas: Item e Módulo em `aria-checked="mixed"`; todas marcadas → `true`; nenhuma → `false`. `checked` da mãe nunca é escrito à mão (`shared/checkRollup.ts:22`, `replaceOutline` sem a coluna). `tests/unit/checkRollup.test.ts` (15 casos) |
| CAP-check-rollup | AC-check-13 | PASS | Marcada a última folha que faltava, lido **60 ms depois do clique, antes da resposta do servidor**: Item `true`, Módulo `true`, contador `2 de 2 marcadas`, sem recarregar |
| CAP-check-rollup | AC-check-14 | PASS | Mesma evidência de CAP-check-mark/AC-check-14: o valor guardado na folha sobrevive a virar mãe e volta a pintar ao recuar |
| CAP-check-rollup | AC-check-15 | PASS | Mesma evidência de CAP-check-mark/AC-check-15 |
| CAP-check-progress | AC-check-16 | PASS | Curso com Módulo + Item + 2 Subitens + Item: contador `1 de 3 marcadas` (Y conta só folha com conteúdo; a linha derivada fica fora) e anda na mesma interação da marcação. `tests/e2e/check.spec.ts:577` |
| CAP-check-progress | AC-check-17 | PASS | Card do catálogo do NoteOn marcado mostra `2 de 3 marcadas` ao lado da contagem de linhas; os 2 NoteOns reais do autor, sem marcação, seguem com `checkedCount: 0` e card idêntico ao de hoje |
| CAP-check-progress | AC-check-18 | PASS | Marcar e voltar pelo botão `.voltar` do app (sem reload: `page.on('load')` não disparou) mostra `1 de 2 marcadas` no card, na mesma resposta única de `GET /api/noteons` que já traz `tiers` |
| CAP-check-progress | AC-check-28 | PASS | Estrutura com uma linha em branco entre duas com conteúdo: 2 caixas na tela (a em branco sem caixa); marcar a linha com título dá `1 de 1 marcadas` — a em branco não entra no total. `tests/e2e/check.spec.ts:221` e `:599` |
| (regressão) | AC-highlight-18 | PASS | `pnpm test:e2e` (`tests/e2e/highlight.spec.ts`), 98/98 verdes |

## Commands executed and results

- `aioson preflight . --agent=qa --feature=check-mode`: Gates A/B/C aprovados, Gate D pendente (esperado antes deste relatório)
- `aioson prototype:check . --feature=check-mode --strict`: `not_applicable` — a feature declara ausência de protótipo
- `aioson ac:test-audit . --feature=check-mode --strict`: PASS — 29/29 ACs cobertos, 0 fracos
- `aioson feature:trace . --feature=check-mode --json`: 5 capacidades exigidas, 28 ACs, 10 controles de engenharia, `gaps: []`
- `aioson rules:check . --changed`: **0 violações** sobre 93 arquivos (3 regras mecanicamente verificáveis: `source-code-language-convention`, `status-change-confirmation`, `build-contract`)
- `pnpm test`: PASS — 12 arquivos, **207 testes**, 0 falhas (`checkRollup` 15, `checkTree` 14, `check.test.ts` 31, `persistence` 18, `platform` 10)
- `pnpm test:e2e`: PASS — **98 testes**, 0 falhas, incluindo os 24 de `tests/e2e/check.spec.ts`
- `pnpm exec tsx scripts/migrate-check.mjs`: `migrate-check OK — schema v4, tabelas: noteons, outline_nodes, highlight_tiers`
- `node scripts/smoke-boot.mjs`: `smoke-boot OK — porta 51042, 14 rotas no catálogo, NoteOn persistido`
- `pnpm build`: PASS — `tsc --noEmit` + `tsc -p server` + `vite build` (73 módulos, 240,24 kB)
- Smoke dirigido por Playwright contra `http://localhost:3528` (a janela real do Play), com leitura direta de `data/noteon.db` a cada passo

## Production-path smoke

- Entry: `http://localhost:3528/#/noteons` — a janela que o AIOSON Play abre, declarada em `.aioson/preview.json` (`pnpm dev`: frontend :3528, backend :3527, banco `data/noteon.db`)
- Trigger: criar um NoteOn pelo formulário real, abrir, clicar no botão **Check** do cabeçalho, clicar na caixa do Subitem 1.1, clicar na caixa do Módulo, clicar de novo para desmarcar e confirmar no modal, acionar uma caixa pelo teclado com `Space`, voltar ao catálogo pelo botão do app
- Real boundary: `PATCH /api/noteons/{id}/view-mode` e `PATCH /api/noteons/{id}/nodes/{nodeId}` no Express :3527 → `noteonService.setViewMode` / `outlineService.patchNode` → `setNodesChecked` em transação → `data/noteon.db`
- State change: `noteons.view_mode` passou de `outline` para `check`; `outline_nodes.checked` foi de `0:Fundamentos | 1:O que e | 2:Definicao | 2:Exemplo | 1:Instalacao` para `…* ` em toda a subárvore e de volta, lido diretamente do arquivo SQLite a cada passo; `noteons.updated_at` **não** mudou (`2026-08-28T07:18:38.664Z` antes e depois)
- Visible result: caixa em `aria-checked=true`, mãe em `mixed` e depois `true`, contador do cabeçalho `1 de 3 → 3 de 3 → 2 de 3 marcadas`, card do catálogo com `2 de 3 marcadas`, modal de desmarcar nomeando o Módulo e as 3 marcações que vão junto — tudo sem recarregar a página

## Prototype fidelity and approved deviations

Não se aplica: `prototype_status: none` no PRD, confirmado por `aioson prototype:check --strict` (`not_applicable`). A verificação foi feita contra o PRD, o plano, o repositório e o comportamento em produção. Nenhuma referência histórica a protótipo de outra feature foi usada como critério.

## Prototype binding resolution

- **Owner/path corrente:** nenhum. `prototype: null`, `prototype_status: none`, `prototype_feature: null`, `identity_status: none`.
- **Referências históricas excluídas:** `.aioson/context/features/check-mode/visual-implementation.json` traz `conformance_state: not-compared` com `conformance_reason: "no recorded prototype evidence for check-mode"` — medição de implementação, não critério de aceitação. Os 8 avisos visuais registrados ali não têm protótipo aprovado contra o qual valer e não bloqueiam o veredito.

## Engineering-control evidence and recovery result

| Controle | Verificação executada | Resultado |
|---|---|---|
| data/schema change | `pnpm exec tsx scripts/migrate-check.mjs` + comparação `noteon.db.bak` (v3) × `noteon.db` (v4) do banco real | PASS — schema v4, 0 desvios em 8 linhas e 2 NoteOns, `EXPECTED_TABLES` intocado |
| **recuperação** da migração | `.bak` inspecionado no disco: `runMigrations` copiou o banco antes de aplicar (`migrations.ts:145`) e o arquivo v3 está lá, íntegro e legível | PASS — reverter é restaurar o `.bak` |
| compatibility (`replaceOutline`) | `checked` fora de `OutlineNodeInput` (`shared/validation/outline.ts:20`) e do `UPDATE` (`outlineRepository.ts:88`); exercido no app real com avançar, recuar, criar e remover | PASS — marcação preservada por construção |
| compatibility (`updated_at`) | `patchNode` só chama `touchNoteOn` quando há campo de conteúdo (`outlineService.ts:83`); `updateViewMode` nunca chama | PASS — `updated_at` idêntico depois de marcar, desmarcar e trocar de modo |
| validation / query construction | `validateNodePatch` coage `checked` com `Boolean()`; `validateViewMode` recusa fora de `VIEW_MODES`; `setNodesChecked` monta um `?` por id, sem interpolação | PASS — `tests/api/check.test.ts` cobre corpo inválido (`validation_failed`) e linha de outro NoteOn (`not_found`) |
| concurrency/idempotency | Marcação e troca de modo entram na mesma `enqueue` de `useOutlineAutosave`; sequência de cliques no app real e leitura do disco depois de recarregar | PASS — estado final na tela bate com o disco |
| **failure/retry** | Rota `**/api/noteons/*/nodes/*` interceptada com 500 no app real | PASS — caixa volta a `false`, disco fica em `0 marcadas`, faixa nomeia "gravar a marcação desta linha" e "Tentar de novo" grava de verdade. Nenhuma marca falsa na tela (RULE-check-11) |
| performance | Medição manual pedida pelo plano: 300 linhas, cascata pelo Módulo | PASS — **65 ms** até a tela refletir (teto 200 ms) |
| contract exposure | `tests/api/platform.test.ts` + `GET /api/aioson-play` do app rodando | PASS — `checked` e `viewMode` anunciados, 14 rotas, nenhuma anunciada sem existir |
| localization | `pnpm test` (`tests/unit/vocabulary.test.ts`) + `pnpm test:e2e` (`tests/e2e/vocabulary.spec.ts`) | PASS — toda string nova sai de `COPY.check`; identificadores novos em inglês (`checkTree`, `checkRollup`, `viewMode`, `CheckLine`, `setNodesChecked`) |
| accessibility | `role="checkbox"` + `aria-checked` em `true`/`false`/`mixed`, `aria-label` com nível, número e título; alcance e acionamento por teclado no app real | PASS — `Space` acionou a caixa focada e gravou; parcial anunciado como `mixed` |

## Regression/security notes

- **Regressão:** as suítes das features anteriores seguem verdes — `noteon` (37 API + e2e de estrutura, estilo, mídia, descrição, persistência, plataforma) e `highlight` (21 API + e2e). Nenhuma rota do app anterior responde (`tests/e2e/platform.spec.ts:77`). O card de NoteOn sem marcação continua idêntico ao de antes, confirmado nos 2 NoteOns reais do autor.
- **Segurança:** não existe `.aioson/context/security-findings-check-mode.json` — `@pentester` não foi acionado e nenhum gatilho concreto o exigia. A superfície nova é uma rota local sem auth num app local sem autenticação, no mesmo desenho já aprovado do resto do produto. As duas escritas novas validam antes de tocar o banco e a lista de ids da subárvore é parametrizada (`?` por id), sem interpolação em SQL. Nenhum segredo, upload ou dado de terceiro entra nesta feature.
- **Dados do autor:** a verificação criou e removeu NoteOns de smoke no banco real. Ao final, os 2 NoteOns do autor estão intactos, com `updatedAt` inalterado.
- **Recomendação (não bloqueia):** o nó de brain `vq-010` (confirmação de ação destrutiva por modal do design system) foi conferido diretamente e está satisfeito. `vq-011` (drag-and-drop) e `vq-012` (home com widgets) não são prometidos por nenhum AC desta feature e permanecem fora de escopo.
- **Aviso de ambiente (não bloqueia):** `aioson preflight` reporta template de roteamento 1.56.0 mais antigo que a CLI 1.63.0. É higiene de tooling, não do produto.
