---
feature: check-mode
status: approved
source_prd: .aioson/context/prd-check-mode.md
source_briefing: none
sheldon_review: required
prototype: null
prototype_status: none
prototype_feature: null
---

# Implementation Plan — check-mode

## Objective

O mesmo NoteOn de hoje ganha um segundo modo de leitura: o autor troca entre
**Estrutura** e **Check**, marca as linhas do curso, vê a marcação descer pela
subárvore e subir para a linha-mãe, e lê quanto já andou no NoteOn aberto e no
card do catálogo — sem duplicar entidade, rota nem tela.

## Repository evidence

- Production entry point: `pnpm dev` (`concurrently` sobe `tsx watch server/src/main.ts` e `vite`); a tela do NoteOn aberto é `src/features/outline/OutlinePage.tsx` na rota `#/noteon/:id` de `src/core/router.ts`; a escrita entra por `server/src/routes/noteons.ts`, montada em `server/src/app.ts`.
- Existing patterns to reuse:
  - Migração aditiva versionada por `PRAGMA user_version` com o helper idempotente `addColumn` — `server/src/db/migrations.ts:16` e `:72` (precedente exato: as duas colunas de destaque em `noteons`).
  - Escrita que **não** toca `updated_at`: `updateHighlight` em `server/src/repositories/noteonRepository.ts:93`, com rota própria `PATCH /noteons/:id/highlight` (`server/src/routes/noteons.ts:35`) porque `PATCH /noteons/:id` exige `title`.
  - Reescrita estrutural que preserva a linha existente: `replaceOutline` em `server/src/repositories/outlineRepository.ts:69` — o `UPDATE` nomeia as colunas uma a uma e o `INSERT` deixa o resto no `DEFAULT`.
  - Validação por campo presente, "ausente fica como está": `validateNodePatch` em `shared/validation/outline.ts:177` e `validateHighlight` em `shared/validation/highlight.ts:40`.
  - Fila única de escrita com estado "gravando", faixa de erro nomeada e reenvio do mesmo trabalho: `enqueue` em `src/features/outline/useOutlineAutosave.ts:63`.
  - Subárvore como unidade: `subtreeEnd` e `descendantCount` em `src/features/outline/outlineTree.ts:11` e `:25`, puros e cobertos por `tests/unit/outlineTree.test.ts`.
  - Modal do design system com título, consequência, `Esc` e devolução de foco: `src/ui/Modal.tsx`, usado em `OutlinePage.tsx:288` e `:309`.
  - Catálogo de rotas conferido contra o Express nos dois sentidos: `server/src/http/apiCatalog.ts:40` e `registeredApiRoutes()` em `server/src/app.ts:40`, comparados em `tests/api/platform.test.ts`.
  - Tokens fechados e sem hexadecimal novo na tela: `src/ui/tokens.css` (`--ouro`, `--linha-2`, `--fumaca`, `--giz-2`) e o bloco global de `prefers-reduced-motion` em `src/ui/motion.css:24`.
- Test runner: `pnpm test` (= `vitest run`, `package.json`). `aioson detect:test-runner` resolve `vitest.config.ts → npx vitest`; o script do projeto é a forma canônica e **QA reusa exatamente `pnpm test`**. Camadas: `tests/unit/**` (funções puras), `tests/api/**` (Express real em porta efêmera com banco descartável, `tests/helpers/testServer.ts`) e `tests/e2e/**` por `pnpm test:e2e` (Playwright, app inteiro, `playwright.config.ts`). Não há jsdom nem React Testing Library no projeto: "teste focado" de comportamento de tela é Playwright, e de derivação pura é vitest.

### Decisões técnicas resolvidas da evidência

1. **A marcação entra pelo `PATCH` de linha que já existe, e escreve a subárvore.**
   O PRD fixa "o mesmo caminho por linha que já grava título, descrição e mídia",
   e RULE-check-03 exige uma gravação só para a subárvore inteira. As duas coisas
   fecham quando `PATCH /api/noteons/:id/nodes/:nodeId` passa a aceitar `checked`
   e o servidor aplica o valor à subárvore com raiz naquela linha, numa transação.
   Para uma folha a subárvore é ela mesma, então não existe um segundo caminho de
   escrita a construir depois: a fase 2 só passa a expor o controle na linha-mãe.
2. **O modo tem rota própria, pelo precedente do destaque.** `PATCH /noteons/:id`
   valida por `validateNoteOn` e exige `title`; trocar o modo por ele obrigaria o
   cliente a reenviar nome e capa, e duas escritas cruzadas poderiam desfazer um
   rename. `PATCH /api/noteons/:id/view-mode` repete o desenho de
   `PATCH /noteons/:id/highlight` e devolve `{ noteon, nodes }` — o mesmo envelope
   de `replaceOutline` e `patchNode` — para a página reusar `applyOutline`.
3. **RULE-check-12 é sustentada pelo tipo, não por cuidado.** `OutlineNodeInput`
   passa a ser `Omit<OutlineNode, 'position' | 'checked'>`: `validateOutline` não
   consegue montar uma marcação, o `UPDATE` de `replaceOutline` continua sem a
   coluna `checked`, e o `INSERT` da linha nova cai no `DEFAULT 0`. A ação
   estrutural preserva a marcação por construção; remover a subárvore leva as
   marcações junto pelo `DELETE` que já existe (BR-check-14).
4. **Uma definição só de "o que conta".** A contagem e a agregação nascem em
   `shared/`, consumidas pelo servidor (progresso do catálogo) e pela tela (caixa
   e contador do cabeçalho). Duas implementações fariam o cabeçalho dizer "3 de 4"
   e o card dizer "3 de 5". `subtreeEnd` passa a morar em `shared/checkTree.ts` e
   `src/features/outline/outlineTree.ts` a reexporta: a subárvore da ação
   estrutural, da cascata e da agregação vira a mesma definição, nos dois hosts.
