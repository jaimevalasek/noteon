---
slug: workspaces
status: done
owner: dev
created_at: 2026-08-28
updated_at: 2026-08-29
classification: MICRO
risk: medium
source: direct-user-request
---

# Simple Plan - Workspaces no catálogo do NoteOn

## Scope

Agrupar os NoteOns em **workspaces** — cada um com título e descrição própria —
com seletor no catálogo, criação, edição, mudança do NoteOn de workspace e
exclusão apenas de workspace vazio.

O usuário havia pedido "categorias" e trocou por workspaces. A diferença que
manda no desenho: uma categoria é só um rótulo e caberia num campo texto do
NoteOn; um workspace tem **descrição do que ele é**, e isso exige entidade
própria — tabela, contrato e tela.

## Lane e orçamento

Aprovado pelo usuário em 2026-08-28: estouro do teto do Simple Plan, com o
escopo cheio numa lane só.

| | estimado | teto Simple Plan |
|---|---|---|
| arquivos de comportamento | 12 | 5 |
| caminhos totais | 20 | 8 |

Razão causal do estouro: a descrição do workspace obriga uma entidade nova, e
com ela um contrato REST novo (`/api/workspaces`) e uma migração aditiva.
Sem a descrição, seria um campo em `noteons` e caberia no teto.

Decisão de produto tomada com o usuário: **apagar workspace só quando ele está
vazio**. Nenhum NoteOn morre por tabela e a lane não toca exclusão destrutiva.

## Context selected

- `aioson context:brief . --agent=dev --mode=planning` (confiança `high`)
- Regras carregadas: `source-code-language-convention` (identificadores em
  inglês, texto de tela em pt-BR), `output-brevity`,
  `status-change-confirmation`, `crud-surface-integrity`, `simple-plan-lane`
- Governança: `.aioson/design-docs/file-size.md` — `NoteOnListPage.tsx` já tem
  333 linhas; a barra, o seletor e o formulário saem em componentes próprios
  para a página não passar do limiar de 500
- Padrões existentes lidos antes de escrever:
  - migração aditiva por `PRAGMA user_version` com `addColumn` — `server/src/db/migrations.ts`
  - validação de domínio antes da escrita — `shared/validation/noteon.ts`, `highlight.ts`
  - repositório → serviço → rota — `noteonRepository.ts` / `noteonService.ts` / `routes/noteons.ts`
  - catálogo inteiro numa resposta só — `noteonService.listAll` (AC-highlight-18)
  - seletor de um clique na própria linha — `HighlightPicker.tsx`
  - formulário em modal do design system com erro inline — `NoteOnForm.tsx`
  - catálogo de rotas conferido contra o Express — `apiCatalog.ts` + `tests/api/platform.test.ts`

## Implementation intelligence

**Framework leverage antes de código próprio**

- `addColumn` já existe em `migrations.ts` e resolve o `ADD COLUMN` sem
  `IF NOT EXISTS` do SQLite; a migração 5 o reusa em vez de repetir a checagem.
- `requiredText` de `shared/validation/result.ts` cobre título obrigatório com
  teto; a descrição só precisa do teto.
- `Modal` do design system já traz foco preso, `Esc` e botão destrutivo — o
  formulário de workspace e a confirmação de exclusão saem dele.
- `conflict()` já existe em `server/src/http/errors.ts`: é o erro certo para
  recusar apagar workspace com NoteOn dentro, sem inventar código de erro novo.
- O roteador por hash já lê query (`parseHash` devolve `params`): o workspace
  ativo mora em `#/noteons?workspace={id}` e sobrevive a recarregar, sem estado
  novo de sessão.

**Estrutura e fronteira de dados**

- Tabela `workspaces` nova; `noteons` ganha `workspace_id` por `ALTER TABLE`.
  Sem `REFERENCES` na coluna acrescentada — o `ALTER TABLE` do SQLite não
  acrescenta chave estrangeira a tabela existente, pelo mesmo motivo já
  documentado nas migrações 2 e 4 para `CHECK`. A integridade fica no serviço:
  criar e mover conferem o workspace, e apagar só aceita workspace vazio.
