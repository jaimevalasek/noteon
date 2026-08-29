---
feature_slug: highlight
schema_version: "1.2"
created_by: dossier-init
created_at: 2026-08-27T20:14:21.010Z
status: active
classification: MICRO
last_updated_by: dossier-init
last_updated_at: 2026-08-27T20:14:21.010Z
---
## Why

_(preencher manualmente — PRD não encontrado ou sem seção de Vision/Problem)_

## What

1. Marcar e desmarcar um NoteOn como destaque ou super destaque, pela lista.
2. A lista ordenada por nível de destaque e, dentro da faixa, por atualização.
3. Rótulo padrão de cada nível, renomeável, valendo para todos os NoteOns dele.
4. Rótulo próprio por NoteOn, que sobrescreve o padrão do nível.
5. Cor por nível, escolhida de uma paleta fechada, pintando a linha na lista.

Tudo grava sozinho no banco local, sem botão de salvar, e sobrevive a fechar e
reabrir — a mesma disciplina de RULE-noteon-13.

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

<!-- sha256:b0f39ed6d8d325ef281c382bf282afbc7e5353e4c7eba288ba43a7df67d07ef7 -->
**2026-08-27T20:14:33.308Z** | @dev | _Agent Trail_

Fase 1 implementada (CAP-highlight-mark, CAP-highlight-order; AC-highlight-01, 02, 03, 04, 05, 14, 15, 16, 18). Migracao 2 aditiva: duas colunas em noteons com DEFAULT mais highlight_tiers semeada com CHECK de nivel e cor; EXPECTED_TABLES ganhou highlight_tiers. Ordem passou a ORDER BY highlight DESC, updated_at DESC com indice proprio. PATCH /noteons/:id/highlight como rota propria, sem tocar updated_at. GET /noteons devolve { noteons, tiers } numa resposta so. UI: HighlightPicker no grupo de acoes, HighlightBadge em .meta sempre visivel — licao do ciclo anterior de noteon, onde sinal de estado dentro de container com opacidade reduzida virou FAIL de QA. Verificacao: pnpm test 132/132, pnpm test:e2e 67/67, pnpm build codigo 0. DESVIO 1: a migracao precisou de guarda de idempotencia (addColumn le PRAGMA table_info) porque ADD COLUMN nao tem IF NOT EXISTS e persistence.test.ts reaplica a cadeia; a versao 1 ja era idempotente, entao a guarda alinha as duas. DESVIO 2: src/core/api.ts nao foi tocado — o tipo do catalogo virou NoteOnCatalog em shared/types.ts, onde servidor e cliente ja compartilham modelo. DESVIO 3: vocabulary.ts foi tocado na fase 1, nao na 2, porque o seletor de nivel precisa dos nomes dos niveis. CORRECAO MINHA: os valores de cor nasceram em pt-BR e foram trocados para ingles (gold, green, sky, lilac, smoke) antes de qualquer commit, porque sao valores gravados no banco e o plano fixou identificador novo em ingles.

<!-- sha256:fdba1bdf43423b36fe006ac0b41777c11361f8c2f98cd67c04c2ab3e53dcf48a -->
**2026-08-27T20:31:21.228Z** | @dev | _Agent Trail_

Fase 2 implementada (CAP-highlight-label, CAP-highlight-color; AC-highlight-06 a 13 e 17). Paths: server/src/services/highlightService.ts, server/src/routes/highlightTiers.ts, server/src/app.ts, server/src/http/apiCatalog.ts, src/features/noteons/{HighlightTiersForm.tsx, HighlightColorPicker.tsx, NoteOnListPage.tsx, noteons.css}, src/core/vocabulary.ts. O rotulo exibido resolve no cliente (proprio do NoteOn, senao o do nivel): o servidor nunca copia rotulo de nivel para dentro de linha, entao renomear alcanca todos os que nao sobrescrevem. Apagar o rotulo proprio e acao nomeada no modal, distinta de tirar o destaque. DEFEITO REAL ACHADO PELO SMOKE DE PRODUCAO, e so por ele: eu tinha editado a migracao 2 depois que ela ja rodara num banco real, entao o data/noteon.db do dono ficou com cores em pt-BR (ouro, ceu) e um CHECK que recusaria os valores em ingles que o servidor passou a mandar. Nem os testes nem o e2e pegariam: os dois partem de banco novo, que sempre ve a versao final da migracao. Consertado com a migracao 3, aditiva como manda a convencao: reconstroi highlight_tiers com o CHECK certo e traduz as linhas legadas. Coberta por dois testes de persistencia, um deles reconstruindo o estado exato do banco antigo. O banco do dono foi reparado no boot seguinte e esta em schema v3. Ajuste visual: o seletor de nivel cortava SUPER DESTAQUE (max-width 132px para 156px). Verificacao final: pnpm test 139/139, pnpm test:e2e 72/72, pnpm build codigo 0, migrate-check schema v3, smoke-boot 13 rotas, rules:check RULES=OK, ac:test-audit PASS 19/19. Producao: pnpm dev sobre o data/noteon.db real do dono, com os NoteOns dele intactos apos a migracao.

<!-- sha256:1de09489b725dbedc326176ce653468b4fc6a93e826707576db7256ffdd84363 -->
**2026-08-27T20:52:44.764Z** | @qa | _Agent Trail_

