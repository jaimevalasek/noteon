---
feature: highlight
status: approved
source_prd: .aioson/context/prd-highlight.md
source_briefing: none
sheldon_review: required
prototype: null
prototype_status: none
prototype_feature: null
---

# Implementation Plan — highlight

## Objective

O autor marca um NoteOn como destaque ou super destaque na própria lista, ele
sobe para a faixa dele na hora com cor e rótulo, e o autor decide como cada nível
se chama e de que cor ele é.

## Repository evidence

- Production entry point: `pnpm dev` (`concurrently` sobe `tsx watch server/src/main.ts` e `vite`); backend Express em `server/src/app.ts` (`BACKEND_PORT`), webview Vite servindo `index.html` → `src/main.tsx` → `src/App.tsx` (`PORT`). Em produção: `pnpm start`. O catálogo é a rota `#/noteons`, servida por `src/features/noteons/NoteOnListPage.tsx`.
- Existing patterns to reuse: rota fina → serviço → repositório (`server/src/routes/noteons.ts` → `server/src/services/noteonService.ts` → `server/src/repositories/noteonRepository.ts`); validação compartilhada com `ValidationResult`/`FieldError` rejeitando antes da escrita (`shared/validation/result.ts`, `shared/validation/noteon.ts`); migrações aditivas por `PRAGMA user_version` com backup pós-checkpoint (`server/src/db/migrations.ts`); superfície síncrona única de banco (`server/src/db/database.ts`); catálogo de API conferido contra as rotas registradas (`server/src/http/apiCatalog.ts` + `server/src/app.ts`); modal do design system (`src/ui/Modal.tsx`), esqueleto (`src/ui/LoadingSkeleton.tsx`) e faixa de erro com repetir (`src/ui/ErrorBanner.tsx`); servidor de teste que sobe o `createApp` real com banco descartável (`tests/helpers/testServer.ts`); disciplina de revelação e de apagar como ação nomeada, já provada em `src/features/outline/LineDescription.tsx`.
- Test runner: `pnpm test` (`vitest run`) — resolvido por `aioson detect:test-runner .` (→ Vitest, `vitest.config.ts`). QA reusa este comando exato. Ponta a ponta: `pnpm test:e2e` (`playwright test`; `playwright.config.ts` sobe `pnpm dev` em portas próprias com `AIOSON_APP_DIR` descartável).

### Decisões técnicas resolvidas da evidência