5. **Derivação exata, sem controle morto.** Linha **de trabalho** = sem
   descendentes **e** com título, descrição ou mídia (RULE-check-04 e
   RULE-check-14). Uma linha mostra caixa quando é de trabalho **ou** tem ao menos
   uma linha de trabalho na subárvore dela. O estado exibido é o próprio `checked`
   guardado quando ela é de trabalho, e a agregação das linhas de trabalho abaixo
   (todas → marcada, algumas → parcial, nenhuma → vazia) quando não é. O valor
   guardado nunca é apagado pela derivação (RULE-check-01), então avançar e recuar
   nível é ida e volta sem perda (BR-check-16, BR-check-17).
6. **Marcar não reordena o catálogo.** `patchNode` chama `touchNoteOn` a cada
   gravação hoje; ele passa a ser chamado só quando o envio traz campo de
   conteúdo. Envio só com `checked` não toca `updated_at` (RULE-check-02), pelo
   mesmo motivo já declarado em `updateHighlight`.

## Engineering Controls

| Concern | Evidence / trigger | Planned control | Verification | Recovery |
|---|---|---|---|---|
| data/schema change | `server/src/db/migrations.ts` é aditivo por `user_version` e o banco do criador já tem NoteOns e linhas; `ALTER TABLE ADD COLUMN NOT NULL` do SQLite exige `DEFAULT` | Migração 4 `check-mode` pelo helper `addColumn`: `noteons.view_mode TEXT NOT NULL DEFAULT 'outline'` e `outline_nodes.checked INTEGER NOT NULL DEFAULT 0`. Nenhuma tabela nova, `EXPECTED_TABLES` intocado | `pnpm exec tsx scripts/migrate-check.mjs` + `pnpm test` (`tests/api/persistence.test.ts` migrando um banco na versão 3 com dados) — fase 1 | `runMigrations` já copia `noteon.db.bak` antes de aplicar (`migrations.ts:145`); reverter é restaurar o `.bak`. As duas colunas são aditivas: código antigo sobre schema novo continua lendo |
| compatibility | `replaceOutline` (`server/src/services/outlineService.ts:31`) reescreve a lista inteira a cada ação estrutural, e `validateOutline` monta cada linha de uma lista fechada de campos (RULE-check-12) | Manter `checked` fora de `OutlineNodeInput`, de `validateOutline` e do `SET` de `replaceOutline`, com o `Omit` explícito no tipo | `pnpm test` (`tests/api/check.test.ts`: criar, avançar, recuar, mover e remover preservam a marcação de quem continuou existindo) — fase 1 | Nenhuma etapa destrutiva: o caminho estrutural não escreve a coluna. Reverter é remover o `Omit` |
| compatibility | `listNoteOns` ordena por `n.highlight DESC, n.updated_at DESC` (`noteonRepository.ts:51`) e `patchNode` chama `touchNoteOn` em toda gravação de linha (`outlineService.ts:69`) | `patchNode` só chama `touchNoteOn` quando o envio traz campo de conteúdo; `updateViewMode` nunca chama, pelo desenho de `updateHighlight` | `pnpm test` (`tests/api/check.test.ts`: `updatedAt` igual antes e depois, ordem do catálogo inalterada) — fase 1 | O estado externamente visível é só a ordem do catálogo; reverter é restaurar a chamada |
| validation / query construction | `PATCH /noteons/:id/nodes/:nodeId` é rota pública sem auth e passa a aceitar um campo novo; a escrita da subárvore monta uma lista de ids | `validateNodePatch` aceita `checked` por presença e coage com `Boolean()`, como já faz com `styleLocked`; `validateViewMode` recusa valor fora de `VIEW_MODES`; o `UPDATE ... WHERE id IN (...)` monta um `?` por id e nunca interpola id no SQL | `pnpm test` (`tests/api/check.test.ts`: corpo inválido devolve `validation_failed`; linha de outro NoteOn devolve `not_found`) — fase 1 | Nenhum: a escrita só acontece depois da validação, que roda fora da transação |
| concurrency/idempotency | `useOutlineAutosave` serializa `PUT` e `PATCH` numa fila só (`queue` e `enqueue`, `:49` e `:63`); marcar rápido concorreria com a digitação em espera | Marcação e troca de modo entram pela mesma `enqueue`; a resposta do servidor continua sendo a autoridade adotada por `applyOutline` | `pnpm test:e2e` (`tests/e2e/check.spec.ts`: marcar três linhas em sequência e o estado final bater com o disco depois de recarregar) — fase 1 | A gravação da subárvore é idempotente: reenviar o mesmo `checked` dá o mesmo resultado |
| failure/retry | `enqueue` registra o erro e oferece reenvio, mas **não** desfaz o estado local; a caixa marcada de forma otimista continuaria marcada depois da falha, contra RULE-check-11 | `enqueue` ganha um `rollback` opcional; a marcação captura a lista de linhas antes de escrever e a restaura no `catch`. A faixa nomeia a ação e reenvia o mesmo trabalho | `pnpm test:e2e` (`tests/e2e/check.spec.ts`: rota interceptada com 500 → a caixa volta, a faixa nomeia a ação, reenviar grava) — fase 1 | O próprio controle é a recuperação: nada fica no disco quando a escrita falha |
| performance | `adoptNodes` (`src/core/store.ts:17`) julga a linha inalterada comparando campo a campo sem `checked`, e a linha é memoizada; um NoteOn no teto de 300 linhas não repintaria (RULE-check-13, AC-check-21) | `adoptNodes` compara `checked` junto; `CheckLine` é memoizada com `key` no id persistido e recebe um objeto de ações estável, como `OutlineLine`; a cascata pinta otimista antes da resposta | `pnpm test:e2e` (`tests/e2e/check.spec.ts`: a subárvore alcançada pela cascata mostra o estado novo sem recarregar) + medição manual de 300 linhas registrada no QA — fases 1 e 2 | Nenhum estado persistente envolvido |
| contract exposure | `tests/api/platform.test.ts` compara `API_ENDPOINTS` com `registeredApiRoutes()` nos dois sentidos: rota anunciada sem existir e rota existente fora do catálogo quebram a suíte | Rota nova e campo novo entram em `apiCatalog.ts` na mesma mudança que os registra no Express (AC-check-24, AC-noteon-29) | `pnpm test` (`tests/api/platform.test.ts` segue verde sem edição) — fases 1 e 3 | Reverter é remover a entrada junto com a rota |
| localization | `FORBIDDEN_TERMS` e `FORBIDDEN_IDENTIFIERS` (`src/core/vocabulary.ts:14`, `tests/unit/vocabulary.test.ts:30`) barram vocabulário de outro domínio no texto e no código — inclusive `ponto`, `bloco`, `Block` e `Run` | Toda string nova sai de `COPY.check` em `src/core/vocabulary.ts`; identificadores novos ficam em inglês e fora da lista barrada (`checkTree`, `checkRollup`, `viewMode`, `CheckLine`, `setNodesChecked`) | `pnpm test` (`tests/unit/vocabulary.test.ts`) + `pnpm test:e2e` (`tests/e2e/vocabulary.spec.ts`) — fases 1 a 3 | Nenhum estado persistente envolvido |
| accessibility | Nenhuma caixa de marcação existe no produto; o controle mais próximo é `LineStylePicker`, que é `button`. O estado parcial precisa ser anunciado como misto (AC-check-20) | A caixa é `<button type="button" role="checkbox">` com `aria-checked` em `true`, `false` ou `mixed`, `aria-label` com nível, número e título, e `data-state` pintado só por tokens de `src/ui/tokens.css` (RULE-check-10) | `pnpm test:e2e` (`tests/e2e/check.spec.ts`: alcance por `Tab`, acionamento por teclado, `aria-checked="mixed"` na linha-mãe parcial) — fases 1 e 2 | Nenhum estado persistente envolvido |

