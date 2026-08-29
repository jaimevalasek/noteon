---
feature: check-mode
classification: MEDIUM
feature_completeness: required
product_scope: approved
prd_ready: approved
sheldon_review: approved
prototype: null
prototype_status: none
prototype_feature: null
identity: null
identity_status: none
---

# PRD — Modo Check no NoteOn

## Visão

A estrutura de um NoteOn já é, letra por letra, a lista do que alguém precisa
fazer para terminar o curso: os módulos na ordem de ensino, os itens dentro de
cada módulo, os subitens dentro de cada item. O app trata essa lista só como
texto que o autor escreve. Ninguém consegue dizer, olhando a tela, onde parou.

O modo Check dá à mesma lista a segunda leitura. Cada linha ganha uma caixa, a
marcação desce em cascata pelos três níveis, e a linha-mãe passa a mostrar o
quanto do que está abaixo já foi feito. O curso não vira outra coisa: continua o
NoteOn de hoje, com a estrutura editável do jeito que sempre foi, e ganha um
botão que troca a leitura entre escrever e acompanhar.

Nada é duplicado. Não existe uma segunda entidade, um segundo catálogo nem uma
segunda árvore. O curso montado ontem no modo Estrutura é acompanhável hoje no
modo Check sem ser redigitado.

## Problema e usuários

**Autor do curso (usuário único, o mesmo de `noteon` e `highlight`).** Dono deste
AIOSON Play. O app é local e não tem autenticação, então existe um estado de
progresso por NoteOn, e ele pertence a este app, não a uma pessoa dentro dele.

O autor vive dois momentos com o mesmo NoteOn e hoje só o primeiro tem tela:

1. **Montando.** Escreve módulos, itens e subitens, reordena, prende mídia. Esta
   é a `OutlinePage` de hoje, e ela resolve bem.
2. **Executando.** Grava as aulas do curso que escreveu, ou percorre o curso de
   outra pessoa. Aqui a estrutura deixa de ser rascunho e vira checklist, e o app
   não guarda nada: na sessão seguinte o autor recomeça a contagem de cabeça, ou
   fora do app.

O buraco não é de organização do catálogo, que `highlight` já resolveu. É que a
lista responde "o que este curso ensina" e não responde "quanto disto já
aconteceu". São perguntas diferentes sobre exatamente as mesmas linhas.

Não são usuários desta entrega: aluno com conta própria, coautor, revisor. Sem
`aioson-auth` no app, não existe progresso por pessoa, e inventar um seria criar
um modelo de dados sem ninguém para preenchê-lo.

## Feature Capability Map

| CAP | Promised outcome | Actor / trigger | Scope decision | Rationale |
|---|---|---|---|---|
| CAP-check-mode | O NoteOn aberto alterna entre ler a estrutura e acompanhá-la, e reabre no modo em que foi deixado | Autor, no cabeçalho do NoteOn aberto | required | É a decisão que o autor tomou entre três formas: modo de leitura do mesmo NoteOn, e não um segundo catálogo |
| CAP-check-mark | No modo Check o autor marca e desmarca cada linha, e a marcação sobrevive a fechar o app | Autor, na caixa da linha | required | Pedido base: "tudo fica com check para checar" |
| CAP-check-cascade | Marcar uma linha marca tudo o que está abaixo dela, e desmarcar desmarca tudo o que está abaixo | Autor, na caixa de um Módulo ou Item | required | Pedido explícito de marcação recursiva nos três níveis |
| CAP-check-rollup | Uma linha com linhas abaixo mostra marcada, parcial ou vazia conforme o que está abaixo dela, sem que ninguém a marque à mão | Autor, ao marcar qualquer linha da subárvore | required | É a outra metade de "recursivo": a cascata desce, o resultado sobe |
| CAP-check-progress | O NoteOn aberto e a linha do catálogo dizem quanto do curso já foi marcado | Autor, no modo Check e no catálogo | required | "Para o usuário poder checar conforme vai fazendo" só fecha quando o quanto é visível sem abrir o NoteOn |

## Source Coverage

Não há briefing aprovado para `check-mode`, então não existem `PROM-*`. As
fontes são a mensagem do autor de 2026-08-28, o print `colado-1787892161403.png`
com uma aba "NoteCheck" desenhada ao lado de "NOTEONS", e a decisão que ele tomou
em seguida entre as três formas de existir o check. Mapa pedido a pedido:

| Pedido | Product decision | CAP / AC | Evidência ou justificativa |
|---|---|---|---|
| USR-check-01 — "poderia duplicar e criar o notecheck" + aba NoteCheck no print | required, com forma trocada | CAP-check-mode; AC-check-01, AC-check-02 | O autor escolheu **modo de leitura do NoteOn** entre as três opções apresentadas. A aba do print não existe: o que ela prometia passa a ser o botão Check dentro do NoteOn aberto. Desvio registrado em "Contrato de protótipo" |
| USR-check-02 — "com as mesmas opções do noteon somente com a frase titulo oficial" | required | CAP-check-mode; AC-check-04, AC-check-05 | No modo Check a linha mostra número, recuo e título como texto, sem os controles de edição. Descrição e mídia continuam legíveis, porque são o conteúdo que se acompanha |
| USR-check-03 — "mantendo as opções modulo e 3 níveis" | already_satisfied | CAP-check-cascade; AC-check-10, AC-check-12 | Os três níveis já existem e são invariante da fonte: `CHECK (depth BETWEEN 0 AND 2)` em `server/src/db/schema.sql`. O modo Check lê essa mesma árvore; nenhum quarto nível entra |
| USR-check-04 — "tudo fica com check para checar de forma recursiva" | required | CAP-check-cascade, CAP-check-rollup; AC-check-10 a AC-check-13 | Recursivo tem dois sentidos e os dois entram: a marcação desce pela subárvore e o estado da linha-mãe sobe do que está abaixo |
| USR-check-05 — "para criar listas de checks" / "para pessoas ir checando" | required | CAP-check-mark, CAP-check-progress; AC-check-07, AC-check-16, AC-check-17 | A lista de checks é a estrutura que já existe, com marcação persistida e progresso visível |
| USR-check-06 — "ou seria o caso de usar o mesmo, porém colocar type list ou check?" | resolvido | CAP-check-mode; AC-check-03 | Decisão do autor em 2026-08-28: nem entidade duplicada, nem tipo escolhido na criação. O check é modo de leitura, e o modo escolhido fica guardado por NoteOn |
| USR-check-07 — "a mesma listagem poderia deixar no modo check… e ao mesmo tempo é o que é hoje" | required | CAP-check-mode, CAP-check-progress; AC-check-03, AC-check-09, AC-check-14 | O mesmo NoteOn é as duas coisas. Isto vira contrato observável em três lugares: o modo persiste, marcar não conta como editar, e editar a estrutura não perde a marcação |

## Current System Fit

| CAP | Existing behavior / evidence | Fit decision | Required product delta |
|---|---|---|---|
| CAP-check-mode | `src/features/outline/OutlinePage.tsx` abre o NoteOn numa tela só, monta uma `OutlineLine` por linha e grava por `useOutlineAutosave`. `src/core/router.ts` conhece exatamente duas rotas, `noteons` e `noteon`, e nenhum estado de visualização. `server/src/db/schema.sql` cria `noteons` com `id`, `title`, `cover_path`, `created_at`, `updated_at`, mais as colunas de destaque da migração 2 | extend | A mesma tela e a mesma rota passam a ter dois modos de leitura. O NoteOn guarda em qual deles foi deixado. Nenhuma rota nova, nenhuma tela nova, nenhuma entidade nova |
| CAP-check-mark | `outline_nodes` em `server/src/db/schema.sql` guarda `title`, `depth`, `style`, `style_locked`, `description`, `media_url` e `position`, e nada sobre a linha estar cumprida. `server/src/routes/noteons.ts:45` já expõe `PATCH /noteons/:id/nodes/:nodeId`, validado por `validateNodePatch` em `shared/validation/outline.ts`, como o caminho de escrita de uma linha só. Esse caminho chama `touchNoteOn` a cada gravação, e `listNoteOns` (`noteonRepository.ts:51`) ordena por `n.highlight DESC, n.updated_at DESC` | extend | A linha passa a carregar um estado de marcação persistido, pelo mesmo caminho por linha que já grava título, descrição e mídia, **com uma diferença obrigatória**: a marcação não atualiza `updated_at`. Sem esse delta, acompanhar um curso reordenaria o catálogo por baixo do destaque configurado. O produto já tem o precedente em `updateHighlight` (`noteonRepository.ts:88`) |
| CAP-check-cascade | `src/features/outline/outlineTree.ts` já trata a subárvore como unidade: `subtreeEnd` e `descendantCount` a delimitam, e `shiftDepth`, `moveNode` e `removeSubtree` já movem e removem a subárvore inteira em vez da linha isolada | extend | A subárvore ganha mais uma operação, a marcação em bloco. A noção de "o que está abaixo desta linha" é reusada como está, não reescrita. Delta obrigatório levantado na revisão: `replaceOutline` (`server/src/services/outlineService.ts`) reescreve a lista inteira a cada ação estrutural, então a marcação tem de atravessar esse caminho ou some na primeira linha criada |
| CAP-check-rollup | Nada hoje deriva o estado de uma linha do que está abaixo dela. `outlineNumbers` em `src/features/outline/outlineTree.ts` é o único valor por linha calculado da lista, e ele olha para os contadores de nível, não para os descendentes | new | Estado derivado novo: a linha com descendentes lê o próprio estado das folhas abaixo dela. Boundary inspecionada e não serve porque numeração é posicional e marcação é agregada |
| CAP-check-progress | `NoteOnSummary` em `shared/types.ts` já leva `nodeCount` até a lista, e `src/features/noteons/NoteOnListPage.tsx:172` o mostra com `COPY.noteons.lineCount`. O catálogo já chega numa resposta só, `NoteOnCatalog`, para não pintar duas vezes (AC-highlight-18) | extend | O mesmo resumo e o mesmo card ganham o progresso, na mesma resposta única. O card de quem nunca marcou nada continua idêntico ao de hoje |