- **Migração 2, aditiva, sobre banco com dados.** A convenção do projeto é `PRAGMA user_version` com migrações só aditivas (`server/src/db/migrations.ts`), e AC-highlight-16 exige que um `data/noteon.db` já povoado sobreviva. A versão 2 acrescenta duas colunas a `noteons` com `DEFAULT` — obrigatório em `ALTER TABLE ADD COLUMN NOT NULL` no SQLite — e cria `highlight_tiers` já semeada. Nenhuma tabela é reescrita, e `schema.sql` continua sendo o schema da versão 1: quem nasce do zero roda 1 e depois 2, na mesma ordem.
- **A faixa de nível é `CHECK` na tabela nova e validação na entrada.** `ALTER TABLE` do SQLite não acrescenta `CHECK` a tabela existente, então `noteons.highlight` é guardada pela validação compartilhada antes da escrita (AC-highlight-03), do mesmo jeito que `depth` já é guardada em `shared/validation/outline.ts` além do `CHECK` que só existe porque `outline_nodes` nasceu com ele. `highlight_tiers`, que nasce agora, leva `CHECK` de nível e de cor.
- **A lista chega numa consulta só.** AC-highlight-18 proíbe o NoteOn aparecer sem destaque e se recolocar depois. `GET /api/noteons` passa a devolver `{ noteons, tiers }`: a tela nunca tem lista sem os níveis, e o esqueleto e a faixa de erro que `NoteOnListPage.tsx` já tem passam a cobrir também a configuração (AC-highlight-17). Nenhuma rota de leitura nova entra — AC-noteon-29 exige que o catálogo de API liste exatamente as rotas registradas, e inventar `GET /highlight-tiers` sem consumidor seria entrada inventada.
- **Marcar é rota própria, não o `PATCH` de renomear.** `PATCH /noteons/:id` valida `title` como obrigatório (`validateNoteOn`), então mandar só o destaque por ele obrigaria o cliente a reenviar nome e capa e a corrida entre as duas escritas passaria a poder desfazer um rename. `PATCH /noteons/:id/highlight` grava só o que a ação do autor mudou, no mesmo desenho de `PATCH /noteons/:id/nodes/:nodeId`, que já existe por esse motivo.
- **`updated_at` não é tocado ao marcar.** `touchNoteOn` existe para dizer "o autor mexeu no conteúdo". Destaque é organização do catálogo, não edição do curso: marcar um NoteOn antigo não pode fingir que ele foi editado hoje, senão a ordem dentro da faixa (AC-highlight-04) passa a mentir.
- **Cores como identificador, não como hexadecimal.** O que grava é o nome do token (`ouro`, `verde`, `fumaca`…), não `#e8ba52`. Assim `src/ui/tokens.css` continua sendo a única fonte da cor, o tema pode mudar sem migração, e a recusa do servidor a cor fora do conjunto (AC-highlight-11) vira comparação com uma lista fechada em `shared/`.
- **Nomes de identificador.** Entidades novas em inglês: `HighlightLevel`, `HighlightTier`/`highlight_tiers`, `highlight`/`highlight_label`, `HighlightColor`, `HighlightPicker`, `HighlightTiersForm`. Classe CSS nova nasce em inglês, e o vocabulário de tela (Destaque, Super destaque) fica em `src/core/vocabulary.ts` — `source-code-language-convention.md` outranks o PRD e separa as duas coisas.
- **Sem protótipo vinculado.** `aioson prototype:check . --feature=highlight --strict` devolve `not_applicable` e identidade `none`. A base executável é o comportamento atual do repositório; `.aioson/briefings/clave/**` é referência histórica excluída e não governa nenhuma decisão deste plano.

## Engineering Controls

