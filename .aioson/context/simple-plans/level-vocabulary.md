---
slug: level-vocabulary
status: done
owner: dev
created_at: 2026-08-31
updated_at: 2026-08-31
classification: MICRO
risk: medium
source: direct-user-request
---

# Simple Plan — Vocabulário de níveis e descrição em card

Duas coisas pedidas na mesma conversa, entregues na mesma lane porque tocam os
mesmos arquivos da estrutura.

## Scope

**A — Vocabulário de níveis.** O rótulo dourado da linha de nível 0 hoje diz
sempre `MÓDULO`, vindo de uma constante fixa. Ele passa a ser um botão discreto
que abre um popover com os vocabulários gravados, cada um nomeando os três
níveis de uma vez. A última linha do popover abre a área de gerenciamento, onde
o autor cria, renomeia e apaga vocabulários.

**B — Descrição em card.** Revelar uma descrição gravada hoje mostra um
`textarea`. Passa a mostrar o texto num card de leitura; duplo clique abre o
campo, clique fora (ou `Esc`) fecha.

### Por que A não é só trocar uma string

`LEVEL_NAMES` alimenta o rótulo, os `placeholder`, os `aria-label`, os títulos
dos modais de remoção e o nome da mídia. Trocar só o nível 0 deixaria
`Capítulo → Item → Subitem`, que não se lê. O vocabulário nomeia os três níveis
de uma vez ou não nomeia nada.

## Decisões de produto (tomadas com o usuário em 2026-08-31)

1. **Escopo: por NoteOn.** `noteons.level_scheme_id`. Um curso e um livro
   convivem no mesmo workspace. NoteOn novo herda o vocabulário do último NoteOn
   mexido naquele workspace, para o autor não reescolher a cada criação.
2. **Área de gerenciamento: dentro do popover.** Última linha, `Gerenciar
   nomes…`. Fica onde o autor percebe que falta um nome, sem sair da estrutura.
3. **Lane única, com estouro aprovado.** Mesmo desenho de `workspaces.md`.

Decisões derivadas do repositório, não do usuário (padrão já existente no
código, sem escolha nova a fazer):

- **Renomear vale por referência.** O NoteOn guarda o id, nunca o texto. Igual a
  `RULE-highlight-03`: copiar o rótulo para dentro do NoteOn faria a renomeação
  seguinte deixar de alcançar quem já usava.
- **Apagar só vocabulário sem uso**, e nunca o último. As duas recusas são `409`
  no serviço, igual a `workspaceService.remove`. Nenhum NoteOn morre por tabela.
- **O modo Check não edita o vocabulário.** Lá o rótulo continua texto: quem
  acompanha não está escrevendo (`RULE-check-05`).

## Lane e orçamento

Aprovado pelo usuário em 2026-08-31: estouro do teto do Simple Plan, escopo
cheio numa lane só.

| | estimado | teto Simple Plan |
|---|---|---|
| arquivos de comportamento | 14 | 5 |
| caminhos totais | 22 | 8 |

Razão causal do estouro: o vocabulário gerenciável obriga entidade nova — tabela,
contrato REST (`/api/level-schemes`) e migração aditiva. Sem a área de
gerenciamento, os cinco conjuntos seriam constante em `shared/types.ts` e a
mudança caberia no teto. A parte B sozinha caberia (4 arquivos); ela entra aqui
porque toca `LineDescription` e `note.spec.ts`, os mesmos arquivos que a parte A
atravessa.

## Context selected

- `aioson context:brief . --agent=dev --mode=planning` (confiança `high`)
- Regras carregadas: `source-code-language-convention` (identificadores em
  inglês, texto de tela em pt-BR), `output-brevity`, `simple-plan-lane`,
  `crud-surface-integrity`, `status-change-confirmation`
- Gate de rota: `feature:current` devolve `workspaces`, que é trabalho encerrado
  e sem relação com este pedido. Estado do workflow preservado; nenhum
  `workflow:next` chamado (agent-routing, gate de relevância, item 4).