## Escopo do MVP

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

## Fora de escopo

1. **Aba NoteCheck no topo e catálogo separado.** O print trazia uma aba ao lado
   de "NOTEONS". O autor escolheu o modo de leitura, que entrega a mesma
   promessa sem duplicar entidade, estrutura, rotas e testes.
2. **Tipo do NoteOn escolhido na criação (`lista` ou `check`).** Foi a segunda
   opção apresentada e não foi a escolhida. Ela obrigaria a decidir o destino do
   curso antes de escrevê-lo.
3. **Limpar todas as marcações de uma vez.** Desmarcar o Módulo já limpa a
   subárvore dele em um clique, então um NoteOn de três módulos se limpa em três.
   Um botão global entra se a contagem de cliques virar reclamação real.
4. **Progresso por pessoa.** O app não tem autenticação. Existe um progresso por
   NoteOn, deste Play.
5. **Data de conclusão, histórico de marcação, sequência obrigatória, bloquear a
   linha seguinte até a anterior estar marcada.** Nenhum foi pedido, e cada um
   transforma um checklist em um sistema de curso.
6. **Progresso no catálogo de quem nunca marcou nada.** Um "0 de 12" em todo card
   seria ruído para quem usa o NoteOn só como estrutura. O indicador aparece
   quando existe algo a relatar.
7. **Estado de permissão negada.** O app não tem `aioson-auth` e não declara
   `requires_services`. Não existe caminho em que marcar seja negado por
   permissão, então não há estado a especificar. Deferimento declarado, não
   esquecimento.
8. **Largura de telefone e tablet.** O alvo é o webview desktop do AIOSON Play,
   e `prd-noteon.md` já registrou este mesmo deferimento. O que fica com critério
   é só o ponto de quebra de 900px que o produto já pratica (AC-check-27).

## Business Rules

