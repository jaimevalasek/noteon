---
slug: structure-write-order
status: done
owner: dev
created_at: 2026-12-18
updated_at: 2026-12-18
classification: MICRO
risk: medium
source: direct-user-request
---

# Simple Plan - Nada se perde ao mexer na estrutura durante a gravação

## Scope

Texto recém-digitado e linha recém-criada sobrevivem a mover, mudar de nível,
criar ou remover outra linha enquanto a gravação anterior ainda não voltou.

## Context selected

- Regras: simple-plan-lane, source-code-language-convention, disk-first, output-brevity.
- Padrão a seguir: a fila única de `useOutlineAutosave` e as funções puras de `outlineTree`.
- Evidência: OBS-402ee7 e OBS-506373, as duas reproduzidas com resposta atrasada.

## Implementation intelligence

- Causa: o `PUT` leva a lista montada no clique. Ela não conhece o que as
  escritas anteriores da fila ainda vão gravar, e o servidor obedece à lista velha.
- Estrutura: cada ação estrutural vira uma função sobre a lista, dita pela linha
  em que age. A fila a aplica na hora do envio, sobre a última lista confirmada.
- A tela passa a ser sempre a lista confirmada mais as escritas da fila. Isso
  substitui os `rollback` escritos à mão.
- Servidor e contrato não mudam. Nenhuma dependência nova.

## Done criteria

- Digitar e mover durante a gravação do texto: o texto novo está no banco.
- Criar e mover antes de a linha aparecer: a linha existe, e o cursor vai para ela.
- Duas linhas criadas em sequência: as duas existem.
- Sair da página logo depois de digitar continua gravando.
- Markdown: dois Enters saem da lista; fechar o campo já mostra o texto novo.

## Useful options considered

- Include now: resposta que chega depois de sair do NoteOn não pinta a tela do próximo.
- Defer: id provisório para pintar a linha nova antes da resposta.
- Escalate: nada.

## Expected files (8)

- behavior: `src/features/outline/useOutlineAutosave.ts`
- behavior: `src/features/outline/OutlinePage.tsx`
- behavior: `src/features/outline/outlineTree.ts`
- behavior (Markdown): `src/features/outline/LineDescription.tsx`, `src/features/outline/MarkdownEditor.tsx`
- support: `tests/e2e/outline.spec.ts`, `tests/e2e/note.spec.ts`, `tests/unit/outlineTree.test.ts`

## Verification

- `pnpm test`, `pnpm build`, `pnpm exec playwright test`

## Session state

Next step: nenhum.

## Notes

- Entregue nos 8 caminhos previstos. `pnpm test` 254/254, e2e 138/138, build limpo.
  Os testes de ordem e perda repetidos 8 vezes: 88/88. Preview do Play aberto só
  para leitura em 3 NoteOns: sem erro e sem dado alterado.
- Defeito a mais, achado pelos testes e coberto pela mesma mudança: a resposta que
  chegava depois de sair de um NoteOn pintava o conteúdo dele no seguinte.
- A linha criada durante um movimento fica abaixo da que a originou, e a ordem que
  o autor viu prevalece. Só sai se a mãe dela for removida.
- Ficou fora: texto que falha ao gravar some do aviso quando outra gravação dá certo.