## Implementation Delta

Um caminho que serve mais de uma capacidade aparece uma vez por capacidade, sempre
com a mesma ação, classificada contra o repositório de hoje.

| CAP | Action | Existing evidence | Exact paths | Required change |
|---|---|---|---|---|
| CAP-check-mode | modify | `server/src/db/migrations.ts` tem três migrações aditivas e o helper `addColumn`; `LATEST_VERSION` sai da última | server/src/db/migrations.ts | Migração 4 `check-mode`: `addColumn` de `view_mode` em `noteons` com `DEFAULT 'outline'` e de `checked` em `outline_nodes` com `DEFAULT 0`. `EXPECTED_TABLES` intocado |
| CAP-check-mode | modify | `shared/types.ts` define `NoteOn`, `NoteOnSummary` e `OutlineNode` | shared/types.ts | `VIEW_MODES = ['outline','check'] as const`, `ViewMode` e `NoteOn.viewMode: ViewMode` |
| CAP-check-mode | create | Nenhuma validação de modo existe; `shared/validation/highlight.ts` é o equivalente de conjunto fechado | shared/validation/viewMode.ts | `validateViewMode(raw): ValidationResult<{ viewMode: ViewMode }>` — campo obrigatório, conferido por presença antes de qualquer conversão, valor dentro de `VIEW_MODES` |
| CAP-check-mode | modify | `noteonRepository.ts:20` monta `NoteOn` da linha e `:93` grava destaque sem tocar `updated_at` | server/src/repositories/noteonRepository.ts | `NoteOnRow` e `toNoteOn` leem `view_mode`; `updateViewMode(db, id, viewMode)` com `UPDATE noteons SET view_mode = ? WHERE id = ?`, sem `touchNoteOn` |
| CAP-check-mode | modify | `noteonService.ts:30` é o precedente `setHighlight`: valida, escreve, devolve | server/src/services/noteonService.ts | `setViewMode(db, id, payload): NoteOnWithOutline` — `notFound` quando o NoteOn não existe, `validationFailed` no valor fora do conjunto, `getNoteOnWithOutline` na volta |
| CAP-check-mode | modify | `server/src/routes/noteons.ts` é a rota fina do NoteOn | server/src/routes/noteons.ts | `PATCH /noteons/:id/view-mode` delegando a `noteonService.setViewMode` |
| CAP-check-mode | modify | `apiCatalog.ts:40` é a lista única conferida contra o Express | server/src/http/apiCatalog.ts | Entrada de `PATCH /api/noteons/:id/view-mode`, com `viewMode` obrigatório e a nota de que não altera a data de atualização |
| CAP-check-mode | modify | `src/core/vocabulary.ts` concentra toda string de tela | src/core/vocabulary.ts | `VOCABULARY.check` e `COPY.check` com os rótulos **Estrutura** e **Check**, o nome acessível do grupo de modos, e o título e o corpo do estado vazio em Check apontando para o modo Estrutura |
| CAP-check-mode | modify | `OutlinePage.tsx` abre o NoteOn numa tela só, com `LoadingSkeleton` antes de `status === 'ready'` (`:210`) e `MediaModal` por id de linha (`:330`) | src/features/outline/OutlinePage.tsx | Lê o modo de `noteon.viewMode`; monta os dois controles de modo no `cabecalho-estrutura`; em Check monta `CheckLine` no lugar de `OutlineLine` e o estado vazio próprio; o esqueleto continua antes de qualquer decisão de modo |
| CAP-check-mode | create | `OutlineLine.tsx` é a linha editável memoizada; nada renderiza a linha em leitura | src/features/outline/CheckLine.tsx | Linha somente-leitura memoizada, com a mesma `key` no id persistido: rótulo de nível ou número, título como texto, descrição em leitura quando existe, botão de assistir mídia quando existe, e a caixa `role="checkbox"` quando a linha tem estado |
| CAP-check-mode | modify | `useOutlineAutosave.ts:63` é a fila única de escrita do NoteOn aberto | src/features/outline/useOutlineAutosave.ts | `setViewMode(mode)` entra pela mesma `enqueue`, com a ação nomeada para a faixa de erro |
| CAP-check-mode | modify | `outline.css` desenha a lista e já tem o corte de 900px em `:191` | src/features/outline/outline.css | Controles de modo no cabeçalho, linha em leitura e caixa de marcação por `data-state`, só com tokens de `src/ui/tokens.css`; o bloco de 900px cobre os controles novos |
| CAP-check-mode | create | Nenhuma suíte de API cobre modo nem marcação | tests/api/check.test.ts | Modo padrão `outline`, modo persistido, valor fora do conjunto recusado, `updatedAt` e ordem do catálogo intactos, marcação da subárvore numa requisição, ação estrutural preservando marcação, remoção levando a marcação junto, progresso no catálogo |
| CAP-check-mode | create | Nenhuma suíte e2e cobre o modo Check | tests/e2e/check.spec.ts | Trocar de modo sem recarregar, ausência dos controles de estrutura, reabrir no modo deixado, estado vazio, esqueleto, 900px, `prefers-reduced-motion`, marcar e desmarcar, cascata com modal, agregação, progresso e falha de escrita |
| CAP-check-mark | modify | `shared/types.ts` define `OutlineNode`, e `OutlineNodeInput` sai dele em `shared/validation/outline.ts:14` | shared/types.ts | `OutlineNode.checked: boolean` |
| CAP-check-mark | create | `src/features/outline/outlineTree.ts` delimita a subárvore mas é de cliente; nada deriva estado a partir dos descendentes | shared/checkTree.ts | Puro e sem import de `src/`: `subtreeEnd`, `subtreeIds`, `isWorkLeaf`, `hasWorkLeafBelow`, `checkProgress` e o tipo `CheckState` com `checked`, `partial` e `empty`. Genérico sobre `Pick<OutlineNode, 'id' \| 'title' \| 'depth' \| 'description' \| 'mediaUrl' \| 'checked'>`, como `applyLevelStyles` já é sobre o dele |
| CAP-check-mark | modify | `outlineTree.ts:11` define `subtreeEnd` e `tests/unit/outlineTree.test.ts` o cobre | src/features/outline/outlineTree.ts | Passa a importar e reexportar `subtreeEnd` de `shared/checkTree.ts`; nenhuma outra função muda |
| CAP-check-mark | modify | `validateNodePatch` (`:177`) aceita campo por presença; `NodePatchInput` (`:17`) é a lista fechada do `PATCH` e `OutlineNodeInput` (`:14`) a da reescrita | shared/validation/outline.ts | `NodePatchInput` ganha `checked`, coagido com `Boolean()` como `styleLocked`; `NodeContentPatch = Omit<NodePatchInput,'checked'>` separa conteúdo de marcação no tipo; `OutlineNodeInput = Omit<OutlineNode,'position' \| 'checked'>` impede a reescrita estrutural de carregar marcação (RULE-check-12) |
| CAP-check-mark | modify | `outlineRepository.ts:124` monta o `UPDATE` de conteúdo por campo presente | server/src/repositories/outlineRepository.ts | `OutlineNodeRow` e `toOutlineNode` leem `checked`; o mapa de colunas de `updateNode` passa a ser `Record<keyof NodeContentPatch, string>`; `setNodesChecked(db, ids, checked)` com `UPDATE outline_nodes SET checked = ? WHERE id IN (...)`, um `?` por id |
| CAP-check-mark | modify | `patchNode` (`outlineService.ts:55`) valida e grava numa transação, sempre chamando `touchNoteOn` | server/src/services/outlineService.ts | Separa conteúdo de marcação: conteúdo continua em `updateNode` mais `touchNoteOn`; `checked` lê a lista ordenada, resolve `subtreeIds` de `shared/checkTree.js` e chama `setNodesChecked` uma vez, sem `touchNoteOn`. Tudo dentro da transação que já existe |
| CAP-check-mark | modify | `adoptNodes` (`src/core/store.ts:17`) compara sete campos e preserva o objeto antigo quando julga a linha igual | src/core/store.ts | A comparação passa a incluir `checked` (RULE-check-13) |
| CAP-check-mark | modify | `apiCatalog.ts:126` descreve o `PATCH` de linha campo a campo | server/src/http/apiCatalog.ts | `checked` entra como parâmetro de corpo do `PATCH /api/noteons/:id/nodes/:nodeId`, dizendo que o valor vale para a subárvore com raiz naquela linha e que não altera a data de atualização |
| CAP-check-mark | modify | `OutlinePage.tsx` monta as ações da lista uma vez, em `useMemo`, para não derrubar a memoização | src/features/outline/OutlinePage.tsx | Ação `onToggleCheck(index)` no mesmo objeto estável; estado por linha vindo de `shared/checkTree.ts`; escrita otimista da subárvore antes da resposta |
| CAP-check-mark | modify | `useOutlineAutosave.ts` não desfaz estado local em falha | src/features/outline/useOutlineAutosave.ts | `enqueue` ganha `rollback` opcional; `setChecked(nodeId, checked)` captura a lista antes, pinta otimista e restaura no `catch` (RULE-check-11) |
| CAP-check-mark | create | `OutlineLine.tsx` é a linha editável memoizada; nada renderiza a linha em leitura | src/features/outline/CheckLine.tsx | A caixa é `button` com `role="checkbox"`, `aria-checked`, `aria-label` de nível, número e título, e `data-state` com os três estados |
| CAP-check-mark | modify | `src/core/vocabulary.ts` concentra toda string de tela | src/core/vocabulary.ts | `COPY.check` ganha o nome acessível da caixa e a ação nomeada da faixa de erro da marcação |
| CAP-check-mark | modify | `outline.css` desenha a lista | src/features/outline/outline.css | Aparência dos três estados da caixa por `data-state`, só com tokens |
| CAP-check-mark | create | Nenhum teste puro cobre subárvore compartilhada nem contagem | tests/unit/checkTree.test.ts | `subtreeEnd` e `subtreeIds` nos três níveis, `isWorkLeaf` com linha em branco, `checkProgress` deixando de fora a linha-mãe e a linha vazia |
| CAP-check-mark | modify | `tests/api/persistence.test.ts` já migra um banco criado numa versão anterior e confere que nada se perde | tests/api/persistence.test.ts | Migrar um banco na versão 3 com NoteOns e linhas: nada se perde, título, nível, descrição e mídia iguais, toda linha nasce sem marcação e todo NoteOn nasce em `outline` (AC-check-25) |
| CAP-check-mark | create | Nenhuma suíte de API cobre modo nem marcação | tests/api/check.test.ts | Os casos de marcação desta capacidade, no mesmo arquivo da linha de CAP-check-mode |
| CAP-check-mark | create | Nenhuma suíte e2e cobre o modo Check | tests/e2e/check.spec.ts | Os casos de marcação desta capacidade, no mesmo arquivo da linha de CAP-check-mode |
| CAP-check-cascade | modify | `OutlinePage.tsx:288` já abre o modal do design system nomeando alvo e consequência | src/features/outline/OutlinePage.tsx | A caixa passa a aparecer na linha com descendentes de trabalho; desmarcar com mais de uma marcação abaixo abre o modal antes de escrever; marcar nunca abre; cancelar não escreve nada (RULE-check-07) |
| CAP-check-cascade | modify | `src/core/vocabulary.ts` concentra toda string de tela | src/core/vocabulary.ts | `COPY.check` ganha título, consequência e rótulo de confirmação do modal de desmarcar, nomeando a linha e quantas marcações vão junto |
| CAP-check-cascade | create | Nenhuma suíte de API cobre modo nem marcação | tests/api/check.test.ts | A subárvore de três níveis marcada e desmarcada numa requisição só, no mesmo arquivo da linha de CAP-check-mode |
| CAP-check-cascade | create | Nenhuma suíte e2e cobre o modo Check | tests/e2e/check.spec.ts | Cascata, modal confirmado e modal cancelado, no mesmo arquivo da linha de CAP-check-mode |
| CAP-check-rollup | create | Nada no projeto deriva estado de linha a partir dos descendentes; `outlineNumbers` é posicional, não agregado | shared/checkRollup.ts | `checkStates(nodes)` devolve uma entrada por linha e `null` onde não há caixa: linha de trabalho devolve o `checked` guardado, linha com descendentes de trabalho devolve a agregação deles, e ninguém escreve estado derivado (RULE-check-01) |
| CAP-check-rollup | modify | `OutlinePage.tsx` calcula `outlineNumbers(nodes)` uma vez por render da lista | src/features/outline/OutlinePage.tsx | O estado por linha passa a vir de `checkStates(nodes)`, calculado no mesmo ponto |
| CAP-check-rollup | create | Nenhum teste puro cobre agregação | tests/unit/checkRollup.test.ts | Todas, algumas e nenhuma folha marcada; linha em branco fora da conta; folha marcada que vira mãe mostra parcial e recupera o guardado ao voltar a ser folha (BR-check-16, BR-check-17) |
| CAP-check-rollup | create | Nenhuma suíte e2e cobre o modo Check | tests/e2e/check.spec.ts | A última folha fechando Item e Módulo sem recarregar, no mesmo arquivo da linha de CAP-check-mode |
| CAP-check-progress | modify | `NoteOnSummary` leva `nodeCount` até a lista (`shared/types.ts:73`) | shared/types.ts | `NoteOnSummary` ganha `checkedCount` e `checkableCount` |
| CAP-check-progress | modify | `SUMMARY_SQL` (`noteonRepository.ts:36`) traz `node_count` por subconsulta e `listNoteOns` devolve o catálogo | server/src/repositories/noteonRepository.ts | Uma consulta a mais, não uma por NoteOn: as linhas de todos os NoteOns em `noteon_id, position, rowid`, agrupadas em memória e passadas por `checkProgress` de `shared/checkTree.js`; `findNoteOnSummary` usa a mesma função sobre `listOutline` |
| CAP-check-progress | modify | `NoteOnListPage.tsx:172` mostra `COPY.noteons.lineCount` dentro de `.meta` | src/features/noteons/NoteOnListPage.tsx | O progresso aparece ao lado da contagem de linhas quando `checkedCount` é maior que zero; sem nenhuma marcação o card fica idêntico ao de hoje (RULE-check-08) |
| CAP-check-progress | modify | `cabecalho-estrutura` mostra o nome do NoteOn e o estado de gravação | src/features/outline/OutlinePage.tsx | Em modo Check o cabeçalho mostra "X de Y" de `checkProgress(nodes)`, calculado da mesma lista que pinta as caixas, e nada quando não há linha |
| CAP-check-progress | modify | `src/core/vocabulary.ts` concentra toda string de tela | src/core/vocabulary.ts | `COPY.check.progress(done, total)` |
| CAP-check-progress | modify | `apiCatalog.ts:56` descreve o que `GET /api/noteons` devolve | server/src/http/apiCatalog.ts | A descrição do catálogo passa a citar o progresso por NoteOn |
| CAP-check-progress | create | Nenhuma suíte de API cobre modo nem marcação | tests/api/check.test.ts | O progresso no catálogo e a linha em branco fora do total, no mesmo arquivo da linha de CAP-check-mode |
| CAP-check-progress | create | Nenhuma suíte e2e cobre o modo Check | tests/e2e/check.spec.ts | O contador andando na mesma interação e o progresso no card, no mesmo arquivo da linha de CAP-check-mode |

