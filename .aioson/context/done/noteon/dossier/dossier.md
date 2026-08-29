---
feature_slug: noteon
schema_version: "1.2"
created_by: dossier-init
created_at: 2026-08-27T03:53:49.771Z
status: active
classification: MICRO
last_updated_by: dossier-init
last_updated_at: 2026-08-27T03:53:49.771Z
---
## Why

_(preencher manualmente — PRD não encontrado ou sem seção de Vision/Problem)_

## What

1. Catálogo de NoteOns com nome, capa opcional, abrir, renomear e excluir.
2. Árvore de três níveis dentro do NoteOn: escrever, avançar, recuar, mover e remover, sempre levando a subárvore junto.
3. Estilo por linha entre h1, h2, h3, texto e negrito, desenhado na própria linha.
4. Descrição opcional por linha, com mostrar/esconder.
5. Um link de mídia por linha, abrindo em modal com iframe.
6. Repropósito completo da base para NoteOn, incluindo manifesto, catálogo de API e banco próprio.

O trabalho é gravado sozinho no banco local do app, sem botão de salvar, e sobrevive a fechar e reabrir.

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

<!-- sha256:170b7635f1e3c22b0856b0f73646c5729b0393073ee977dc72c1953bbfc7ed5a -->
**2026-08-27T03:53:56.241Z** | @dev | _Agent Trail_