- Padrões existentes lidos antes de escrever:
  - migração aditiva por `PRAGMA user_version` com `addColumn` — `server/src/db/migrations.ts`
  - `CHECK`/`REFERENCES` não se acrescentam a tabela existente no SQLite: a
    integridade mora no serviço (migrações 2, 4 e 5)
  - validação de domínio antes da escrita, com erro indexado (`tiers.{i}.label`)
    — `shared/validation/highlight.ts`
  - repositório → serviço → rota — `workspaceRepository`/`Service`/`routes`
  - contagem de uso numa consulta agregada só — `listWorkspaces`
  - envelope inteiro numa resposta — `noteonService.listAll` devolve `tiers`
    junto do catálogo (AC-highlight-18)
  - identidade preservada na adoção da resposta — `adoptNodes` em `src/core/store.ts`
    (AC-noteon-37)
  - modal do design system com erro inline por campo — `HighlightTiersForm.tsx`
  - catálogo de rotas conferido contra o Express — `apiCatalog.ts` + `tests/api/platform.test.ts`

## Implementation intelligence

**Framework leverage antes de código próprio**

- `addColumn` já resolve o `ADD COLUMN` sem `IF NOT EXISTS` do SQLite; a
  migração 6 o reusa.
- `requiredText` de `shared/validation/result.ts` cobre nome obrigatório com
  teto — os três níveis passam por ele, com o campo indexado `names.{i}`.
- `conflict()` de `server/src/http/errors.ts` já é o erro certo para recusar
  apagar vocabulário em uso; nenhum código de erro novo é inventado.
- `Modal` do design system traz foco preso, `Esc` e botão destrutivo prontos.
- O popover não vira dependência nova: `<div>` posicionado + um listener de
  `mousedown` no documento enquanto aberto. `@dnd-kit` já é a única dependência
  de UI do projeto e não tem menu.

**Estrutura e fronteira de dados**

- Tabela `level_schemes` nova. `noteons` ganha `level_scheme_id` por
  `ALTER TABLE`, sem `REFERENCES` — o SQLite não acrescenta chave estrangeira a
  tabela existente, pelo motivo já documentado nas migrações 2, 4 e 5. A
  integridade fica no serviço: escolher confere o vocabulário, apagar só aceita
  vocabulário sem uso.
- A contagem de uso sai de uma subconsulta na mesma listagem, não uma consulta
  por vocabulário (desenho de `listWorkspaces`).
- `getNoteOnWithOutline` passa a devolver `{ noteon, nodes, schemes }`. É o
  mesmo motivo pelo qual o catálogo já devolve `tiers`: sem os nomes na mesma
  resposta, a estrutura pintaria com `MÓDULO` e se corrigiria depois.
- `adoptSchemes` no store, espelhando `adoptNodes`: sem preservar a identidade da
  lista, cada gravação de linha trocaria o array e derrubaria a memoização das
  300 linhas (AC-noteon-37).
- Os nomes resolvidos (`levelNames`) descem por `useMemo` na página, um array só
  para as linhas todas.

**Nomes (regra de idioma)**

Identificadores em inglês: `LevelScheme`, `level_schemes`, `levelSchemeId`,
`levelSchemeRepository`. Texto de tela em pt-BR, e a palavra do produto é
**vocabulário** — `esquema` não se lê em português de interface.

**Cinco vocabulários semeados**

`Módulo · Item · Subitem` (curso, o de hoje) · `Capítulo · Seção · Tópico`
(livro) · `Fase · Tarefa · Subtarefa` (projeto) · `Tema · Pergunta · Nota`
(estudo) · `Parte · Assunto · Detalhe` (anotações). Todos editáveis e apagáveis:
"pré-programado" quer dizer que já nasce pronto, não que é intocável.