## Capability Delivery Plan

| CAP | Phase | Files | Verification |
|---|---|---|---|
| CAP-check-mode | 1 | server/src/db/migrations.ts, shared/types.ts, shared/validation/viewMode.ts, server/src/repositories/noteonRepository.ts, server/src/services/noteonService.ts, server/src/routes/noteons.ts, server/src/http/apiCatalog.ts, src/core/vocabulary.ts, src/features/outline/OutlinePage.tsx, src/features/outline/CheckLine.tsx, src/features/outline/useOutlineAutosave.ts, src/features/outline/outline.css, tests/api/check.test.ts, tests/e2e/check.spec.ts | `pnpm test` + `pnpm test:e2e` + `pnpm exec tsx scripts/migrate-check.mjs` + `pnpm build` + smoke no app real: abrir um NoteOn, clicar em **Check**, fechar e reabrir o app e vê-lo abrir em Check |
| CAP-check-mark | 1 | shared/types.ts, shared/checkTree.ts, src/features/outline/outlineTree.ts, shared/validation/outline.ts, server/src/repositories/outlineRepository.ts, server/src/services/outlineService.ts, server/src/http/apiCatalog.ts, src/core/store.ts, src/features/outline/OutlinePage.tsx, src/features/outline/CheckLine.tsx, src/features/outline/useOutlineAutosave.ts, src/core/vocabulary.ts, src/features/outline/outline.css, tests/unit/checkTree.test.ts, tests/api/persistence.test.ts, tests/api/check.test.ts, tests/e2e/check.spec.ts | `pnpm test` + `pnpm test:e2e` + `node scripts/smoke-boot.mjs` + smoke no app real: marcar uma linha, recarregar a página e a marcação continuar lá, com o NoteOn no mesmo lugar do catálogo |
| CAP-check-cascade | 2 | src/features/outline/OutlinePage.tsx, src/core/vocabulary.ts, tests/api/check.test.ts, tests/e2e/check.spec.ts | `pnpm test` + `pnpm test:e2e` + smoke no app real: marcar um Módulo e ver a subárvore inteira marcar; desmarcá-lo e passar pelo modal |
| CAP-check-rollup | 2 | shared/checkRollup.ts, src/features/outline/OutlinePage.tsx, tests/unit/checkRollup.test.ts, tests/e2e/check.spec.ts | `pnpm test` + `pnpm test:e2e` + smoke no app real: marcar a última folha que faltava e ver Item e Módulo passarem a marcados na mesma interação |
| CAP-check-progress | 3 | shared/types.ts, server/src/repositories/noteonRepository.ts, src/features/noteons/NoteOnListPage.tsx, src/features/outline/OutlinePage.tsx, src/core/vocabulary.ts, server/src/http/apiCatalog.ts, tests/api/check.test.ts, tests/e2e/check.spec.ts | `pnpm test` + `pnpm test:e2e` + `pnpm build` + smoke no app real: marcar linhas, voltar ao catálogo e ler o progresso no card |