Phase 1 preflight: CAP-noteon-reset + CAP-noteon-catalog; AC-noteon-01..06, 26..31, 33, 35, 36. Write paths: manifest.json, package.json, index.html, playwright.config.ts, server/src/db/{paths,schema.sql,migrations,database}, server/src/{app,main}.ts, server/src/http/{errors,apiCatalog}.ts, server/src/routes/{media,noteons}.ts, server/src/repositories/noteonRepository.ts, server/src/services/noteonService.ts, shared/types.ts, shared/validation/noteon.ts, src/core/*, src/ui/*, src/features/noteons/*, src/features/media/videoSource.ts, tests/*. Focused check: pnpm test + pnpm exec tsx scripts/migrate-check.mjs. Smoke: node scripts/smoke-boot.mjs + pnpm dev abrindo o catalogo.

<!-- sha256:32f9d80bbc4b209951682cc73d50d5294cfd23742ca46d44949b1252b7f8595c -->
**2026-08-27T04:21:51.582Z** | @dev | _Agent Trail_

Fase 1 implementada (CAP-noteon-reset, CAP-noteon-catalog; AC-noteon-01 a 06, 26 a 31, 33, 35, 36). Banco passa a data/noteon.db com migracao unica v1 criando noteons e outline_nodes; 87 caminhos do dominio de live retirados; catalogo do NoteOn no ar com criar, renomear, abrir e apagar pelo modal do design system. Verificacao: pnpm test 52/52, pnpm test:e2e 24/24, pnpm build codigo 0, migrate-check OK, smoke-boot OK, harness:check 4/4. Producao: pnpm dev abre o catalogo na raiz e as rotas antigas nao abrem tela nenhuma.

<!-- sha256:bba1bd97ab1ea5b996d16363393032300c88c853f89394984bf8ec78ec257ffa -->
**2026-08-27T04:22:00.388Z** | @dev | _Agent Trail_

Desvio 1 (fase 1): o plano manda apiCatalog.ts anunciar PUT /noteons/:id/outline e PATCH /noteons/:id/nodes/:nodeId desde a fase 1, mas AC-noteon-29 exige que o catalogo liste exatamente as rotas registradas no Express, sem entrada inventada. O PRD vence a nota de sequenciamento: as duas entradas entram na fase 2, junto com as rotas. Desvio 2 (fase 1): outlineRepository.ts ganhou so a metade de leitura (listOutline, countNodes) na fase 1, porque GET /noteons/:id ja e anunciado e precisa devolver as linhas de verdade em vez de lista vazia fixa; replaceOutline e updateNode entram na fase 2 como planejado. Desvio 3 (fase 1): OutlinePage.tsx nasceu na fase 1 com o casco (h1 do nome, esqueleto, aviso de NoteOn inexistente, faixa de erro) porque AC-noteon-36 pertence a fase 1; a fase 2 preenche com a lista de linhas, sem reescrever o casco.

<!-- sha256:cc0d56a1150d223e1ca0abcdbc3468e007f1a355608deb59b39c577697c6b14b -->
**2026-08-27T04:43:46.785Z** | @dev | _Agent Trail_

Fase 2 implementada (CAP-noteon-outline; AC-noteon-07 a 14, 32, 34, 37, 38). Paths: shared/validation/outline.ts, server/src/repositories/outlineRepository.ts (replaceOutline, updateNode, findNode), server/src/services/outlineService.ts, server/src/routes/noteons.ts (PUT outline, PATCH nodes), server/src/http/apiCatalog.ts, src/features/outline/{outlineTree.ts, OutlinePage.tsx, OutlineLine.tsx, useOutlineAutosave.ts, outline.css}, src/core/{store.ts adoptNodes, vocabulary.ts}. Verificacao: pnpm test 96/96, pnpm test:e2e 35/35, pnpm build codigo 0. Producao: pnpm dev, abrir NoteOn, escrever modulos, avancar, recuar, mover, remover com e sem modal, 300 linhas semeadas e editadas no meio.

<!-- sha256:cb5be12618ef2e6c5189d1ead981b3fd52a3676721f38154daa4edcaaa73b4ed -->
**2026-08-27T04:44:01.950Z** | @dev | _Agent Trail_

ADICAO PEDIDA PELO DONO (fora do PRD aprovado, nao contradiz nenhuma AC): cada linha da estrutura ganhou um botao + que escreve uma linha logo abaixo dela, no mesmo nivel, aparecendo junto com os demais controles no hover da linha. Motivo do usuario em 2026-08-27: sem ele, criar uma linha no meio de um curso longo obriga a rolar ate o fim da lista e subir a linha varias vezes. Reusa addLine(index), que ja inseria depois da subarvore no mesmo nivel; respeita o teto de 300 (botao desabilitado). Posicionado antes dos controles de nivel e longe do X, por status-change-confirmation. Coberto por dois testes e2e em tests/e2e/outline.spec.ts. @product deve absorver isto no PRD como parte de CAP-noteon-outline.

<!-- sha256:3a440f016a095310efb338274e1a4001a1268861f2697b70b1eb99979e1c396f -->
**2026-08-27T04:44:02.634Z** | @dev | _Agent Trail_

Desvio 4 (fase 2): o plano previa pintar a linha nova de forma otimista com id draft-* como chave de renderizacao. Na tela real isso perde o que o autor digita entre o clique e a resposta: a troca do id remonta a linha e o texto local morre junto com o id de rascunho. A linha nova passou a ser pintada so quando a lista persistida volta, ja com o id definitivo; as demais acoes estruturais continuam otimistas porque os ids delas ja existem. O contrato do plano (id do cliente nunca vira chave primaria, servidor e autoridade) fica intacto. Desvio 5 (fase 2): o indicador de gravacao passou a contar tambem a digitacao em espera no debounce, nao so a requisicao em voo — dizer gravado com conteudo por gravar contraria AC-noteon-32.

<!-- sha256:1bbc45e30916c4cf2b7846a976138853fe136d4b47a027da1842e286e4cd9e4f -->
**2026-08-27T04:51:35.441Z** | @dev | _Agent Trail_

Fase 3 implementada (CAP-noteon-style; AC-noteon-15, 16, 17, 18). Paths: shared/validation/lineStyle.ts (defaultStyleForDepth 0=h2 1=h3 2=text, applyLevelStyles so em linha destravada), server/src/services/outlineService.ts (deriva no PUT), src/features/outline/{LineStylePicker.tsx, lineStyle.css}, src/features/outline/{OutlineLine.tsx, OutlinePage.tsx, outline.css}, src/core/vocabulary.ts. Verificacao: pnpm test 111/111, pnpm test:e2e 42/42, pnpm build codigo 0. Producao: pnpm dev, trocar o estilo de uma linha, ver o desenho mudar no proprio campo, trocar o nivel e a escolha manual sobreviver. Ajuste visual pedido pelo dono em 2026-08-27: o seletor de estilo saiu de baixo do titulo e foi para o grupo de controles no fim da linha, invisivel ate o hover e com espaco reservado sempre. Motivo: embaixo do titulo ele reservava altura em todas as 300 linhas e cortava a leitura da estrutura.

<!-- sha256:4fb79fda266d7c9bdfb783664e2eb144f4f4f809b2d63ed790072e213c9dbfee -->
**2026-08-27T04:58:57.889Z** | @dev | _Agent Trail_

Fase 4 implementada (CAP-noteon-note; AC-noteon-19, 20, 21, 31). Paths: src/features/outline/{LineDescription.tsx, lineDescription.css}, src/features/outline/{OutlineLine.tsx, OutlinePage.tsx}, src/core/vocabulary.ts, tests/e2e/note.spec.ts. Descricao so existe onde foi pedida; com texto gravado a linha mostra mostrar/esconder nomeado em texto e comeca escondida; esconder nao altera o gravado; apagar e botao proprio e passa pelo modal por perder conteudo (RULE-noteon-07), devolvendo a linha ao estado de quem nunca teve descricao. Revelacao indexada por id de linha, coberta por teste que desce a linha e ve a revelacao ir junto. Verificacao: pnpm test:e2e 48/48, pnpm build codigo 0. Desvio 6 (fase 4): os pontos de composicao por ReactNode de OutlineLine foram trocados por props primitivas mais um objeto de acoes estavel, e LineStylePicker/LineDescription passaram a ser montados dentro da propria linha. Motivo: slot ReactNode e recriado a cada render da pagina, o que anulava o memo da linha — justamente o controle de desempenho que o plano declara para AC-noteon-37. O contrato do plano (linha isolada, memoizada, com chave no id persistido) so passa a valer de verdade assim.

<!-- sha256:619b84626e39640e29635457b15b78651216a40ea19803ecea1b2d24571881cd -->
**2026-08-27T05:21:30.928Z** | @dev | _Agent Trail_

Fase 5 implementada (CAP-noteon-media; AC-noteon-22, 23, 24, 25, 31). Paths: src/features/outline/{MediaModal.tsx, LineMedia.tsx, mediaModal.css}, src/features/outline/{OutlineLine.tsx, OutlinePage.tsx}, src/ui/Modal.tsx, src/core/vocabulary.ts, tests/e2e/media.spec.ts. Um link por linha; com link a linha mostra o acesso; o modal do design system toca YouTube em youtube-nocookie nas quatro formas; vigia de carregamento troca o quadro por erro nomeando a linha; saida para nova janela sempre visivel em origem web; link invalido recusado na propria linha e tambem no servidor. Modal.tsx passou a guardar o elemento ativo na abertura e devolver o foco no desmonte. Defeito real achado pelo e2e e corrigido: o mousedown no fundo do modal jogava o foco no body depois da devolucao, entao o clique fora nao devolvia o autor a mesma linha (AC-noteon-24); a correcao e preventDefault no fundo. Verificacao: pnpm test 111/111, pnpm test:e2e 56/56, harness 4/4, ac:test-audit PASS 38/38.

<!-- sha256:4266d985194b28b58f5bbcad1c219ebf9d9edd585db676406347544bfdabe9d5 -->
**2026-08-27T05:21:43.838Z** | @dev | _Agent Trail_

AJUSTE PEDIDO PELO DONO em 2026-08-27 (fora do PRD, nao contradiz AC): o grupo de controles da linha saiu do fluxo e passou a pintar por cima da linha so no hover. Causa real relatada: o grupo reservava cerca de 360px em toda linha o tempo todo, e o titulo — que e o conteudo do produto — ficava truncado para caber no que sobrava. Agora o titulo usa a largura inteira para ser lido. O grupo continua clicavel mesmo transparente de proposito: com mouse o hover sempre precede o clique. Com o campo em foco e o mouse longe da linha os controles somem (pedido explicito do dono); com o mouse sobre a linha eles ficam, porque some-los ali custaria dois cliques no caminho mais comum de montar estrutura (escrever o titulo e avancar a linha em seguida). PENDENTE DE @product: o dono tambem propos um seletor de largura da pagina (70/80/90/95/100%). Nao implementado porque exige preferencia persistida, e o app ficou sem superficie de preferencias no reset (a tabela preferences saiu com o dominio anterior) e AC-noteon-06 tem teste e2e que proibe localStorage. Precisa de decisao de produto e de migracao propria.

<!-- sha256:27516869ec8be264ff07807dc65fc317ee46be69cddda78f3fd78330fd7c8ac8 -->
**2026-08-27T05:35:47.504Z** | @dev | _Agent Trail_

AJUSTES PEDIDOS PELO DONO em 2026-08-27 (fora do PRD, nenhuma AC contradita). 1) Controles somem enquanto o autor digita e voltam ao primeiro movimento do mouse, via data-typing na linha. Correcao de um erro meu: eu tinha condicionado ao hover, supondo que o mouse estaria longe ao digitar; o print do dono mostrou o caso comum — clicar no campo e digitar sem mover o mouse — em que o veu ficava exatamente por cima do cursor. Digitar e o sinal certo, nao o hover. 2) A coluna do nivel passou a numerar: Modulo continua nomeado, Itens contam de 1 dentro de cada Modulo e Subitens contam dentro do Item, como 1.2. Funcao pura outlineNumbers em outlineTree.ts, com 5 testes de unidade e 1 e2e que confere a renumeracao ao mover. Os aria-label de linha e de todos os controles passaram a nomear pelo numero de leitura em vez da posicao plana, e AC-noteon-13 continua satisfeita (nivel e numero anunciados). 3) Defeito real corrigido junto: a faixa do veu do grupo de controles interceptava clique no titulo, entao nao dava para pôr o cursor no fim de um titulo longo; agora so os controles recebem clique. Verificacao: pnpm test 116/116, pnpm test:e2e 57/57, harness 4/4, ac:test-audit PASS.

<!-- sha256:3a9883aa2249cd57840378ad6524ab41db8e64c47e4e2eaf8b170e7ef60a0411 -->
**2026-08-27T16:44:26.024Z** | @qa | _Agent Trail_

QA verdict: FAIL (2 bloqueantes). Evidencia CAP/AC: 37/38 ACs PASS no app real; pnpm test 116/116, pnpm test:e2e 57/57, pnpm build 0, migrate-check OK, smoke-boot OK, ac:test-audit 38/38. Smoke de producao: pnpm dev com PORT/BACKEND_PORT injetados, gravando em data/noteon.db (schema v1), criar/estruturar/estilo/descricao/midia/recarregar/apagar pela tela real; clave.db nunca aberto. Bloqueadores: Q-01 AC-noteon-22 — com link gravado a linha nao mostra o acesso a midia (.linha-acoes nasce opacity:0 e o botao ▶ mora dentro dele); o e2e media.spec.ts:33,37 e falso positivo porque toBeVisible() do Playwright passa com opacity:0. Q-02 rules:check --changed FAIL com 3 HIGH de source-code-language-convention (titulo em tests/api/noteons.test.ts:416, erro em tests/e2e/media.spec.ts:157, nomes em tests/e2e/noteons.spec.ts:35). Conselho nao bloqueante: 5 MED da mesma regra mais ~30 identificadores pt-BR que o scanner nao alcanca; classes CSS novas em portugues contra a decisao do proprio plano; JSON malformado devolve 500 em vez de 400; adicoes fora do PRD pedidas pelo dono (botao +, numeracao de nivel, grupo de controles no hover) precisam ser absorvidas por @product.

<!-- sha256:52f5fdd5715959d051e383be258583fdbabe2362c26041a94d1af249ea088d5b -->
**2026-08-27T17:03:50.600Z** | @dev | _Agent Trail_

Correcao do pacote de QA (qa-report-noteon.md). Q-01 AC-noteon-22: o acesso a midia saiu de .linha-acoes — grupo que nasce opacity:0 e por isso nunca poderia carregar um sinal de estado — e passou a morar no corpo da linha, em LineMedia.tsx, como chip nomeado em texto '▶ assistir midia', mesma disciplina do controle de mostrar/esconder descricao. Paths: src/features/outline/LineMedia.tsx, OutlineLine.tsx, OutlinePage.tsx, mediaModal.css, src/core/vocabulary.ts (COPY.outline.watchMedia). Junto: onMediaOpen passou a receber o id da linha em vez do indice, e o estado 'playing' guarda o id — mover ou remover linha com o modal aberto nao troca o video por baixo. Q-02 rules:check: 3 HIGH mais 5 MED mais ~30 identificadores pt-BR que o scanner nao alcanca, renomeados em 9 arquivos de teste por um renomeador que so toca posicao de codigo (strings, templates e comentarios continuam em pt-BR). rules:check . --changed agora RULES=OK, 0 violacoes em 75 arquivos. Extra nomeado pelo QA: corpo JSON malformado devolvia 500 internal_error; errors.ts passou a traduzir erro 4xx do express.json em 400 malformed_body (e 413 body_too_large), com teste em tests/api/platform.test.ts. Verificacao: pnpm test 117/117, pnpm test:e2e 57/57, pnpm build codigo 0, migrate-check OK, smoke-boot OK, harness:check 4/4, ac:test-audit PASS 38/38. Producao: pnpm dev com PORT/BACKEND_PORT injetados, gravando em data/noteon.db; o chip de midia aparece sem hover (shots/repro-sem-hover.png).

<!-- sha256:bc23fac13f7ddae956225d49cf43352c31fd53d691909246094ea04ea1c0bdff -->
**2026-08-27T17:04:01.847Z** | @dev | _Agent Trail_

DESVIO CONSCIENTE registrado, nao corrigido: o plano decidiu em 'Decisoes tecnicas resolvidas da evidencia' que 'classe nova do NoteOn nasce em ingles', e a entrega criou ~40 classes em portugues (.linha-estrutura, .titulo-linha, .linha-acoes, .botao-midia, .rotulo-nivel, .marca-gravacao, .lista-noteons, e as tres que esta correcao acrescentou: .linha-midia-bloco, .midia-controles, .abrir-midia). O QA classificou como conselho, nao bloqueio, e ofereceu duas saidas: corrigir junto do Q-02 ou registrar como desvio consciente. Escolhi registrar. Motivo: rules:check nao mede nome de classe CSS, o efeito funcional e zero, e a renomeacao alcanca 84 pontos de className, 10 folhas de estilo e os seletores de toda a suite e2e — diff grande e puramente estetico logo antes do reteste, sem mover o veredito. Fica como passe unico separado, junto com a decisao sobre os data-testid, que hoje tambem sao pt-BR e que nem a regra nem o plano alcancam. Precisa de decisao do dono para ser agendado.

<!-- sha256:c0ea2bb7888cd603b9625f51c2479ad9e28577aa79aa24fe9f2da49216b243e2 -->
**2026-08-27T17:12:12.745Z** | @qa | _Agent Trail_

QA ciclo 2 — verdict: PASS. Reverificacao independente do pacote de correcao, com evidencia nova. Q-01 fechado: o acesso a midia saiu do grupo de hover e a medida de opacidade efetiva le 0.85 para ele contra 0.00 para um controle que continua escondido, na mesma execucao com o ponteiro afastado — a assertiva discrimina e teria pego o defeito original. Q-02 fechado: rules:check --changed RULES=OK, 0 violacoes em 75 arquivos. Extra fechado: corpo malformado devolve 400 malformed_body no servidor vivo, era 500. Evidencia: 38/38 ACs PASS, pnpm test 117/117, pnpm test:e2e 57/57, build/migrate/boot OK, harness 4/4, ac:test-audit 38/38, 15/15 sondagens de fronteira, smoke de producao no pnpm dev gravando em data/noteon.db, clave.db nunca aberto. Gate D aprovado. Aberto como conselho, nao bloqueio: classes CSS em pt-BR (desvio consciente registrado pelo @dev) e tres adicoes fora do PRD pedidas pelo dono, que precisam de absorcao do @product.

## Revision Requests

_(vazio — populado a partir da Phase 2)_