| RULE | Statement | Kind | Applies to | Source | Provado por |
|---|---|---|---|---|---|
| RULE-check-01 | Toda linha guarda a própria marcação. O que a linha **mostra** é que muda com a árvore: sem nada abaixo, ela mostra o que guardou; com linhas abaixo, ela mostra o que as folhas abaixo dizem, e o valor guardado dela fica intocado esperando ela voltar a ser folha | invariant | CAP-check-rollup, CAP-check-mark | Corrigido na revisão. A primeira redação dizia que a mãe não guarda nada, e isso tornava avançar e recuar nível uma perda de dados: a folha marcada que ganha uma filha perderia a marcação para sempre, e recuar a filha não a devolveria. Guardar sempre e derivar só na exibição fecha o ciclo sem divergir na tela | AC-check-12, AC-check-14 |
| RULE-check-02 | Marcar ou desmarcar não é edição do NoteOn: não muda título, nível, ordem, descrição, mídia, nem `updated_at`, e por isso não reordena o catálogo | invariant | CAP-check-mark | O catálogo ordena por `n.highlight DESC, n.updated_at DESC` (`server/src/repositories/noteonRepository.ts:51`), e acompanhar um curso não pode reescrever a prioridade que o autor definiu. **Isto é delta obrigatório, não herança:** `patchNode` em `server/src/services/outlineService.ts` chama `touchNoteOn` a cada gravação de linha hoje. O precedente do comportamento certo já existe no produto em `updateHighlight` (`noteonRepository.ts:88`), que deixa `updated_at` intocado de propósito | AC-check-09 |
| RULE-check-03 | A cascata aplica o mesmo estado à subárvore inteira, sempre em uma gravação só, nunca uma por linha | rule | CAP-check-cascade | Um Módulo no teto de 300 linhas viraria 300 requisições, e uma falha no meio deixaria a subárvore em estado misto que ninguém pediu | AC-check-10, AC-check-11, AC-check-21 |
| RULE-check-04 | O progresso conta apenas folhas, e só as que são trabalho pela RULE-check-14. Um Módulo com 3 Itens vale 3, não 4 | rule | CAP-check-progress | Contar a linha derivada junto faz o progresso saltar sozinho quando a última folha fecha a mãe | AC-check-16 |
| RULE-check-05 | O modo Check é somente-leitura para a estrutura: nada nele cria, remove, move, reordena ou reescreve linha. Editar acontece no modo Estrutura | invariant | CAP-check-mode | Quem acompanha não está escrevendo, e um clique errado no lugar de uma caixa não pode apagar uma aula | AC-check-04 |
| RULE-check-06 | O modo é propriedade do NoteOn, não da sessão nem do app: cada NoteOn reabre no modo em que foi deixado, e o modo de um não afeta o de outro | rule | CAP-check-mode | Decisão do autor em 2026-08-28, "a mesma listagem poderia deixar no modo check" | AC-check-03 |
| RULE-check-07 | Só a direção destrutiva confirma. Desmarcar uma linha com mais de uma linha marcada abaixo abre o modal antes de escrever; marcar nunca abre modal | rule | CAP-check-cascade | `status-change-confirmation`: destrutivo confirma, edição rotineira grava sem interceptação. Desmarcar apaga qual folha estava marcada, e marcar de novo não devolve esse recorte | AC-check-19 |
| RULE-check-08 | O progresso aparece no card do catálogo quando o NoteOn tem ao menos uma linha marcada. Sem marcação nenhuma, o card é o de hoje | rule | CAP-check-progress | Decisão de produto neste PRD: um "0 de 12" em todo card é ruído para quem usa o NoteOn só como estrutura | AC-check-17 |
| RULE-check-09 | Os três níveis continuam sendo Módulo, Item e Subitem. O modo Check não cria nível, não remove nível e não muda a regra de que a lista começa no nível 0 | invariant | CAP-check-cascade | `CHECK (depth BETWEEN 0 AND 2)` em `server/src/db/schema.sql` e `validateOutline` em `shared/validation/outline.ts`; RULE-noteon-03 | AC-check-02 |
| RULE-check-10 | A cor e o contorno do estado marcado, parcial e vazio saem dos tokens de `src/ui/tokens.css`. Nenhum hexadecimal novo entra na tela | rule | CAP-check-mark | Mesma disciplina de RULE-highlight-06: o que se grava e o que se pinta é o nome do token | AC-check-22 |
| RULE-check-11 | Falha de escrita nunca deixa marca falsa: a caixa volta ao estado anterior e a faixa de erro nomeia a ação e oferece reenviar | invariant | CAP-check-mark | `useOutlineAutosave` em `src/features/outline/useOutlineAutosave.ts` já trata falha sem limpar a tela e com reenvio do mesmo trabalho | AC-check-08 |
| RULE-check-12 | A ação estrutural nunca apaga marcação. Criar, remover, avançar, recuar e mover preservam a marcação de toda linha que continuar existindo | invariant | CAP-check-mark, CAP-check-cascade | Levantado na revisão. `replaceOutline` em `server/src/services/outlineService.ts` reescreve a lista inteira do NoteOn a cada ação estrutural, e `validateOutline` monta cada linha a partir de uma lista fechada de campos. Um estado que não atravessa esse caminho é apagado na primeira linha criada, sem erro nenhum na tela | AC-check-14, AC-check-15 |
| RULE-check-14 | Linha sem título, sem descrição e sem mídia não é trabalho: não mostra caixa e não entra na conta do progresso | rule | CAP-check-progress, CAP-check-mark | Levantado na revisão. `isEmptyLine` em `src/features/outline/outlineTree.ts` já define essa linha como "remover não perde nada", e a estrutura acumula linha em branco enquanto o autor escreve. Contá-la faria nenhum curso chegar ao fim | AC-check-28 |
| RULE-check-13 | Marcação confirmada pelo servidor e não refletida na tela é defeito, não atraso | invariant | CAP-check-mark | Levantado na revisão. `adoptNodes` em `src/core/store.ts` preserva o objeto antigo da linha quando a julga inalterada, e o julgamento compara campo a campo exatamente `title`, `depth`, `style`, `styleLocked`, `description`, `mediaUrl` e `position`. Uma linha cuja única mudança é a marcação seria julgada igual, e a linha memoizada não repintaria | AC-check-23 |