| Concern | Evidence / trigger | Planned control | Verification | Recovery |
|---|---|---|---|---|
| compatibility / migração sobre dados | AC-highlight-16 e `server/src/db/migrations.ts`, que hoje tem uma única versão; o `data/noteon.db` do dono já tem NoteOn e linhas gravadas | Fase 1 acrescenta a versão 2 com `ALTER TABLE ADD COLUMN … DEFAULT` e `CREATE TABLE highlight_tiers` semeada, sem tocar em `schema.sql`; `EXPECTED_TABLES` ganha `highlight_tiers` | `pnpm exec tsx scripts/migrate-check.mjs` + `pnpm test` (`tests/api/persistence.test.ts`, migrando um banco criado na versão 1) | `backupBeforeMigrating` já grava `data/noteon.db.bak` antes de aplicar; restaurar o `.bak` volta à versão 1 sem perder NoteOn |
| validation (SEC-SBD-01) | AC-highlight-03, AC-highlight-07, AC-highlight-09, AC-highlight-11 e RULE-highlight-04/06; `shared/validation/noteon.ts` já rejeita antes de qualquer escrita | Fase 1 e 2 põem os limites em `shared/validation/highlight.ts`, chamados na rota antes da transação, com `field` nomeando o campo | `pnpm test` (`tests/api/highlight.test.ts`) | Nada foi escrito: a recusa é anterior à transação |
| regressão de ordenação | A ordem de `noteonRepository.ts:41` é comportamento verificado no Gate D de `noteon` (AC-noteon-01), e este plano a substitui | Fase 1 troca por `ORDER BY n.highlight DESC, n.updated_at DESC`; AC-highlight-05 fixa que catálogo sem destaque mantém a ordem anterior, e vira teste próprio | `pnpm test` (`tests/api/highlight.test.ts`: catálogo sem destaque devolve exatamente a ordem por `updated_at`) + `pnpm test:e2e` (`tests/e2e/noteons.spec.ts` segue verde sem mudança) | Reverter a cláusula `ORDER BY`; nenhum dado muda |
| ownership de dado do catálogo | RULE-highlight-03: rótulo próprio de um NoteOn nunca pode afetar outro, e o rótulo do nível vale para todos os que não sobrescrevem | Fase 2 resolve o rótulo exibido no cliente: o rótulo próprio do NoteOn quando existe, senão o do nível; o servidor nunca copia rótulo de nível para dentro do NoteOn | `pnpm test` (`tests/api/highlight.test.ts`: renomear o nível não altera nenhuma linha de `noteons`) + `pnpm test:e2e` (`tests/e2e/highlight.spec.ts`) | Nenhum dado é copiado, então não há o que desfazer |
| falha de escrita / retry | AC-highlight-14 e RULE-highlight-08, com o precedente de AC-noteon-33; `src/ui/ErrorBanner.tsx` já nomeia a ação com "tentar de novo" | Fase 1 e 2 mostram a faixa nomeando a ação na falha, sem desfazer o que está na tela nem limpar o texto digitado | `pnpm test:e2e` (`tests/e2e/highlight.spec.ts`, com a rota de escrita abortada) | Repetir reenvia o mesmo payload; o estado local nunca é descartado |
| salto de layout na chegada | AC-highlight-18; `NoteOnListPage.tsx` hoje pinta assim que `GET /api/noteons` volta | Fase 1 devolve `{ noteons, tiers }` na mesma resposta, então não existe instante com lista sem destaque | `pnpm test:e2e` (`tests/e2e/highlight.spec.ts`: a primeira pintura já traz faixa e cor) | Não altera estado persistente |
| acessibilidade | AC-highlight-07 e AC-highlight-13; o padrão do repositório já usa `aria-invalid` + `aria-describedby` (`NoteOnForm.tsx`) e não deixa cor ser o único sinal (`lineStyle.css`) | Fase 1 põe o rótulo em texto junto da cor em toda linha destacada e nomeia o nível no controle; fase 2 usa `aria-invalid` no campo de rótulo e nomeia cada cor em texto no seletor | `pnpm test:e2e` (`tests/e2e/highlight.spec.ts`, lendo rótulo e nome da cor no DOM real) | Não altera estado persistente |
| movimento | AC-highlight-15; `src/ui/motion.css` já anula animação em `prefers-reduced-motion` | Fase 1 usa transição CSS para a mudança de faixa, coberta pelo bloco existente de `motion.css`; nada de animação em JavaScript | `pnpm test:e2e` (`tests/e2e/highlight.spec.ts`, com contexto em `reducedMotion`) | Não altera estado persistente |

Concorrência não entra: o app é local, de um usuário e de uma janela, e cada
escrita aqui é um `UPDATE` de uma linha por uma ação discreta do autor —
diferente da estrutura do NoteOn, onde a digitação contínua justificou fila
própria em `useOutlineAutosave.ts`. Observabilidade e localização também não têm
gatilho: o app já loga o boot em `server/src/main.ts` e é pt-BR único.

## Implementation Delta