Nenhum deles usa termo de `FORBIDDEN_TERMS` (AC-noteon-27) — `Pauta`, que seria
o nome natural para reunião, é vocabulário do app Clave e fica de fora.

**Largura do rótulo**

`.linha-controles-nivel` tem `width: 62px`, que cabe `MÓDULO` e estoura
`CAPÍTULO`. O número correto saiu de medição no app real, não de estimativa: em
`--font-dados` a 10px com `letter-spacing: 0.14em` cada caractere ocupa 7,4px, e
a etiqueta ainda gasta 16px com o respiro e a seta. Coluna de `96px`, teto de
**10 caracteres** (74 + 16 = 90px). O número de leitura continua alinhado à
direita e ganha respiro.

## Useful options considered

**Include now**

- Popover próprio em vez de `<select>` nativo: pedido explícito ("que não fique
  feio como um select"), e o `<select>` do sistema não aceita o desenho da
  etiqueta.
- Herança do vocabulário no NoteOn novo: sem ela, criar dez livros pediria dez
  escolhas iguais.
- `adoptSchemes`: sem ela a memoização da linha cai, e isso é regressão medida
  em AC-noteon-37, não preferência.

**Defer**

- Vocabulário no modo Check clicável — Check é leitura.
- Textos do catálogo (`COPY.noteons.emptyBody`) que explicam o produto em
  "módulos/itens/subitens": eles descrevem o padrão, e reescrever a voz do app
  inteiro é outro trabalho. Só `COPY.noteons.created` fica neutro, porque ele
  aparece um segundo antes de a estrutura abrir com outro vocabulário.
- Ordenar os vocabulários à mão no popover: a ordem de criação basta com cinco.

**Escalate**

- Nada. Nenhuma decisão de arquitetura, integração externa, permissão ou dado
  sensível aparece nesta lane.

## Expected paths

Comportamento (14):

1. `shared/types.ts` — `LevelScheme`, `LevelSchemeSummary`, `NoteOn.levelSchemeId`
2. `shared/validation/levelScheme.ts` — novo
3. `server/src/db/migrations.ts` — migração 6
4. `server/src/repositories/levelSchemeRepository.ts` — novo
5. `server/src/services/levelSchemeService.ts` — novo
6. `server/src/routes/levelSchemes.ts` — novo
7. `server/src/repositories/noteonRepository.ts` — coluna, herança, update
8. `server/src/services/noteonService.ts` — envelope com `schemes`, `setLevelScheme`
9. `server/src/routes/noteons.ts` — `PATCH /noteons/:id/level-scheme`
10. `src/core/store.ts` — `schemes` + `adoptSchemes`
11. `src/core/vocabulary.ts` — `LEVEL_NAMES` vira padrão; copy do vocabulário
12. `src/features/outline/LevelNamePicker.tsx` — novo
13. `src/features/outline/LevelSchemesForm.tsx` — novo
14. `src/features/outline/LineDescription.tsx` — card + duplo clique (parte B)

Suporte (8):

15. `src/features/outline/OutlineLine.tsx` — usa o picker e os nomes resolvidos
16. `src/features/outline/OutlinePage.tsx` — resolve nomes, monta o modal
17. `src/features/outline/CheckLine.tsx` — nomes resolvidos (rótulo segue texto)
18. `src/features/outline/levelScheme.css` — novo
19. `src/features/outline/outline.css` / `lineDescription.css` — largura e card
20. `server/src/app.ts` + `server/src/http/apiCatalog.ts` — registro e catálogo
21. `tests/api/levelSchemes.test.ts` — novo
22. `tests/e2e/levelVocabulary.spec.ts` — novo; `note.spec.ts` atualizado

## Done criteria

**A —** No app real: clicar em `MÓDULO` abre o popover; escolher `Capítulo ·
Seção · Tópico` repinta o rótulo, os placeholders e os `aria-label` daquele
NoteOn e sobrevive a recarregar; outro NoteOn continua em `MÓDULO`; `Gerenciar
nomes…` cria, renomeia e apaga vocabulário; apagar um em uso é recusado com o
motivo escrito; renomear alcança todo NoteOn que o usa.

**B —** Revelar uma descrição gravada mostra o texto em card, sem campo; duplo
clique abre o `textarea` com o cursor dentro; clicar fora volta ao card sem
perder o que foi digitado; `apagar descrição` continua passando pelo modal.

## Verification

```
pnpm test                                  # vitest: api + unit
pnpm exec playwright test tests/e2e/levelVocabulary.spec.ts tests/e2e/note.spec.ts tests/e2e/outline.spec.ts
pnpm build                                 # tsc dos três projetos + vite build
```

Mais o caminho de produção: `pnpm dev`, abrir um NoteOn, executar os dois
critérios acima na tela.

## Agent trail

- 2026-08-31 — plano escrito antes da primeira edição; orçamento aprovado pelo
  usuário; três decisões de produto fechadas.
- 2026-08-31 — implementado nas duas partes. Backend: migração 6 (`level_schemes`
  + `noteons.level_scheme_id`), `levelSchemeRepository/Service/Routes`,
  `validateLevelScheme`, envelope `{ noteon, nodes, schemes }`, herança do
  vocabulário no NoteOn novo. Frontend: `LevelNamePicker` (popover na etiqueta),
  `LevelSchemesForm` (área de gerenciamento), `adoptSchemes` no store,
  `setLevelScheme` no autosave, `LineDescription` em card com duplo clique.
  Verificação: `pnpm test` 249/249 (20 novos em `tests/api/levelSchemes.test.ts`),
  `pnpm exec playwright test` 122/122 (9 novos em `levelVocabulary.spec.ts`,
  `note.spec.ts` atualizado com 2 casos novos), `pnpm build` limpo.
  Smoke de produção no preview do Play (porta 3528) sobre o banco real: migração
  para `user_version = 6` com os 4 NoteOns existentes apontando para
  `Módulo · Item · Subitem`, ida e volta do vocabulário no "Curso Aioson Play"
  com `updatedAt` intocado e as 11 linhas preservadas.

## Desvios do plano, e por quê

1. **Teto do nome: 12 → 10 caracteres.** O plano estimou 12 por cálculo; a
   medição no app mostrou que 12 caracteres pedem 105px de etiqueta e a coluna
   tem 96px. Com 12, `MÓDULO` quebrava em `MÓDUL / O` no breakpoint estreito. A
   etiqueta ganhou `white-space: nowrap`, e a coluna estreita foi de 46px para
   76px com a seta escondida — sem ponteiro não há hover que a revele.
2. **`keepOpen` na confirmação de apagar vocabulário.** O modal fechava antes de
   a exclusão voltar, o formulário remontava com a lista ainda antiga e o
   vocabulário apagado continuava na tela. Quem devolve o autor à área de
   gerenciamento passou a ser `removeScheme`, depois da resposta. Encontrado por
   e2e, não por leitura.
3. **Botão de gravar da linha: rótulo curto + nome acessível.** Com
   "Gravar vocabulários" dentro da linha, os três campos encolhiam para ~50px e
   o autor digitava sem ler. O visível virou `gravar`, o nome acessível nomeia o
   vocabulário, e os campos passaram a quebrar para a linha inteira
   (`flex: 1 1 300px`) em vez de espremer.
4. **Nada foi cortado.** Todos os 22 caminhos do plano foram entregues.

## Nota de flakiness (ambiente, não produto)

Duas das quatro rodadas da suíte e2e completa falharam um caso diferente cada
uma, com `net::ERR_NO_BUFFER_SPACE` — exaustão de socket do Windows numa suíte de
122 casos. A terceira rodada passou 122/122. Não há correção de produto aqui; se
voltar a incomodar, o caminho é reduzir requisições por caso, não mexer no app.