QA verdict: FAIL (3 bloqueantes). 17/19 ACs PASS no app real. Verificacao independente: pnpm test 139/139, pnpm test:e2e 72/72, build/migrate/boot OK, rules:check RULES=OK, ac:test-audit 19/19, smoke de producao sobre o data/noteon.db real do dono (schema v3, NoteOns intactos). Bloqueadores, nenhum deles visivel para a suite: Q-01 (HIGH) a gravacao dos niveis grava metade e diz que falhou — o modal manda um PATCH por nivel num laco sem transacao, entao nivel 2 persiste, nivel 1 e recusado, a lista segue com o valor antigo ate recarregar e o autor cancela achando que nada mudou; reproduzido na tela em qa-evidence/repro-partial-write.spec.ts. Q-02 (HIGH) PATCH /noteons/:id/highlight sem highlightLabel apaga o rotulo proprio gravado, e o catalogo de API declara o campo como opcional — contradiz RULE-highlight-05 no contrato do servidor, que e o que GET /api/aioson-play publica para o orquestrador do Play. Q-03 (MED) highlight null e aceito com 200 e vira nivel 0 em vez de recusado, contra AC-highlight-03. Q-02 e Q-03 tem a mesma causa: validateHighlight le valor onde deveria checar presenca; validateNodePatch em shared/validation/outline.ts ja resolve isso com if (campo in input) e e o padrao a seguir. O buraco de teste que deixou os tres passarem: nenhum caso cobre campo ausente ou nulo. Observado e nao alterado: o NoteOn Curso Aioson Play do dono esta com highlight 2; nao da para atribuir se foi ele testando ou residuo meu, e reverter destruiria uma escolha dele.

<!-- sha256:9b73a8f357cbb0bd4f261455300b30d64083d5e60fdf49f983478b9944405bf1 -->
**2026-08-27T21:06:55.539Z** | @dev | _Agent Trail_

Correcao do pacote de QA (qa-report-highlight.md), tres achados fechados. Q-02 e Q-03 tinham a mesma causa e um conserto so: validateHighlight passou a checar presenca antes de converter — nivel obrigatorio e conferido por 'highlight' in input mais typeof number (null, undefined, ausente e '2' viram 422 em vez de nivel 0), e highlightLabel virou opcional de verdade, no desenho de validateNodePatch; updateHighlight em noteonRepository monta o UPDATE so com as colunas presentes, como updateNode ja fazia. A tela passou a mandar so o nivel ao marcar: reenviar o rotulo era o que escondia o buraco. Q-01: PATCH /highlight-tiers/:level virou PUT /highlight-tiers, que valida a lista inteira antes de escrever e grava dentro de db.transaction, no desenho de replaceOutline; o erro nomeia tiers.{index}.label, entao o formulario pinta o campo certo em vez de adivinhar o primeiro rotulo vazio — isso fecha junto o conselho nao bloqueante do relatorio. apiCatalog trocou a entrada da rota e corrigiu a descricao de highlightLabel. Testes que nasceram do buraco: nenhum caso cobria campo ausente ou nulo, so valores errados; entraram 5 casos de API (ausente, null, undefined, texto numerico, corpo vazio, lista incompleta, nivel repetido, recusa sem escrita parcial) e 2 e2e (recusar um nivel nao deixa o outro gravado; mudar o nivel pela lista nao apaga o rotulo proprio). Verificacao: pnpm test 144/144, pnpm test:e2e 74/74, pnpm build codigo 0, migrate-check schema v3, smoke-boot 13 rotas, rules:check RULES=OK, ac:test-audit PASS. Producao: 24/24 sondagens no servidor real, incluindo as tres reproducoes que falhavam antes; o repro de escrita parcial na tela agora passa e fica na suite de evidencia como guarda.

<!-- sha256:9fc3b8bb69ec80428b2e1a7cab280d52bc88e8d680ed21bb5de04367d514dc47 -->
**2026-08-27T21:10:22.623Z** | @qa | _Agent Trail_

QA ciclo 2 — verdict: PASS. Reverificacao independente com evidencia nova, nao com a alegacao do dossie. Q-01 fechado: PUT /highlight-tiers valida a lista inteira antes de escrever e grava em transacao; sondagem viva mostra o PUT recusado deixando o disco identico, e na tela o repro dirigido agora passa (recusar e cancelar deixa 'Super destaque' no disco). Q-02 fechado: PATCH {highlight:1} sobre NoteOn com rotulo 'Regravar aula 3' mantem o rotulo, e o vazio continua voltando ao padrao. Q-03 fechado: null, undefined, ausente, corpo vazio e '2' viram 422 highlight, com o estado gravado intacto depois de cada recusa. Conselho do ciclo 1 tambem fechado: o erro nomeia tiers.{index}.label e o aria-invalid cai no nivel certo. Evidencia: 19/19 ACs PASS, pnpm test 144/144, pnpm test:e2e 74/74, build/migrate/boot OK, rules:check RULES=OK, ac:test-audit PASS, 24/24 sondagens no servidor real. Gate D aprovado. Aberto como conselho: estado global dos niveis nos testes e2e, e as classes CSS herdadas em pt-BR, que seguem no desvio consciente registrado em noteon.

## Revision Requests

_(vazio — populado a partir da Phase 2)_