| CAP | Action | Existing evidence | Exact paths | Required change |
|---|---|---|---|---|
| CAP-highlight-mark | create | Nada no projeto valida destaque; `shared/validation/noteon.ts` valida nome e capa | shared/validation/highlight.ts | `HIGHLIGHT_LEVELS`, `HIGHLIGHT_COLORS`, `HIGHLIGHT_LABEL_MAX_LENGTH = 24`, `validateHighlight` (nível dentro do conjunto; rótulo próprio opcional até 24) e `validateHighlightTier` (rótulo obrigatório de 1 a 24; cor dentro do conjunto) |
| CAP-highlight-mark | modify | `shared/types.ts` define `NoteOn` e `NoteOnSummary` | shared/types.ts | `HighlightLevel`, `HighlightColor`, `HighlightTier`; `NoteOn` ganha `highlight` e `highlightLabel` |
| CAP-highlight-mark | modify | `server/src/db/migrations.ts` tem uma única migração e `EXPECTED_TABLES = ['noteons','outline_nodes']` | server/src/db/migrations.ts | Migração 2: duas colunas em `noteons` com `DEFAULT`, `CREATE TABLE highlight_tiers` com `CHECK` de nível e cor, e as duas linhas semeadas; `EXPECTED_TABLES` ganha `highlight_tiers` |
| CAP-highlight-mark | modify | `server/src/repositories/noteonRepository.ts:41` ordena por `updated_at` e as funções de linha não conhecem destaque | server/src/repositories/noteonRepository.ts | `ORDER BY n.highlight DESC, n.updated_at DESC`; `toNoteOn` lê as colunas novas; `updateHighlight(db, id, level, label)` sem tocar `updated_at` |
| CAP-highlight-mark | create | Nenhum repositório atende a tabela nova | server/src/repositories/highlightRepository.ts | `listTiers`, `findTier`, `updateTier`, com SQL parametrizado |
| CAP-highlight-mark | modify | `server/src/services/noteonService.ts` orquestra o catálogo | server/src/services/noteonService.ts | `listAll` passa a devolver `{ noteons, tiers }`; `setHighlight` valida antes de escrever e devolve o catálogo já reordenado |
| CAP-highlight-mark | modify | `server/src/routes/noteons.ts` é a rota fina do catálogo | server/src/routes/noteons.ts | `PATCH /noteons/:id/highlight` |
| CAP-highlight-mark | modify | `server/src/http/apiCatalog.ts` anuncia exatamente as rotas registradas | server/src/http/apiCatalog.ts | Entrada de `PATCH /api/noteons/:id/highlight` e descrição nova de `GET /api/noteons` |
| CAP-highlight-mark | modify | `src/features/noteons/NoteOnListPage.tsx` lista com Abrir, Renomear e Apagar | src/features/noteons/NoteOnListPage.tsx | Guarda os níveis do payload; monta o seletor de destaque na linha; passa faixa, cor e rótulo para a linha |
| CAP-highlight-mark | create | Nenhum controle equivalente; o seletor de estilo da linha (`LineStylePicker.tsx`) é o padrão mais próximo | src/features/noteons/HighlightPicker.tsx | Seletor dos três níveis, nomeando o NoteOn e o nível no `aria-label` |
| CAP-highlight-mark | create | Nenhuma marca visual de destaque existe | src/features/noteons/HighlightBadge.tsx | Rótulo em texto mais o filete de cor da faixa; ausente no nível normal |
| CAP-highlight-order | modify | `src/core/api.ts` e o tipo do payload do catálogo | src/core/api.ts | Tipo do payload do catálogo com `tiers` |
| CAP-highlight-order | modify | `src/features/noteons/noteons.css` desenha a lista | src/features/noteons/noteons.css | Filete de cor, faixa e a transição da mudança de posição, sobre os tokens de `src/ui/tokens.css` |
| CAP-highlight-order | modify | `src/ui/tokens.css` tem a paleta quente-escura fechada | src/ui/tokens.css | Tokens das cores de destaque, derivados da paleta, com `--perigo` fora |
| CAP-highlight-label | modify | `src/core/vocabulary.ts` concentra toda string de tela | src/core/vocabulary.ts | `COPY.highlight` com os nomes dos níveis, os rótulos padrão e o texto de cada cor |
| CAP-highlight-label | create | `NoteOnForm.tsx` é o modal de nome e capa; nenhum modal configura níveis | src/features/noteons/HighlightTiersForm.tsx | Modal do design system para renomear o rótulo e escolher a cor de cada nível, com erro inline e `aria-invalid` |
| CAP-highlight-label | create | `server/src/routes/noteons.ts` é a rota fina equivalente do catálogo, e nenhum router atende os níveis | server/src/routes/highlightTiers.ts | Rota fina `PATCH /highlight-tiers/:level` |
| CAP-highlight-label | modify | `server/src/app.ts` monta a lista única de routers | server/src/app.ts | `highlightTierRoutes` na lista de `API_ROUTERS` |
| CAP-highlight-label | create | Nenhum serviço atende os níveis | server/src/services/highlightService.ts | `listTiers` e `updateTier`, validando antes de escrever |
| CAP-highlight-color | create | Nenhum seletor de cor existe no projeto; `src/features/outline/LineStylePicker.tsx` é o controle de conjunto fechado mais próximo | src/features/noteons/HighlightColorPicker.tsx | Seletor do conjunto fechado de cores, montado dentro do modal dos níveis, com cada cor nomeada em texto para a escolha não depender só da cor |
| CAP-highlight-mark | create | Nenhuma suíte cobre destaque | tests/api/highlight.test.ts | Níveis inválidos, ordenação, teto de rótulo, cor fora do conjunto, ordem preservada sem destaque, `updated_at` intocado |
| CAP-highlight-mark | create | Nenhuma suíte e2e cobre destaque | tests/e2e/highlight.spec.ts | Marcar e ver subir, renomear rótulo do nível, rótulo próprio, trocar cor, falha de escrita, `prefers-reduced-motion` |
| CAP-highlight-mark | modify | `tests/api/persistence.test.ts` cobre migração e persistência | tests/api/persistence.test.ts | Migrar um banco criado na versão 1 e com NoteOns: nada se perde, todos nascem normais, os dois níveis nascem semeados |
| CAP-highlight-mark | modify | `tests/api/platform.test.ts` compara catálogo e rotas registradas | tests/api/platform.test.ts | Segue verde com as duas rotas novas |

