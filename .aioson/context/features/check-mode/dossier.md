---
feature_slug: check-mode
schema_version: "1.2"
created_by: dossier-init
created_at: 2026-08-28T06:03:52.222Z
status: active
classification: MICRO
last_updated_by: dossier-init
last_updated_at: 2026-08-28T06:03:52.222Z
---
## Why

_(preencher manualmente — PRD não encontrado ou sem seção de Vision/Problem)_

## What

1. Botão de modo no NoteOn aberto: **Estrutura** e **Check**. Estrutura é a tela
   de hoje, sem alteração de comportamento.
2. Modo Check somente-leitura para a estrutura: título como texto, sem criar,
   remover, avançar, recuar, mover nem trocar estilo. Descrição e mídia
   continuam visíveis e a mídia continua abrindo no modal de hoje.
3. Caixa de marcação em cada linha, com gravação automática, sem botão de salvar,
   pelo mesmo caminho de escrita por linha que já existe.
4. Cascata para baixo: marcar ou desmarcar uma linha aplica o mesmo estado a toda
   a subárvore, numa gravação só.
5. Agregação para cima: a linha com descendentes mostra marcada, parcial ou
   vazia conforme as folhas abaixo dela.
6. Confirmação só na direção destrutiva: desmarcar uma linha que tem mais de uma
   linha marcada abaixo abre o modal do design system antes de apagar aquelas
   marcações.
7. Progresso em dois lugares: "X de Y" no NoteOn aberto em modo Check, e no card
   do catálogo quando aquele NoteOn tem ao menos uma linha marcada.
8. O modo escolhido persiste por NoteOn e é o modo em que ele reabre.

## Code Map

```yaml
files: []
modules: []
patterns: []
```

## Rules & Design-Docs aplicáveis

_(vazio — populado a partir da Phase 2)_

## Agent Trail

_(vazio — populado a partir da Phase 2)_

<!-- sha256:559b73753188d1bb2b3a56ed112d06cc89eb2642bbdca9b65563e2a8ca30fe9c -->
**2026-08-28T06:03:59.231Z** | @dev | _Agent Trail_

Phase 1 preflight: CAP-check-mode (AC-check-01..06, 22, 26, 27) + CAP-check-mark (AC-check-07, 08, 09, 14, 15, 20, 23, 24, 25); write paths: server/src/db/migrations.ts, shared/types.ts, shared/checkTree.ts, shared/validation/viewMode.ts, shared/validation/outline.ts, server/src/repositories/{noteonRepository,outlineRepository}.ts, server/src/services/{noteonService,outlineService}.ts, server/src/routes/noteons.ts, server/src/http/apiCatalog.ts, src/core/{store,vocabulary}.ts, src/features/outline/{OutlinePage.tsx,CheckLine.tsx,useOutlineAutosave.ts,outlineTree.ts,outline.css}, tests/unit/checkTree.test.ts, tests/api/{check,persistence}.test.ts, tests/e2e/check.spec.ts; focused check: pnpm test; smoke: pnpm test:e2e + node scripts/smoke-boot.mjs + pnpm exec tsx scripts/migrate-check.mjs; prototype binding: none (briefings/clave excluido, autoridade visual = producao)

<!-- sha256:cefb1821450ea60825a14ff9c139abf8139b36ee559721d368f00d96b04139f6 -->
**2026-08-28T06:21:29.070Z** | @dev | _Agent Trail_

Fase 1 implementada (CAP-check-mode AC-01..06,20,22,24,26,27 + CAP-check-mark AC-07,08,09,14,15,23,25): migracao 4 aditiva (view_mode/checked), shared/checkTree.ts, validacao viewMode, OutlineNodeInput sem checked, updateViewMode e setNodesChecked, patchNode separando conteudo de marcacao, PATCH view-mode, apiCatalog, adoptNodes compara checked, CheckLine, controles de modo, enqueue com rollback. Verificacao: pnpm test 187 passed; pnpm test:e2e 101 passed; pnpm build OK; migrate-check schema v4; smoke-boot 14 rotas. Producao: abrir NoteOn, clicar Check, marcar, recarregar mantem marcacao e modo, catalogo nao reordena. Desvios: nenhum

