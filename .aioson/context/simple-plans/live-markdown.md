---
slug: live-markdown
status: done
owner: dev
created_at: 2026-12-18
updated_at: 2026-12-18
classification: MICRO
risk: low
source: direct-user-request
---

# Simple Plan - Markdown ao vivo na descrição da linha

## Scope

A descrição da linha reconhece Markdown: formata no próprio campo enquanto o
autor digita, e aparece formatada no card de leitura e no modo Check.

## Context selected

- `context:brief` (dev, executing): disk-first, output-brevity,
  source-code-language-convention; `.aioson/docs/dev/visual-implementation.md`.
- Padrão a seguir: `LineDescription` (card de leitura + campo, clique fora e
  `Esc` fecham) e `CheckLine`, com o texto gravado por `useOutlineAutosave`.
- Evidência no banco real (só contagem): 26 descrições gravadas, 8 com lista, 1
  com título, 1 com negrito, 1 com `---` logo abaixo de um parágrafo.
- O print anexado ao pedido mostra outro app (tela "Clientes" de uma agenda).
  O escopo veio do texto do pedido.

## Implementation intelligence

- Framework leverage: CodeMirror 6 (`state`, `view`, `commands`, `language`,
  `lang-markdown`). `textarea` não formata texto; `contentEditable` à mão perde
  desfazer, IME e seleção. O documento continua sendo o texto Markdown, sem
  conversão de ida e volta.
- Structure and data boundary: só frontend. Coluna, contrato e teto de 2000
  caracteres não mudam. `MarkdownView` lê, `MarkdownEditor` escreve, e os dois
  usam a mesma gramática.
- Reuse over custom code: a leitura percorre a árvore do mesmo parser e cria
  elementos React. Nada de `innerHTML`: HTML digitado aparece como texto.

## Done criteria

- Digitar `## Título`, `**negrito**`, `- item` formata na hora, dentro do campo;
  os sinais somem quando o cursor sai deles e voltam quando ele entra.
- O card e o modo Check mostram a mesma formatação.
- O texto gravado é exatamente o que foi digitado.
- Clique fora, `Esc`, esconder, apagar, foco e teto de caracteres seguem iguais.

## Useful options considered

- Include now: caixa de tarefa clicável no campo; links só `http(s)`/`mailto`.
- Include now: `---` abaixo de um parágrafo é divisória, não título, e recuo de
  4 espaços não vira código. Em texto corrido as duas regras surpreendem.
- Defer: barra de formatação, atalhos `Ctrl+B`/`Ctrl+I`.
- Escalate: imagem por endereço aparecer na descrição. Carregá-la sozinha faria o
  app, que se declara 100% local, chamar outro servidor; por ora ela vira link.
- Escalate: Markdown no título da linha e na descrição do workspace; teto maior.

## Expected files (8)

- behavior: `src/features/outline/MarkdownView.tsx` (novo)
- behavior: `src/features/outline/MarkdownEditor.tsx` (novo)
- behavior: `src/features/outline/LineDescription.tsx`
- behavior: `src/features/outline/CheckLine.tsx`
- support: `src/features/outline/lineDescription.css`
- support: `tests/e2e/note.spec.ts`
- support: `package.json`, `pnpm-lock.yaml`

## Verification

- `pnpm exec playwright test tests/e2e/note.spec.ts tests/e2e/check.spec.ts`
- `pnpm test` e `pnpm build`
- Inspeção visual do campo, do card e do modo Check, larga e estreita.

## Session state

Next step: nenhum.

## Notes

- Entregue nos 8 caminhos previstos, sem mudança no servidor nem no texto gravado.
- `pnpm test` 249/249; `pnpm build` limpo. O pacote do front foi de 257 kB para
  cerca de 770 kB, servido localmente.
- E2E completo: 127/127 antes da última divisão de função; depois dela, 126/127.
  A falha é `check.spec.ts:404`, instável por um defeito anterior: a resposta da
  troca de modo repinta a lista antiga por cima da marcação. Reproduzido também
  numa cópia sem esta mudança, com a resposta atrasada de propósito.
- Preview do Play (3528), só leitura e com gravações bloqueadas: uma nota real
  apareceu formatada no card e no campo, sem erro e sem dado alterado.