## Capability Delivery Plan

| CAP | Phase | Files | Verification |
|---|---|---|---|
| CAP-highlight-mark | 1 | shared/validation/highlight.ts, shared/types.ts, server/src/db/migrations.ts, server/src/repositories/noteonRepository.ts, server/src/repositories/highlightRepository.ts, server/src/services/noteonService.ts, server/src/routes/noteons.ts, server/src/http/apiCatalog.ts, src/features/noteons/NoteOnListPage.tsx, src/features/noteons/HighlightPicker.tsx, src/features/noteons/HighlightBadge.tsx, tests/api/highlight.test.ts, tests/e2e/highlight.spec.ts, tests/api/persistence.test.ts, tests/api/platform.test.ts | `pnpm test` + `pnpm test:e2e` + `pnpm exec tsx scripts/migrate-check.mjs` + smoke no Play: marcar um NoteOn e vê-lo subir para a faixa |
| CAP-highlight-order | 1 | src/core/api.ts, src/features/noteons/noteons.css, src/ui/tokens.css | `pnpm test` + `pnpm test:e2e` + smoke no Play: a lista abre com super destaques em cima, sem salto |
| CAP-highlight-label | 2 | src/core/vocabulary.ts, src/features/noteons/HighlightTiersForm.tsx, server/src/routes/highlightTiers.ts, server/src/app.ts, server/src/services/highlightService.ts | `pnpm test` + `pnpm test:e2e` + smoke no Play: renomear o rótulo de um nível e escrever um rótulo próprio num NoteOn |
| CAP-highlight-color | 2 | src/features/noteons/HighlightColorPicker.tsx | `pnpm test` + `pnpm test:e2e` + smoke visual no Play: trocar a cor de um nível e ver a lista repintar |

## Phase 1 — Marcar um NoteOn e vê-lo subir para a faixa dele

