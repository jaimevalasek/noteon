---
slug: outline-keyboard
lane: simple-plan
agent: dev
created_at: 2026-08-27
feature_context: noteon (Gate D aprovado)
---

# Simple Plan — teclado na linha da estrutura

## Objetivo

No campo de título da linha, `Enter` escreve a linha irmã logo abaixo e
`Alt + →` / `Alt + ←` avançam e recuam o nível, sem tirar a mão do teclado.

## Pedido do dono, verbatim

> "daria para adicionar no campo de cadastro dos itens ou modulos a opção de
> quando eu dar um enter ele criar uma nova linha abaixo e a tecla de atalho
> para recuo do nível e avanço do nível"

## Decisão tomada com o dono

A tecla do nível foi decidida por ele em 2026-08-27, entre três opções
apresentadas com o custo de cada uma: **`Alt + →` / `Alt + ←`**.

Por quê, e o que a alternativa custava: `Tab` / `Shift+Tab` é a convenção de
outliner (Notion, Workflowy), mas capturar `Tab` no campo de título deixaria os
controles da linha — estilo, descrição, mídia, `+` e `✕` — **fora do alcance do
teclado**, porque a ordem do DOM os põe depois do título e o `Shift+Tab` da
linha seguinte também seria capturado. O plano da feature declara acessibilidade
como controle de engenharia, então esse custo não podia ser absorvido em
silêncio. `Alt + seta` mapeia direto nos botões `←` `→` que a linha já mostra e
deixa o `Tab` fazendo o trabalho dele.

## Contexto selecionado

- Regras: `simple-plan-lane.md` (esta via), `source-code-language-convention.md`
  (identificadores em inglês), `status-change-confirmation.md` (nada aqui
  destrói conteúdo, então nenhuma confirmação entra).
- Feature de origem: `prd-noteon.md` (AC-noteon-08, AC-noteon-09, AC-noteon-13,
  AC-noteon-32) e `implementation-plan-noteon.md` (controle de acessibilidade e
  de performance da linha memoizada).
- Evidência de repositório: `src/features/outline/OutlineLine.tsx`,
  `OutlinePage.tsx`, `outlineTree.ts`.

## Padrão do projeto a seguir

Existe e é seguido: as três ações já existem como ações puras da página
(`onAddBelow`, `onIndent`, `onOutdent` em `OutlineLineActions`), já são
memoizadas num objeto estável, já recebem o alvo por parâmetro e já gravam
sozinhas pela fila de `useOutlineAutosave`. Os limites já chegam à linha como
props calculadas (`canAdd`, `canIndent`, `canOutdent`).

**Não há código novo de domínio nesta mudança.** O teclado é só uma segunda
porta para o que os botões da linha já fazem.

## Alavancagem antes de código próprio

- Reusa `insertAfterSubtree` e `shiftDepth` (`outlineTree.ts`) pela página — nada
  de recalcular árvore no componente.
- Reusa a fila de gravação: `applyStructure` já descarrega o `PATCH` pendente
  dentro do envio estrutural, então o título digitado até o instante do `Enter`
  vai junto e não se perde.
- Reusa `focusLine`, que a página já usa para pôr o cursor na linha recém-criada.
- Nenhuma biblioteca de atalho entra: é um `onKeyDown` no próprio input.

## Estrutura e fronteira de dados

Nada cruza fronteira nova. O handler vive no componente da linha, chama as ações
que a página já expõe, e a escrita continua pelas mesmas rotas
(`PUT /noteons/:id/outline` para estrutura, `PATCH …/nodes/:nodeId` para
conteúdo). Nenhuma migração, nenhuma rota, nenhum contrato novo.

## Caminhos esperados

| Caminho | Papel |
|---|---|
| `src/features/outline/OutlineLine.tsx` | **behavior** — `onKeyDown` no campo de título |
| `src/core/vocabulary.ts` | support — dica do campo nomeando os atalhos |
| `tests/e2e/outline.spec.ts` | support — cobertura na tela real |

1 arquivo com comportamento, 3 caminhos totais, 1 módulo — dentro do orçamento
da via (5 / 8 / 2).

## Opções consideradas