## Phase 1 — O NoteOn abre em Check e a linha marcada continua marcada amanhã

- CAP/AC: CAP-check-mode (AC-check-01, AC-check-02, AC-check-03, AC-check-04, AC-check-05, AC-check-06, AC-check-26, AC-check-27, AC-check-22) · CAP-check-mark (AC-check-07, AC-check-08, AC-check-09, AC-check-14, AC-check-15, AC-check-20, AC-check-23, AC-check-24, AC-check-25)
- User-visible outcome: o autor abre um NoteOn pelo catálogo, clica em **Check**, a lista continua na mesma ordem e com o mesmo recuo mas sem nenhum controle de edição, cada linha de trabalho ganha uma caixa, ele marca o que já fez, fecha o app e na volta aquele NoteOn abre em Check com tudo onde ficou — e continua no mesmo lugar do catálogo.
- Implementation:
  1. Migração 4 `check-mode` em `server/src/db/migrations.ts`, pelo helper `addColumn`: `view_mode` em `noteons` com `DEFAULT 'outline'` e `checked` em `outline_nodes` com `DEFAULT 0`. Idempotente como as anteriores, porque `runMigrations` roda a cada boot.
  2. `shared/types.ts`: `VIEW_MODES`, `ViewMode`, `NoteOn.viewMode` e `OutlineNode.checked`.
  3. `shared/checkTree.ts`: `subtreeEnd`, `subtreeIds`, `isWorkLeaf`, `hasWorkLeafBelow`, `checkProgress` e o tipo `CheckState`. `src/features/outline/outlineTree.ts` passa a reexportar `subtreeEnd` daqui — a subárvore da ação estrutural, da cascata e da agregação vira uma definição só, nos dois hosts.
  4. `shared/validation/outline.ts`: `checked` entra em `NodePatchInput` coagido por `Boolean()`; `NodeContentPatch` separa conteúdo de marcação; `OutlineNodeInput` ganha o `Omit` de `checked`.
  5. `shared/validation/viewMode.ts` novo, no desenho de `validateHighlight`: presença antes de conversão, valor dentro de `VIEW_MODES`.
  6. Servidor: `noteonRepository` lê `view_mode` e ganha `updateViewMode` sem `touchNoteOn`; `outlineRepository` lê `checked`, restringe o mapa de colunas de `updateNode` a `NodeContentPatch` e ganha `setNodesChecked` com um placeholder por id; `outlineService.patchNode` separa os dois caminhos e só toca `updated_at` quando o envio traz conteúdo; `noteonService.setViewMode`; `PATCH /noteons/:id/view-mode` em `routes/noteons.ts`; `apiCatalog.ts` ganha a rota nova e o campo `checked` no `PATCH` de linha.
  7. Cliente: `adoptNodes` compara `checked`; `useOutlineAutosave` ganha `setViewMode` e `setChecked` na fila que já existe, com `rollback` no `catch`; `OutlinePage` lê o modo de `noteon.viewMode`, monta os controles **Estrutura** e **Check**, troca `OutlineLine` por `CheckLine` em Check e mostra o estado vazio próprio; `CheckLine` novo, memoizado, com a caixa `role="checkbox"` já mapeando os três estados; `COPY.check` em `vocabulary.ts`; `outline.css` com os controles de modo, a linha em leitura, os estados da caixa por `data-state` e o corte de 900px.
  8. Testes: `tests/unit/checkTree.test.ts`; `tests/api/check.test.ts`; `tests/api/persistence.test.ts` ganha a migração sobre um banco na versão 3 com dados; `tests/e2e/check.spec.ts` com os caminhos de modo e de marcação, inclusive falha de escrita interceptada, `prefers-reduced-motion` e 900px.
  9. Autorar `.aioson/plans/check-mode/harness-contract.json` — `aioson harness:init . --slug=check-mode` semeia os placeholders — com os quatro critérios de gate de runtime, cada um com comando distinto: `RG-build` é `pnpm build`; `RG-migrate` é `pnpm exec tsx scripts/migrate-check.mjs`; `RG-boot` é `node scripts/smoke-boot.mjs`; `RG-smoke` é `pnpm test:e2e`.