- A contagem por workspace sai de uma consulta agregada só, no
  `workspaceRepository`, não uma consulta por workspace.
- `listAll` continua devolvendo o catálogo inteiro numa resposta: agora com
  `workspaces`, o `workspaceId` resolvido, os NoteOns **daquele** workspace e os
  níveis de destaque.
- Rename obrigatório: o store `useWorkspace` (`src/core/store.ts`) guarda o
  NoteOn aberto e passaria a colidir com a entidade nova. Vira `useOpenNoteOn`
  em 4 arquivos. É mecânico e não muda comportamento.

**Reuso sobre código próprio**

- `WorkspacePicker` é o mesmo `<select>` de um clique do `HighlightPicker`.
- `WorkspaceForm` é o `NoteOnForm` sem capa e com descrição.
- Nenhuma dependência nova.

## Done criteria

- O catálogo abre num workspace, mostra a descrição dele e lista só os NoteOns
  dele; recarregar reabre no mesmo workspace.
- Criar um workspace com título e descrição o coloca na barra e o abre.
- Editar troca título e descrição na barra e no cabeçalho, sem recarregar.
- Criar um NoteOn dentro de um workspace o deixa naquele workspace.
- O seletor na linha move o NoteOn para outro workspace, que passa a listá-lo.
- Apagar um workspace vazio o remove; com NoteOn dentro, o botão fica
  desabilitado dizendo quantos precisam sair, e o servidor recusa com `409`.
- O último workspace nunca é apagado: o catálogo sempre tem uma casa.
- O banco do criador migra sem perder NoteOn nem linha, e todo NoteOn de hoje
  nasce no workspace padrão.
- `GET /api/aioson-play` descreve as rotas novas, e nenhuma rota anunciada
  deixa de existir.

## Useful options considered

**Include now**

- Workspace ativo na query do hash (`?workspace=`) — recarregar mantém o lugar,
  custo perto de zero, nenhum estado de sessão novo.
- Workspace padrão criado pela migração levando os NoteOns de hoje — sem ele o
  catálogo do criador abriria vazio.
- Recusa de exclusão no servidor além do botão desabilitado — a tela é
  conveniência, a regra mora no serviço.
- Contagem de NoteOns por workspace na barra — é o número que decide se dá para
  apagar, então tem de estar visível onde a decisão acontece.

**Defer**

- Reordenar workspaces à mão. A ordem por criação resolve enquanto forem poucos.
- Mover vários NoteOns de uma vez.
- Cor ou ícone por workspace: o destaque já pinta o catálogo e somar uma segunda
  cor competiria com ele.
- Apagar workspace levando os NoteOns junto — recusado por decisão explícita.

**Escalate**

- Workspace como unidade de compartilhamento ou permissão: é produto e
  segurança, vai para `@product` e `@pentester`, nunca para esta lane.

## Out of scope

- Nenhuma mudança no modo Estrutura, no modo Check ou no destaque.
- Nenhuma rota nova de leitura sem consumidor (`GET /api/workspaces` não entra:
  o catálogo já devolve os workspaces).
- Nenhuma exclusão em cascata de NoteOn por causa de workspace.

## Expected files

**behavior (12)**

- `server/src/db/migrations.ts` — migração 5 `workspaces`
- `shared/types.ts` — `Workspace`, `WorkspaceSummary`, `NoteOn.workspaceId`, catálogo
- `shared/validation/workspace.ts` — novo
- `server/src/repositories/workspaceRepository.ts` — novo
- `server/src/services/workspaceService.ts` — novo
- `server/src/routes/workspaces.ts` — novo
- `server/src/repositories/noteonRepository.ts` — filtro e escrita por workspace
- `server/src/services/noteonService.ts` — catálogo por workspace, criar dentro, mover
- `src/features/workspaces/WorkspaceBar.tsx` — novo
- `src/features/workspaces/WorkspaceForm.tsx` — novo
- `src/features/workspaces/WorkspacePicker.tsx` — novo
- `src/features/noteons/NoteOnListPage.tsx` — barra, seletor, diálogos