## Decision Branches

| BR | Condição | Comportamento esperado | AC |
|---|---|---|---|
| BR-check-01 | NoteOn nunca esteve no modo Check | Abre em Estrutura, exatamente como hoje | AC-check-01 |
| BR-check-02 | NoteOn foi deixado no modo Check | Abre em Check, com a marcação onde ficou | AC-check-03 |
| BR-check-03 | Linha sem nenhuma linha abaixo | Caixa própria, marcável e desmarcável direto | AC-check-07 |
| BR-check-04 | Linha com linhas abaixo, todas as folhas marcadas | Mostra marcada | AC-check-12 |
| BR-check-05 | Linha com linhas abaixo, algumas folhas marcadas | Mostra parcial, e o estado é anunciado como misto, não como marcado | AC-check-12, AC-check-20 |
| BR-check-06 | Linha com linhas abaixo, nenhuma folha marcada | Mostra vazia | AC-check-12 |
| BR-check-07 | Desmarcar linha com mais de uma linha marcada abaixo | Modal antes de escrever, nomeando a linha, quantas marcações vão junto e que marcar de novo marcará a subárvore inteira. Cancelar não escreve nada | AC-check-19 |
| BR-check-08 | Desmarcar linha com uma ou nenhuma marcação abaixo | Escreve direto, sem modal | AC-check-19 |
| BR-check-09 | Marcar qualquer linha, inclusive uma parcialmente marcada | Escreve direto, sem modal: marcar só avança | AC-check-10, AC-check-19 |
| BR-check-10 | Gravação da marcação falha | Caixa volta ao estado anterior e a faixa de erro oferece reenviar o mesmo trabalho | AC-check-08 |
| BR-check-11 | NoteOn sem nenhuma linha, aberto em Check | Estado vazio apontando para o modo Estrutura, sem caixa e sem contador | AC-check-06 |
| BR-check-12 | NoteOn sem nenhuma marcação, no catálogo | Card idêntico ao de hoje, sem indicador de progresso | AC-check-17 |
| BR-check-13 | NoteOn com ao menos uma marcação, no catálogo | Card mostra o progresso ao lado da contagem de linhas | AC-check-17, AC-check-18 |
| BR-check-14 | Subárvore removida no modo Estrutura | As marcações dela vão junto e o progresso passa a contar só o que restou | AC-check-15 |
| BR-check-15 | Linha avançada, recuada ou movida no modo Estrutura | A marcação própria dela é preservada, e o estado derivado da nova linha-mãe é recalculado | AC-check-14 |
| BR-check-16 | Uma folha marcada vira mãe porque uma linha nova nasceu abaixo dela | Ela passa a mostrar parcial ou vazia, porque entrou trabalho que ninguém fez. A marcação própria dela continua guardada (RULE-check-01) | AC-check-14 |
| BR-check-17 | A última linha abaixo de uma mãe é removida e ela volta a ser folha | Volta a mostrar a marcação que tinha guardado, não uma caixa vazia: avançar e recuar nível é ida e volta sem perda | AC-check-14, AC-check-15 |
| BR-check-18 | Estrutura ainda carregando, no modo Check | Esqueleto de carregamento, sem caixa e sem contador. Nenhum "0 de 0" antes de a estrutura chegar | AC-check-26 |
| BR-check-20 | Linha sem título, sem descrição e sem mídia, no modo Check | Não mostra caixa e não entra na conta do progresso. Preencher o título faz a caixa aparecer e o total subir | AC-check-28 |
| BR-check-19 | `prefers-reduced-motion: reduce` ativo | Troca de modo e mudança de estado da caixa sem animação, com todos os estados ainda visíveis | AC-check-22 |

## Fluxos

### Acompanhar um curso