- Create/modify/reuse/retire:
  - create: shared/checkTree.ts, shared/validation/viewMode.ts, src/features/outline/CheckLine.tsx, tests/unit/checkTree.test.ts, tests/api/check.test.ts, tests/e2e/check.spec.ts
  - modify: server/src/db/migrations.ts, shared/types.ts, shared/validation/outline.ts, server/src/repositories/noteonRepository.ts, server/src/repositories/outlineRepository.ts, server/src/services/noteonService.ts, server/src/services/outlineService.ts, server/src/routes/noteons.ts, server/src/http/apiCatalog.ts, src/core/store.ts, src/core/vocabulary.ts, src/features/outline/OutlinePage.tsx, src/features/outline/outlineTree.ts, src/features/outline/useOutlineAutosave.ts, src/features/outline/outline.css, tests/api/persistence.test.ts
  - reuse: src/ui/Modal.tsx, src/ui/LoadingSkeleton.tsx, src/ui/ErrorBanner.tsx, src/ui/tokens.css, src/ui/motion.css, src/features/outline/MediaModal.tsx, src/core/router.ts, server/src/app.ts, tests/api/platform.test.ts, tests/unit/outlineTree.test.ts, tests/e2e/helpers.ts
  - retire: nenhum
- Verification: `pnpm test` · `pnpm test:e2e` · `pnpm exec tsx scripts/migrate-check.mjs` · `node scripts/smoke-boot.mjs` · `pnpm build` · caminho real no app rodando (a URL está em `.aioson/preview.json`): abrir um NoteOn com linhas, clicar em **Check**, marcar duas linhas, recarregar a página, voltar ao catálogo conferindo que o NoteOn não subiu de posição, e reabrir para ele abrir em Check com a marcação onde ficou.
- Done when: o NoteOn aberto mostra os dois controles de modo com o corrente indicado; em Check nenhum controle de estrutura e nenhum campo editável aparece e o título é texto; cada linha de trabalho mostra caixa alcançável pelo teclado, com nome acessível de nível, número e título; marcar e desmarcar grava sozinho e sobrevive a recarregar; a escrita que falha devolve a caixa ao estado anterior com a faixa nomeando a ação e reenviando o mesmo trabalho; criar, avançar, recuar e mover no modo Estrutura preservam a marcação, e remover a subárvore leva as marcações junto; `updated_at` e a ordem do catálogo não mudam ao marcar; `GET /api/aioson-play` descreve `checked` e a rota de modo, e `tests/api/platform.test.ts` segue verde; migrar um banco na versão 3 com dados não perde nada e toda linha nasce sem marcação; `pnpm test`, `pnpm test:e2e`, `pnpm build`, `migrate-check` e `smoke-boot` saem com código 0.