<!-- sha256:ac12d74831d14d4bbdc43ba5936dca6be67044f648eb258f3ffe927e347a3e24 -->
**2026-08-28T06:25:22.520Z** | @dev | _Agent Trail_

Fase 2 implementada (CAP-check-cascade AC-10,11,19 + CAP-check-rollup AC-12,13,14,15): shared/checkRollup.ts com checkStates/markedBelow/workBelow (so leitura: o valor guardado na linha-mae nunca e reescrito), OutlinePage passa a derivar o estado por linha dele, caixa na linha-mae com aria-checked=mixed no parcial, onToggleCheck com direcao destrutiva e modal do design system nomeando linha e quantidade, COPY.check.uncheck*. Verificacao: pnpm test 202 passed (tests/unit/checkRollup.test.ts 15 novos); playwright tests/e2e/check.spec.ts 20 passed; pnpm build OK. Desvios: nenhum

<!-- sha256:c877ebb2ac9668034e9494622971d19599de7d39ae7228d2fc89c8c2200b591c -->
**2026-08-28T06:35:32.694Z** | @dev | _Agent Trail_

Fase 3 implementada (CAP-check-progress AC-16,17,18,28): NoteOnSummary com checkedCount e checkableCount; progressByNoteOn no noteonRepository faz uma consulta a mais para todos os NoteOns e passa cada grupo por checkProgress, a mesma funcao do cabecalho, entao card e cabecalho nao divergem; contador no cabecalho em modo Check; progresso no card quando ha marcacao; apiCatalog cita o progresso. AC-check-21 virou medicao automatizada no e2e (300 linhas, clique ate o quadro pintado, abaixo de 200ms). Verificacao: pnpm test 207 passed; pnpm test:e2e 98 passed; harness:check 4 de 4; ac:test-audit strict PASS 29 de 29. Desvio: o contador do cabecalho aparece quando ha linha de trabalho, para nao mostrar zero de zero num NoteOn so de linhas em branco

<!-- sha256:75865d1f0a70fa729d04951210e37b83022f056cdee55b0f01b26db0462960f3 -->
**2026-08-28T06:35:42.159Z** | @dev | _Agent Trail_

Smoke no app real do preview (localhost:3528, banco do criador): backend subiu em schema v4, GET /api/aioson-play anuncia PATCH /api/noteons/:id/view-mode e o campo checked, e os dois NoteOns que ja existiam sobreviveram intactos com viewMode outline e nenhuma linha marcada (Curso Aioson Play: 5 linhas, 3 marcaveis; Curso Desenvolvimento de Sites Com IA: 3 linhas, 1 marcavel). Pedido de produto fora deste PRD, levantado pelo autor durante a fase 1 e adiado por decisao dele: categorizar NoteOn por tipo (curso, anotacao, to-do). Rota combinada: terminar check-mode e depois rotear para @product

<!-- sha256:6327982865776236409f82367b0633a62324ddb710d57aadbe8f3eefdc19f50e -->
**2026-08-28T07:28:06.237Z** | @qa | _Agent Trail_

QA verdict PASS. 28/28 ACs com evidencia concreta no app real do Play (:3528 + backend :3527, banco data/noteon.db). Smoke: botao Check grava view_mode no disco; caixa grava outline_nodes.checked lido de volta a cada passo; cascata de 300 linhas em 65 ms; falha 500 devolve a caixa sem gravar; updated_at inalterado. Migracao 4 conferida no banco real (bak v3 sem as colunas, live v4, mesmos 2 NoteOns e 8 linhas, zero desvio). Suites: 207/207 unit+api, 98/98 e2e, rules:check 0 violacoes, build ok. Blockers: nenhum.

## Revision Requests

_(vazio — populado a partir da Phase 2)_