- CAP/AC: CAP-highlight-mark, CAP-highlight-order · AC-highlight-01, AC-highlight-02, AC-highlight-03, AC-highlight-04, AC-highlight-05, AC-highlight-14, AC-highlight-15, AC-highlight-16, AC-highlight-18
- User-visible outcome: no catálogo, cada NoteOn tem um controle nomeado de nível. Escolher "super destaque" faz o NoteOn subir para o topo na hora, com o filete de cor e o rótulo padrão do nível ao lado do nome. Escolher "normal" devolve a linha ao estado anterior. A lista abre já na ordem certa, sem nenhum NoteOn pular de posição depois.
- Implementation:
  1. `shared/types.ts`: `HighlightLevel` (0, 1, 2), `HighlightColor`, `HighlightTier`; `NoteOn` ganha `highlight` e `highlightLabel`.
  2. `shared/validation/highlight.ts`: `HIGHLIGHT_LEVELS`, `HIGHLIGHT_COLORS`, `HIGHLIGHT_LABEL_MAX_LENGTH = 24`, `validateHighlight` e `validateHighlightTier`, no desenho de `ValidationResult` que `shared/validation/result.ts` já dá.
  3. `server/src/db/migrations.ts`: migração 2 aditiva — `ALTER TABLE noteons ADD COLUMN highlight INTEGER NOT NULL DEFAULT 0`, `ALTER TABLE noteons ADD COLUMN highlight_label TEXT NOT NULL DEFAULT ''`, `CREATE TABLE highlight_tiers (level INTEGER PRIMARY KEY, label TEXT NOT NULL, color TEXT NOT NULL, CHECK (level IN (1, 2)))` e as duas linhas semeadas com "Super destaque" e "Destaque"; `EXPECTED_TABLES` ganha `highlight_tiers`.
  4. `server/src/repositories/noteonRepository.ts`: `ORDER BY n.highlight DESC, n.updated_at DESC`; `toNoteOn` lê as colunas novas; `updateHighlight` grava nível e rótulo próprio **sem** tocar `updated_at`. `server/src/repositories/highlightRepository.ts`: `listTiers`, `findTier`, `updateTier`.
  5. `server/src/services/noteonService.ts`: `listAll` devolve `{ noteons, tiers }`; `setHighlight` valida, escreve e devolve o catálogo reordenado. `server/src/routes/noteons.ts` ganha `PATCH /noteons/:id/highlight`, e `server/src/http/apiCatalog.ts` anuncia a rota na mesma mudança que a registra.
  6. Catálogo: `src/core/api.ts` (tipo do payload), `src/features/noteons/HighlightPicker.tsx` (três níveis, `aria-label` nomeando o NoteOn), `src/features/noteons/HighlightBadge.tsx` (rótulo em texto mais o filete de cor; nada no nível normal), `src/features/noteons/NoteOnListPage.tsx` (guarda os níveis do payload, monta os dois na linha, mostra a faixa de erro nomeando a ação na falha sem desfazer a tela).
  7. `src/ui/tokens.css` e `src/features/noteons/noteons.css`: tokens das cores de destaque derivados da paleta, com `--perigo` fora; filete, faixa e a transição CSS da mudança de posição, coberta pelo bloco `prefers-reduced-motion` que `src/ui/motion.css` já tem.
- Create/modify/reuse/retire: create `shared/validation/highlight.ts`, `server/src/repositories/highlightRepository.ts`, `src/features/noteons/HighlightPicker.tsx`, `src/features/noteons/HighlightBadge.tsx`, `tests/api/highlight.test.ts`, `tests/e2e/highlight.spec.ts` · modify `shared/types.ts`, `server/src/db/migrations.ts`, `server/src/repositories/noteonRepository.ts`, `server/src/services/noteonService.ts`, `server/src/routes/noteons.ts`, `server/src/http/apiCatalog.ts`, `src/core/api.ts`, `src/features/noteons/NoteOnListPage.tsx`, `src/features/noteons/noteons.css`, `src/ui/tokens.css`, `tests/api/persistence.test.ts`, `tests/api/platform.test.ts` · reuse `src/ui/ErrorBanner.tsx`, `src/ui/LoadingSkeleton.tsx`, `src/ui/motion.css`, `server/src/db/database.ts`, `shared/validation/result.ts`, `tests/helpers/testServer.ts` · nenhum retire.
- Verification: `pnpm build` · `pnpm exec tsx scripts/migrate-check.mjs` · `node scripts/smoke-boot.mjs` · `pnpm test` (`tests/api/highlight.test.ts`, `tests/api/persistence.test.ts`, `tests/api/platform.test.ts`) · `pnpm test:e2e` (`tests/e2e/highlight.spec.ts`, e `tests/e2e/noteons.spec.ts` seguindo verde) · caminho real: `pnpm dev`, marcar um NoteOn no catálogo e vê-lo subir.
- Done when: marcar e desmarcar move o NoteOn de faixa na hora e sobrevive a recarregar; o servidor recusa nível fora do conjunto nomeando o campo; catálogo sem nenhum destaque tem exatamente a ordem de antes; um banco na versão 1 com NoteOns migra sem perder nada e nasce com os dois níveis semeados; a lista abre já pintada; e todos os comandos acima saem com código 0.

## Phase 2 — O autor decide como cada nível se chama e de que cor ele é