**support (8)**

- `src/core/vocabulary.ts` — `COPY.workspaces`
- `src/core/router.ts` — workspace na query
- `src/core/store.ts`, `src/App.tsx`, `src/features/outline/OutlinePage.tsx`,
  `src/features/outline/useOutlineAutosave.ts` — rename `useWorkspace` → `useOpenNoteOn`
- `server/src/app.ts` — registra o router
- `server/src/http/apiCatalog.ts` — rotas novas
- `server/src/routes/noteons.ts` — rota de mover
- `src/features/workspaces/workspaces.css`
- `tests/api/workspaces.test.ts`, `tests/e2e/workspaces.spec.ts`

## Verification

- `pnpm test`
- `pnpm test:e2e`
- `pnpm exec tsx scripts/migrate-check.mjs`
- `pnpm build`
- Smoke no app real (`.aioson/preview.json`): criar workspace, criar NoteOn
  dentro, mover para outro, tentar apagar o cheio, apagar o vazio

## Session state

Concluído em 2026-08-29. Nada pendente nesta lane.

## Verification run

- `pnpm test`: 229/229 (13 arquivos), incluindo `tests/api/workspaces.test.ts` novo
- `pnpm test:e2e`: 111/111, incluindo os 13 de `tests/e2e/workspaces.spec.ts`
- `pnpm exec tsx scripts/migrate-check.mjs`: schema v5 com `workspaces` entre as tabelas
- `node scripts/smoke-boot.mjs`: 18 rotas no catálogo
- `pnpm build`: verde
- `aioson rules:check . --changed`: 0 violações sobre 103 arquivos
- Smoke no app real (`http://localhost:3528`, banco `data/noteon.db`):
  - migração aditiva sobre o banco do criador — `.bak` em `user_version=4`, live em
    `v5`, mesmos 2 NoteOns e 14 linhas, **0 desvios**, nenhum NoteOn órfão
  - criar workspace pelo formulário → `?workspace=` na rota, descrição na tela e
    as duas linhas no disco
  - NoteOn criado dentro dele nasce nele (conferido no SQLite)
  - seletor da linha move para "Meus cursos" **sem modal**, e o card some da lista
  - apagar habilita só depois de esvaziar; modal do design system; workspace some
  - os 2 cursos reais do autor seguem intactos

## Notes

- 2026-08-28: lane e regra de exclusão decididas com o usuário antes do primeiro
  edit; estouro de orçamento aprovado explicitamente.
- 2026-08-29: `useWorkspace` renomeado para `useOpenNoteOn` (4 arquivos). O store
  guarda o NoteOn aberto e passaria a ser lido como "o workspace ativo".
- 2026-08-29: índice da migração 5 ficou só sobre `workspace_id`. Compô-lo com
  `highlight` acorrentava a migração a uma coluna da versão 2, e um banco
  histórico reconstruído sem ela quebrava (`tests/api/persistence.test.ts`).
- 2026-08-29: `insertNoteOn` e `listNoteOns` passaram a exigir workspace, então os
  testes que semeiam bancos históricos escrevem SQL cru daquela versão do schema
  em vez de usar o repositório de hoje — mesmo desenho do `insertLine` que já
  existia ali.
- 2026-08-29: `COPY.noteons.subheading` saiu. A descrição do workspace ocupa esse
  lugar, e duas linhas de apoio empilhadas eram ruído.
- 2026-08-29 (feedback do usuário, com print): as ações do workspace estavam na
  mesma fileira de "Criar NoteOn" — quatro botões de peso igual, dois deles sobre
  outro objeto. Moveram-se para o fim da linha da descrição, no registro discreto
  do "rótulo próprio", e viraram `editar` / `apagar`. A fileira do catálogo voltou
  a ter dois botões.