1. O autor abre um NoteOn pelo catálogo. Ele abre no modo em que foi deixado, e
   um NoteOn que nunca esteve em Check abre em Estrutura.
2. Clica em **Check**. A lista continua na mesma ordem, com o mesmo recuo e a
   mesma numeração, e cada linha ganha a caixa. Os controles de edição somem.
3. Marca o Subitem 1.1 que acabou de gravar. A caixa marca, o Item 1.1 passa a
   parcial, o Módulo 1 passa a parcial, e o contador do cabeçalho anda.
4. Marca o último Subitem que faltava no Item 1.1. Na mesma interação o Item 1.1
   passa a marcado, sem recarregar nada.
5. Sai do app. Na volta, aquele NoteOn abre em Check com tudo onde ficou.

**Sucesso visível:** a caixa muda de estado na hora, as linhas-mãe acompanham, o
contador do cabeçalho anda, e o indicador "gravando…" some quando a escrita fecha.

**Falha visível:** a escrita falha e a caixa volta ao estado anterior, sem marca
falsa. A faixa de erro do NoteOn diz a ação que falhou e oferece reenviar o mesmo
trabalho, como já faz a gravação da estrutura.

### Desmarcar um módulo já andado

1. O autor está refazendo o Módulo 2, que tem 7 das 9 linhas marcadas.
2. Desmarca a caixa do Módulo 2.
3. Um modal do design system pergunta antes de apagar: nomeia a linha, diz que
   vão junto 7 linhas marcadas abaixo dela e que marcar de novo marcará todas as
   9, não as 7 que estavam.
4. Confirmar limpa a subárvore. Cancelar não escreve nada e a caixa fica como
   estava.

### Voltar ao catálogo

1. O autor volta para a lista de NoteOns.
2. O card daquele curso mostra o progresso ao lado da contagem de linhas que já
   existe hoje.
3. O card de um NoteOn sem nenhuma marcação continua exatamente como hoje.

### Estrutura em branco

O NoteOn sem nenhuma linha, aberto em Check, mostra o estado vazio apontando para
o modo Estrutura. Nenhuma caixa e nenhum contador aparecem, porque não há o que
marcar.

## Métricas de sucesso

1. O autor abre um NoteOn que estava acompanhando e vê onde parou sem clicar em
   nada além de abrir.
2. Marcar um Módulo de 40 linhas é um clique e uma gravação, não 40.
3. Nenhum curso precisa ser redigitado para virar checklist: o número de NoteOns
   com marcação é subconjunto dos que já existem, nunca cópia deles.
4. O catálogo de quem não usa o modo Check é pixel a pixel o de hoje.

## Contrato de protótipo

- `prototype: none`
- `manifest: none`
- **Referências históricas excluídas:** `.aioson/briefings/clave/` pertence à
  feature `clave` e permanece dela; nenhum artefato daquela pasta vincula este
  PRD. Não existe `.aioson/briefings/check-mode/`.
- `identity: none`

A superfície é visível e não tem protótipo próprio nem registro de identidade.
Isto é uma lacuna nomeada, não um padrão neutro. A rota resolvida para ela:
**a autoridade visual desta entrega é o comportamento em produção**, ou seja
`src/features/outline/OutlinePage.tsx`, `src/features/outline/OutlineLine.tsx`,
`src/features/noteons/NoteOnListPage.tsx` e os tokens de `src/ui/`. O modo Check
não introduz composição nova: ele reusa a linha, o recuo, a numeração e o modal
que já existem, e acrescenta um controle de marcação e um contador. Um protótipo
próprio só passa a ser exigido se alguém propuser alterar a composição da linha
ou do card, e nesse caso a rota é `@briefing` antes da mudança.

**Desvio deliberado da fonte:** o print `colado-1787892161403.png` desenha uma aba
"NoteCheck" no topo, ao lado de "NOTEONS". Ela não é implementada. O autor
escolheu, entre três formas, o modo de leitura dentro do NoteOn. O nome NoteCheck
fica como origem do pedido; o rótulo na tela é **Check**, ao lado de
**Estrutura**, porque os dois nomeiam leituras da mesma lista e precisam ler como
par.

## Identidade visual

`identity: none`. Não há registro de identidade próprio nem de projeto. O modo
Check herda os tokens, o `Modal`, o `Toast` e o motion de `src/ui/`, e o
vocabulário canônico de `src/core/vocabulary.ts`. Restrição que isto impõe: a cor
da marcação sai de `src/ui/tokens.css` e nenhum hexadecimal novo entra na tela,
pela mesma razão que `highlight` grava o nome do token e não a cor.