- CAP/AC: CAP-highlight-label, CAP-highlight-color · AC-highlight-06, AC-highlight-07, AC-highlight-08, AC-highlight-09, AC-highlight-10, AC-highlight-11, AC-highlight-12, AC-highlight-13, AC-highlight-17
- User-visible outcome: do catálogo, o autor abre a configuração dos níveis, renomeia "Super destaque" para o que quiser e escolhe a cor de cada um; a lista repinta na hora e todos os NoteOns daquele nível passam a mostrar o nome novo. Num NoteOn específico, ele escreve um rótulo próprio que vence o padrão só ali, e apagar esse rótulo é ação nomeada, distinta de tirar o destaque.
- Implementation:
  1. `server/src/services/highlightService.ts` e `server/src/routes/highlightTiers.ts`: `PATCH /highlight-tiers/:level`, validando rótulo e cor antes de escrever; `server/src/app.ts` monta o router na lista única, e `server/src/http/apiCatalog.ts` anuncia a rota na mesma mudança.
  2. `src/features/noteons/HighlightTiersForm.tsx`, sobre `src/ui/Modal.tsx`: um bloco por nível com o campo de rótulo (erro inline e `aria-invalid`, no desenho de `NoteOnForm.tsx`) e o seletor de cor de `src/features/noteons/HighlightColorPicker.tsx`, com cada cor nomeada em texto para a escolha não depender só da cor.
  3. `src/features/noteons/NoteOnListPage.tsx`: o rótulo exibido é `noteon.highlightLabel || tier.label`, resolvido no cliente — o servidor nunca copia rótulo de nível para dentro do NoteOn (RULE-highlight-03). O campo de rótulo próprio fica junto do seletor de nível, e apagá-lo é botão próprio, com rótulo distinto do de desmarcar, seguindo `LineDescription.tsx`.
  4. `src/core/vocabulary.ts`: `COPY.highlight` com os nomes dos níveis, os rótulos padrão e o texto de cada cor.
- Create/modify/reuse/retire: create `server/src/services/highlightService.ts`, `server/src/routes/highlightTiers.ts`, `src/features/noteons/HighlightTiersForm.tsx`, `src/features/noteons/HighlightColorPicker.tsx` · modify `server/src/app.ts`, `server/src/http/apiCatalog.ts`, `src/features/noteons/NoteOnListPage.tsx`, `src/core/vocabulary.ts`, `src/features/noteons/noteons.css`, `tests/api/highlight.test.ts`, `tests/e2e/highlight.spec.ts`, `tests/api/platform.test.ts` · reuse `src/ui/Modal.tsx`, `src/features/noteons/HighlightBadge.tsx`, `shared/validation/highlight.ts`, `server/src/repositories/highlightRepository.ts` · nenhum retire.
- Verification: `pnpm test` (`tests/api/highlight.test.ts`: teto de 24 nos dois campos, rótulo de nível vazio recusado, rótulo próprio vazio aceito como "usa o padrão", cor fora do conjunto recusada, renomear nível não altera nenhuma linha de `noteons`) · `pnpm test:e2e` (`tests/e2e/highlight.spec.ts`: renomear e ver todos mudarem, rótulo próprio vencendo só na linha dele, trocar cor e a lista repintar, apagar o rótulo próprio, e o esqueleto e a faixa de erro do catálogo cobrindo a configuração) · caminho real: `pnpm dev`, renomear um nível, trocar a cor e escrever um rótulo próprio.
- Done when: renomear o rótulo de um nível troca em todos os NoteOns daquele nível sem recarregar; rótulo próprio vence o padrão só no NoteOn dele; rótulo de nível vazio ou acima de 24 é recusado antes de gravar com erro no campo; o servidor recusa cor fora do conjunto; trocar a cor repinta a lista na hora; as duas cores se distinguem entre si e do normal com o rótulo em texto sempre junto; e todos os comandos acima saem com código 0.

## Nota de cobertura

AC-highlight-17 é verificada na fase 2 sobre o esqueleto e a faixa de erro que o
catálogo já tem: como `GET /api/noteons` devolve os níveis na mesma resposta, a
configuração nunca tem um estado de carregamento próprio, e é justamente por isso
que ela não pode aparecer com campo em branco. AC-highlight-13 e AC-highlight-15
dependem de superfície que só existe depois da fase 1, e por isso são conferidas
na verificação da fase que as entrega. Nenhuma outra AC atravessa fases.