## Phase 2 — Marcar o Módulo marca tudo abaixo, e a linha-mãe diz o que está abaixo dela

- CAP/AC: CAP-check-cascade (AC-check-10, AC-check-11, AC-check-19, AC-check-21) · CAP-check-rollup (AC-check-12, AC-check-13, AC-check-14, AC-check-15)
- User-visible outcome: o autor marca a caixa de um Módulo e a subárvore inteira marca de uma vez; a linha-mãe passa a mostrar marcada, parcial ou vazia conforme as folhas abaixo dela, e marcar a última folha que faltava fecha Item e Módulo na mesma interação; desmarcar um Módulo com mais de uma marcação abaixo pergunta antes de apagar.
- Implementation:
  1. `shared/checkRollup.ts` novo: `checkStates(nodes)` devolve uma entrada por linha, `null` onde não há caixa, o `checked` guardado na linha de trabalho e a agregação das folhas de trabalho na linha com descendentes. Nada aqui escreve: o valor guardado da linha-mãe fica intocado esperando ela voltar a ser folha (RULE-check-01).
  2. `OutlinePage` troca o estado por linha pela chamada única a `checkStates(nodes)`, no mesmo ponto em que já calcula `outlineNumbers(nodes)`. A caixa da linha-mãe passa a existir e a mostrar `aria-checked="mixed"` no estado parcial — `CheckLine` já mapeia os três estados desde a fase 1 e não muda.
  3. `onToggleCheck` ganha a direção destrutiva: desmarcar uma linha com mais de uma folha marcada abaixo abre o `Modal` do design system nomeando a linha, quantas marcações vão junto e que marcar de novo marcará a subárvore inteira; cancelar não escreve nada. Marcar nunca abre modal. A escrita continua sendo a mesma requisição única da fase 1, com pintura otimista da subárvore antes da resposta.
  4. `COPY.check` ganha título, consequência e rótulo de confirmação do modal.
  5. Testes: `tests/unit/checkRollup.test.ts` com todas, algumas e nenhuma folha marcada, linha em branco fora da conta, e folha marcada que vira mãe e volta a ser folha; `tests/api/check.test.ts` ganha o caso da subárvore de três níveis marcada numa requisição só; `tests/e2e/check.spec.ts` ganha cascata, modal confirmado e cancelado, e a última folha fechando as mães sem recarregar.