## Perguntas em aberto

1. **Não bloqueante.** O contador conta folhas, e não todas as linhas: um Módulo
   com 3 Itens vale 3, não 4. É a contagem previsível, porque a linha-mãe é
   derivada e contá-la faria o progresso saltar sozinho. Se na tela o "3 de 4" ao
   lado de "5 linhas" confundir, o rótulo muda, não a contagem.
2. **Não bloqueante.** Vocabulário do modo: **Check** é a palavra do autor e
   entra como está. `src/core/vocabulary.ts` é a fonte única, então trocar depois
   é uma linha.
3. **Não bloqueante.** O modo persistido é do NoteOn, não da sessão. Se o autor
   quiser que todo NoteOn sempre abra em Estrutura, é uma preferência global e
   fica para quando existir uma tela de preferências, que hoje não existe.

## Acceptance Criteria

| AC | CAP | Observable behavior | Evidence |
|---|---|---|---|
| AC-check-01 | CAP-check-mode | O NoteOn aberto mostra dois controles de modo, **Estrutura** e **Check**, com o modo corrente indicado. Um NoteOn que nunca esteve em Check abre em Estrutura | teste focado + smoke no app real |
| AC-check-02 | CAP-check-mode | Trocar de modo não recarrega a página, não perde nada já gravado e não altera a estrutura: a mesma ordem, o mesmo recuo e a mesma numeração aparecem nos dois modos (RULE-check-09) | teste focado |
| AC-check-03 | CAP-check-mode | O modo é guardado por NoteOn: fechar e reabrir o app abre aquele NoteOn no modo em que foi deixado, e os demais NoteOns não mudam de modo (RULE-check-06) | teste focado + smoke no app real |
| AC-check-04 | CAP-check-mode | No modo Check não aparecem os controles de estrutura: nova linha, avançar nível, recuar nível, subir, descer, remover, seletor de estilo, nem os campos editáveis de título, descrição e mídia. O título é texto (RULE-check-05) | teste focado |
| AC-check-05 | CAP-check-mode | No modo Check a linha continua mostrando número, recuo do nível e a descrição quando tem uma, em leitura, e o botão de assistir mídia continua abrindo o mesmo modal de hoje | teste focado |
| AC-check-06 | CAP-check-mode | Um NoteOn sem nenhuma linha, aberto em Check, mostra o estado vazio apontando para o modo Estrutura, sem caixa e sem contador | teste focado |
| AC-check-07 | CAP-check-mark | Cada linha sem linhas abaixo mostra uma caixa. Clicar marca, clicar de novo desmarca, a gravação é automática e o estado sobrevive a recarregar a página | teste focado + smoke no app real |
| AC-check-08 | CAP-check-mark | Se a gravação da marcação falhar, a caixa volta ao estado anterior, a faixa de erro nomeia a ação que falhou e oferece reenviar o mesmo trabalho. Nenhuma marca falsa fica na tela (RULE-check-11) | teste focado |
| AC-check-09 | CAP-check-mark | Marcar ou desmarcar não altera a estrutura nem a data de atualização do NoteOn: título, nível, ordem, descrição, mídia e a posição do NoteOn no catálogo continuam onde estavam (RULE-check-02) | teste focado |
| AC-check-10 | CAP-check-cascade | Marcar uma linha que tem linhas abaixo marca a subárvore inteira, nos dois níveis abaixo dela quando existem, e o servidor recebe uma gravação só (RULE-check-03) | teste focado |
| AC-check-11 | CAP-check-cascade | Desmarcar uma linha que tem linhas abaixo desmarca a subárvore inteira, e o servidor recebe uma gravação só (RULE-check-03) | teste focado |
| AC-check-12 | CAP-check-rollup | Uma linha com linhas abaixo mostra marcada quando todas as folhas abaixo dela estão marcadas, parcial quando algumas estão, e vazia quando nenhuma está. Esse estado é lido do que está abaixo e nunca é escrito diretamente nela (RULE-check-01) | teste focado |
| AC-check-13 | CAP-check-rollup | Marcar a última folha que faltava faz o Item e o Módulo acima dela passarem a marcados na mesma interação, sem recarregar | teste focado + smoke no app real |
| AC-check-14 | CAP-check-rollup, CAP-check-mark | Avançar, recuar ou mover uma linha no modo Estrutura preserva a marcação dela, e o estado derivado da nova linha-mãe é recalculado ao voltar para o modo Check. Avançar uma linha para baixo de uma folha marcada e depois recuá-la devolve a folha ao estado marcado que ela tinha (RULE-check-01, RULE-check-12) | teste focado |
| AC-check-15 | CAP-check-rollup, CAP-check-mark | Remover uma subárvore no modo Estrutura leva junto as marcações dela, e o progresso do NoteOn passa a refletir só as linhas que restaram. Criar uma linha nova não apaga a marcação de nenhuma linha que continuou existindo (RULE-check-12) | teste focado |
| AC-check-16 | CAP-check-progress | O NoteOn aberto em modo Check mostra "X de Y", em que Y conta as linhas sem nenhuma linha abaixo e com algum conteúdo, e X as que estão marcadas, e a linha derivada não entra na conta. O contador anda na mesma interação da marcação (RULE-check-04) | teste focado + smoke no app real |
| AC-check-17 | CAP-check-progress | O card do catálogo mostra o progresso de um NoteOn com ao menos uma linha marcada, ao lado da contagem de linhas que já existe. O card de um NoteOn sem nenhuma marcação continua idêntico ao de hoje (RULE-check-08) | teste focado + smoke no app real |
| AC-check-18 | CAP-check-progress | Marcar linhas e voltar ao catálogo mostra o progresso atualizado sem recarregar à mão, na mesma resposta única do catálogo que já traz os níveis de destaque | teste focado |
| AC-check-19 | CAP-check-cascade | Desmarcar uma linha que tem mais de uma linha marcada abaixo abre o modal do design system antes de escrever. Ele nomeia a linha, diz quantas marcações vão junto e avisa que marcar de novo marcará toda a subárvore. Cancelar não escreve nada e a caixa fica como estava. Marcar nunca abre modal (RULE-check-07) | teste focado + smoke no app real |
| AC-check-20 | CAP-check-mark | A caixa é um controle de verdade, alcançável e acionável pelo teclado, com nome acessível que inclui nível, número e título da linha. O estado parcial é anunciado como misto, não como marcado | teste focado |
| AC-check-21 | CAP-check-cascade | Num NoteOn no teto de 300 linhas, marcar o Módulo que carrega todos reflete na tela em menos de 200 ms. A gravação única desse mesmo caso já é coberta por AC-check-10 | medição manual registrada no QA |
| AC-check-28 | CAP-check-progress | Uma linha sem título, sem descrição e sem mídia não mostra caixa no modo Check e não entra no total do progresso. Preencher o título dela faz a caixa aparecer e o total subir; apagar a linha faz o total descer (RULE-check-14) | teste focado |
| AC-check-23 | CAP-check-mark | Depois que o servidor confirma a marcação, a linha na tela mostra o estado novo, sem a caixa voltar ao anterior e sem depender de recarregar. Vale para a linha marcada e para as da subárvore que a cascata alcançou (RULE-check-13) | teste focado + smoke no app real |
| AC-check-24 | CAP-check-mark | `GET /api/aioson-play` descreve o campo de marcação em todo endpoint de escrita que passar a aceitá-lo, e continua listando só endpoints que existem de verdade | teste focado |
| AC-check-25 | CAP-check-mark | O banco migra de forma aditiva sobre um `data/noteon.db` que já tem NoteOns e linhas: nenhum NoteOn e nenhuma linha é perdida, o texto, o nível, a descrição e a mídia continuam iguais, e toda linha existente nasce sem marcação | teste de persistência (vitest, migrando um banco na versão anterior) |
| AC-check-26 | CAP-check-mode | Enquanto o NoteOn carrega, o modo Check mostra o esqueleto de carregamento que já existe, sem caixa e sem contador. Nenhum "0 de 0" aparece antes de a estrutura chegar | teste focado |
| AC-check-27 | CAP-check-mode | No ponto de quebra que já existe no produto (`max-width: 900px` em `src/features/outline/outline.css` e `src/ui/chrome.css`), os controles de modo, as caixas e o contador continuam visíveis e acionáveis, sem rolagem horizontal | smoke visual registrado no QA |
| AC-check-22 | CAP-check-mode | Com `prefers-reduced-motion` ativo, a troca de modo e a mudança de estado da caixa acontecem sem animação, e nenhum estado deixa de ser visível por causa disso. As três aparências da caixa saem dos tokens de `src/ui/tokens.css` (RULE-check-10) | smoke visual registrado no QA |