| Opção | Decisão | Motivo |
|---|---|---|
| `Alt + →` / `Alt + ←` para o nível | **include now** | Escolha do dono; preserva o `Tab` navegando até os controles da linha |
| `Enter` cria a irmã abaixo | **include now** | Pedido direto; é o `+` da linha, que já respeita o teto de 300 |
| `Esc` sai do campo | **include now** | Saída de teclado explícita, uma linha de código, e fecha o par com o `Enter` |
| `Tab` / `Shift+Tab` para o nível | **defer** | Custa o alcance de teclado dos controles da linha; o dono decidiu contra depois de ver o custo |
| `Backspace` em linha vazia remove a linha | **defer** | Não foi pedido, e remover é a única ação da linha que passa por confirmação (RULE-noteon-07) |
| `Alt + ↑` / `Alt + ↓` para subir e descer a linha | **defer** | Não foi pedido; entra junto se o dono quiser depois |
| Setas ↑ ↓ para andar entre linhas | **defer** | Conflita com mover o cursor dentro do texto; precisa de decisão de UX |

## Critério de pronto

1. Com o cursor no título, `Enter` cria a linha irmã logo abaixo, no mesmo
   nível, e o cursor vai para ela — o que já foi digitado é gravado, não perdido.
2. No teto de 300 linhas, `Enter` não cria nada.
3. `Alt + →` avança o nível levando a subárvore; `Alt + ←` recua. Quando o
   movimento não é possível, nada acontece e o cursor fica onde está.
4. `Tab` continua saindo do título para os controles da linha.
5. `Esc` tira o foco do campo.
6. `pnpm test`, `pnpm test:e2e` e `pnpm build` saem com código 0, e
   `aioson rules:check . --changed` continua `RULES=OK`.

## Verificação

```bash
pnpm build
pnpm test
pnpm test:e2e
aioson rules:check . --changed
```

Caminho real: `pnpm dev`, abrir um NoteOn e montar três níveis usando só o
teclado.

## Resultado

Implementado em 2026-08-27, exatamente nos três caminhos previstos.

- `src/features/outline/OutlineLine.tsx` — `onTitleKeyDown` no campo de título,
  chamando `onAddBelow`, `onIndent` e `onOutdent`, com guarda em `canAdd`,
  `canIndent` e `canOutdent`. `Ctrl`/`Cmd` saem na primeira linha do handler,
  para não roubar atalho do sistema.
- `src/core/vocabulary.ts` — `COPY.outline.lineKeys` como `title` do campo, e os
  títulos dos botões `←` `→` `+` passaram a nomear o atalho equivalente.
- `tests/e2e/outline.spec.ts` — quatro casos novos.

### Verificação executada

| Comando | Resultado |
|---|---|
| `pnpm build` | exit 0 |
| `pnpm test` | 117/117 |
| `pnpm test:e2e` | **61/61** (eram 57; +4 do teclado) |
| `aioson rules:check . --changed` | `RULES=OK`, 0 violações |

Caminho real: `pnpm dev` com `PORT=5273 BACKEND_PORT=3373`, gravando em
`data/noteon.db`. Um curso de cinco linhas em três níveis foi montado **sem
tocar no mouse** e sobreviveu ao reload — `outline-keyboard/keyboard-smoke.spec.ts`,
com a tela em `outline-keyboard/shots/teclado.png`.

### Critério de pronto, um a um

1. `Enter` cria a irmã abaixo e leva o cursor para ela — **ok**, e o título
   digitado até o instante do `Enter` vai junto na mesma escrita.
2. No teto de 300 linhas o `Enter` não cria nada — **ok**.
3. `Alt + →` / `Alt + ←` mudam o nível levando a subárvore; sem movimento
   possível, nada acontece e o cursor fica — **ok**, incluindo o caso do
   terceiro nível.
4. `Tab` continua saindo do título para os controles da linha — **ok**, com
   teste próprio que falha se alguém capturar o `Tab` depois.
5. `Esc` tira o foco do campo — **ok**.
6. Build, testes e `rules:check` verdes — **ok**.

### Nota para o `@product`

Isto entrou fora do PRD de `noteon`, que já está fechado (Gate D aprovado,
arquivado em `.aioson/context/done/noteon/`). Não contradiz nenhuma AC: é a
mesma ação dos botões, por outra porta, e melhora o alcance por teclado em vez
de reduzi-lo. Entra na mesma fila de absorção das outras três adições pedidas
pelo dono (botão `+`, numeração de nível, controles no hover).