- Create/modify/reuse/retire:
  - create: shared/checkRollup.ts, tests/unit/checkRollup.test.ts
  - modify: src/features/outline/OutlinePage.tsx, src/core/vocabulary.ts, tests/api/check.test.ts, tests/e2e/check.spec.ts
  - reuse: shared/checkTree.ts, src/ui/Modal.tsx, src/features/outline/CheckLine.tsx, src/features/outline/useOutlineAutosave.ts, server/src/services/outlineService.ts
  - retire: nenhum
- Verification: `pnpm test` · `pnpm test:e2e` · caminho real no app rodando: num NoteOn com um Módulo, dois Itens e quatro Subitens, marcar o Módulo e ver as sete linhas marcarem numa gravação; marcar folha a folha e ver o Item passar de vazio a parcial e a marcado; desmarcar o Módulo passando pelo modal, cancelando uma vez e confirmando na outra. Medição de AC-check-21 registrada pelo QA: NoteOn no teto de 300 linhas, marcar o Módulo que carrega todos, reflexo na tela abaixo de 200 ms.
- Done when: marcar e desmarcar uma linha com descendentes aplica o mesmo estado à subárvore inteira e o servidor recebe **uma** gravação; a linha com descendentes mostra marcada com todas as folhas marcadas, parcial com algumas e vazia com nenhuma, e o parcial é anunciado como misto; esse estado nunca é escrito diretamente na linha-mãe; marcar a última folha fecha Item e Módulo na mesma interação; desmarcar com mais de uma marcação abaixo abre o modal nomeando linha e quantidade, e cancelar não escreve nada; marcar nunca abre modal; avançar, recuar e mover uma linha preserva a marcação própria dela e a mãe nova é recalculada; `pnpm test` e `pnpm test:e2e` saem com código 0.

## Phase 3 — O NoteOn e o catálogo dizem quanto do curso já foi marcado

- CAP/AC: CAP-check-progress (AC-check-16, AC-check-17, AC-check-18, AC-check-28)
- User-visible outcome: o cabeçalho do NoteOn em modo Check mostra "X de Y" e o contador anda na mesma interação da marcação; ao voltar para o catálogo, o card daquele curso mostra o progresso ao lado da contagem de linhas, e o card de quem nunca marcou nada continua idêntico ao de hoje.
- Implementation:
  1. `shared/types.ts`: `NoteOnSummary` ganha `checkedCount` e `checkableCount`.
  2. `noteonRepository`: uma consulta a mais — não uma por NoteOn — trazendo `noteon_id`, `title`, `depth`, `description`, `media_url`, `checked` e `position` de todas as linhas em `noteon_id, position, rowid`; agrupa em memória e passa cada grupo por `checkProgress` de `shared/checkTree.js`. `findNoteOnSummary` usa a mesma função sobre `listOutline`. A contagem continua vindo de uma definição só, então cabeçalho e card não podem divergir.
  3. `OutlinePage`: o cabeçalho em modo Check mostra `COPY.check.progress` calculado por `checkProgress(nodes)` — a mesma lista que pinta as caixas, então o contador anda junto com a marcação, sem ida ao servidor. Nada aparece quando o NoteOn não tem linha.
  4. `NoteOnListPage`: dentro de `.meta`, ao lado de `COPY.noteons.lineCount`, o progresso quando `checkedCount` é maior que zero. A resposta continua sendo a única já existente do catálogo.
  5. `apiCatalog.ts`: a descrição de `GET /api/noteons` passa a citar o progresso por NoteOn.
  6. Testes: `tests/api/check.test.ts` ganha o progresso no catálogo, a linha em branco fora do total e o card sem indicador quando não há marcação; `tests/e2e/check.spec.ts` ganha o contador andando na mesma interação, o progresso no card ao voltar e o card intocado de quem não marcou nada.
- Create/modify/reuse/retire:
  - create: nenhum
  - modify: shared/types.ts, server/src/repositories/noteonRepository.ts, src/features/outline/OutlinePage.tsx, src/features/noteons/NoteOnListPage.tsx, src/core/vocabulary.ts, server/src/http/apiCatalog.ts, tests/api/check.test.ts, tests/e2e/check.spec.ts
  - reuse: shared/checkTree.ts, src/features/noteons/noteons.css, server/src/services/noteonService.ts, tests/api/platform.test.ts
  - retire: nenhum
- Verification: `pnpm test` · `pnpm test:e2e` · `pnpm build` · `pnpm exec tsx scripts/migrate-check.mjs` · `node scripts/smoke-boot.mjs` · caminho real no app rodando: marcar três das cinco linhas de um NoteOn e ler "3 de 5" no cabeçalho; acrescentar uma linha em branco no modo Estrutura e o total não subir; escrever o título dela e o total subir; voltar ao catálogo e ler o mesmo progresso no card, com o card de outro NoteOn sem marcação idêntico ao de hoje.
- Done when: o NoteOn aberto em Check mostra "X de Y" contando só as linhas sem linhas abaixo e com conteúdo, sem a linha derivada, e o contador anda na mesma interação da marcação; a linha sem título, descrição e mídia não mostra caixa nem entra no total, e preencher o título faz a caixa aparecer e o total subir; o card do catálogo mostra o progresso quando há ao menos uma linha marcada e fica idêntico ao de hoje quando não há; o progresso chega na mesma resposta única do catálogo, sem recarregar à mão; `pnpm test`, `pnpm test:e2e`, `pnpm build`, `migrate-check` e `smoke-boot` saem com código 0.
