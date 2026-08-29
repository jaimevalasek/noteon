---
feature: highlight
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

# PRD — Destaque no catálogo de NoteOns

## Visão

O catálogo hoje trata todo NoteOn igual: a lista abre pela atualização mais
recente, e o curso que o autor está lançando esta semana desce para o meio da
lista assim que ele mexe em outro. Quem monta vários cursos ao mesmo tempo perde
de vista quais são os que importam agora.

Destaque devolve essa hierarquia ao autor. Ele marca um NoteOn como **destaque**
ou **super destaque**, a lista passa a abrir por essa ordem, e cada nível carrega
um rótulo e uma cor que o próprio autor define — para a lista dizer, de relance,
o que está no topo da prioridade dele e por quê.

Esta entrega é de organização do catálogo. Não muda nada dentro do NoteOn.

## Problema e usuários

**Autor do curso (usuário único, o mesmo de `noteon`).** Dono deste AIOSON Play.
Mantém vários NoteOns vivos ao mesmo tempo, em estágios diferentes: um em
gravação, dois em roteiro, quatro parados.

O problema não é achar um NoteOn — a lista é curta e o nome está lá. É que a
**ordem por atualização é uma ordem de trabalho recente, não de prioridade**. Ela
responde "onde eu mexi por último", e o autor precisa de "o que é importante".
São perguntas diferentes, e hoje só a primeira tem resposta na tela.

Não são usuários desta entrega: aluno, coautor, revisor.

## Feature Capability Map

| CAP | Promised outcome | Actor / trigger | Scope decision | Rationale |
|---|---|---|---|---|
| CAP-highlight-mark | O autor marca um NoteOn como destaque ou super destaque pela própria lista, e tira a marca do mesmo jeito | Autor, na linha do catálogo | required | É o pedido base: "opção para destacar, dois níveis" |
| CAP-highlight-order | A lista abre com os super destaques em cima, os destaques no meio e o resto embaixo, e dentro de cada faixa continua a atualização mais recente primeiro | Autor, ao abrir o catálogo | required | O autor escolheu esta ordem entre três opções; substitui a ordem fixa de hoje |
| CAP-highlight-label | Cada nível tem um rótulo padrão que o autor renomeia uma vez e vale para todos, e um NoteOn pode sobrescrever com rótulo próprio | Autor, na configuração dos níveis ou na linha do catálogo | required | Pedido direto, com a decisão "os dois" tomada pelo autor |
| CAP-highlight-color | Cada nível tem uma cor de uma paleta fechada do sistema, e ela pinta o NoteOn daquele nível na lista | Autor, na configuração dos níveis | required | Pedido direto ("uma cor de forma que fica legal de ver"), com a decisão "por nível, paleta fechada" |

## Source Coverage

Não há briefing aprovado para `highlight`, então não existem `PROM-*`. A fonte é
a mensagem do autor de 2026-08-27, mais as três decisões que ele tomou em seguida
sobre alternativas que mudavam o modelo de dados. Mapa pedido a pedido:

| Pedido | Product decision | CAP / AC | Evidência ou justificativa |
|---|---|---|---|
| USR-highlight-01 — "colocar opção para destacar, dois níveis para destacado e super destacado" | required | CAP-highlight-mark; AC-highlight-01, AC-highlight-02, AC-highlight-03 | Conjunto fechado de três estados: normal, destaque, super destaque |
| USR-highlight-02 — "poder colocar o nome dos destaques… imagine que eu super destaquei e quero mudar o rótulo daquele destaque" | required | CAP-highlight-label; AC-highlight-06 a AC-highlight-10 | O autor escolheu **"os dois"**: rótulo padrão por nível, sobrescrita por NoteOn |
| USR-highlight-03 — "ter opção de ordenar e mudar de posição, já daria para ordenar por super destaques, destaques e normal" | required (parcial) | CAP-highlight-order; AC-highlight-04, AC-highlight-05 | O autor escolheu **"por destaque, depois atualização"**, cujo enunciado diz "você muda a posição mudando o destaque; nada para arrastar". A posição manual fica em Fora de escopo, item 1, por decisão dele |
| USR-highlight-04 — "um modo quem sabe de adicionar uma cor de forma que fica legal de ver" | required | CAP-highlight-color; AC-highlight-11 a AC-highlight-13 | O "quem sabe" foi resolvido: o autor escolheu **cor por nível, paleta fechada** |

## Current System Fit

| CAP | Existing behavior / evidence | Fit decision | Required product delta |
|---|---|---|---|
| CAP-highlight-mark | `server/src/db/schema.sql` cria `noteons` com `id`, `title`, `cover_path`, `created_at`, `updated_at` e nada mais; `src/features/noteons/NoteOnListPage.tsx` dá a cada linha as ações Abrir, Renomear e Apagar, e `NoteOnForm.tsx` edita nome e capa pelo modal do design system | extend | O NoteOn passa a carregar um nível de destaque. A marcação é ação nomeada na própria linha, junto das que já existem — não entra escondida no formulário de renomear, porque marcar é operação de um clique e renomear é de formulário |
| CAP-highlight-order | `server/src/repositories/noteonRepository.ts:41` ordena por `ORDER BY n.updated_at DESC`, e `touchNoteOn` traz o NoteOn ao topo a cada linha escrita. A feature `noteon`, fechada no Gate D, fixou isso em **AC-noteon-01**: "ordenados da atualização mais recente para a mais antiga" | replace | A ordem passa a ser nível de destaque decrescente e, dentro de cada faixa, atualização mais recente. **Isto revisa AC-noteon-01** — ver Revisão de critério aprovado |
| CAP-highlight-label | Nada no produto guarda rótulo configurável. A disciplina mais próxima é RULE-noteon-06 em `src/features/outline/LineDescription.tsx`: esconder nunca apaga o conteúdo gravado, e apagar é ação nomeada e separada | new | Rótulo padrão por nível, guardado uma vez, mais sobrescrita opcional por NoteOn. A mesma disciplina vale: tirar o destaque não apaga o rótulo próprio |
| CAP-highlight-color | `src/ui/tokens.css` define uma paleta fechada quente-escura — `--ouro` (#e8ba52), `--ok` (#6ec6a2), `--perigo`/`--erro` (#e25d5d), `--fumaca` (#8f8674), `--giz` (#f5f1e8) — sem azul nem violeta. o mapa de cor por tipo do domínio anterior (`git show 72a229f:src/ui/typeColors.ts`) foi retirado no reset e não tem sucessor | new | Cor por nível, escolhida de um conjunto fechado que nasce dos tokens do app. A cor do perigo fica fora: ela já significa exclusão em todo modal do produto, e reusá-la para prioridade tornaria as duas ilegíveis |

## Revisão de critério aprovado

**AC-noteon-01 (feature `noteon`, fechada no Gate D em 2026-08-27) é revisado por
esta entrega.** O critério original diz:

> "A tela inicial lista os NoteOns pelo nome, com a capa quando existe,
> **ordenados da atualização mais recente para a mais antiga**. Sem nenhum NoteOn
> ela mostra um convite nomeando a ação de criar o primeiro, não uma área vazia."

A metade da ordenação passa a valer só **dentro de cada faixa de destaque**. Todo
o resto do critério continua exatamente como está: nome, capa, convite quando
vazia. AC-highlight-04 carrega a regra nova e cita esta revisão.

Um catálogo sem nenhum destaque continua se comportando como antes — a ordem por
atualização é o caso de todos no nível normal —, então nenhum comportamento
verificado no Gate D de `noteon` deixa de valer sem substituto.

## Escopo do MVP

1. Marcar e desmarcar um NoteOn como destaque ou super destaque, pela lista.
2. A lista ordenada por nível de destaque e, dentro da faixa, por atualização.
3. Rótulo padrão de cada nível, renomeável, valendo para todos os NoteOns dele.
4. Rótulo próprio por NoteOn, que sobrescreve o padrão do nível.
5. Cor por nível, escolhida de uma paleta fechada, pintando a linha na lista.

Tudo grava sozinho no banco local, sem botão de salvar, e sobrevive a fechar e
reabrir — a mesma disciplina de RULE-noteon-13.

## Fora de escopo

1. **Posição manual e arrastar para reordenar.** O autor escolheu a ordem por
   destaque justamente para não ter posição para manter. Deferimento declarado,
   não esquecimento.
2. **Mais de dois níveis de destaque.** O conjunto é fechado em três estados.
3. **Cor por NoteOn.** A cor pertence ao nível; um NoteOn não escolhe a dele.
4. **Cor livre.** Não há seletor de cor arbitrária nem entrada de hexadecimal.
5. **Filtrar ou buscar a lista por destaque.** O destaque ordena e pinta; não
   esconde nada.
6. **Destaque dentro da estrutura do NoteOn.** As linhas — Módulo, Item, Subitem
   — não ganham destaque nesta entrega. O estilo por linha já resolve o peso lá.
7. **Ícone, emoji ou imagem no destaque.** O sinal é cor mais rótulo em texto.
8. **Histórico de quando um NoteOn foi destacado.**

## Business Rules

| RULE | Statement | Kind | Applies to | Source | Provado por |
|---|---|---|---|---|---|
| RULE-highlight-01 | Um NoteOn está em exatamente um de três estados: normal, destaque ou super destaque. Não existe quarto estado | invariant | CAP-highlight-mark | Pedido do autor (USR-highlight-01) | AC-highlight-01, AC-highlight-03 |
| RULE-highlight-02 | A lista é ordenada por nível de destaque decrescente e, dentro de cada faixa, pela atualização mais recente. Não há posição manual | rule | CAP-highlight-order | Decisão do autor entre três opções, 2026-08-27 | AC-highlight-04, AC-highlight-05 |
| RULE-highlight-03 | O rótulo do nível vale para todo NoteOn daquele nível que não tenha rótulo próprio. Rótulo próprio de um NoteOn nunca afeta outro | invariant | CAP-highlight-label | Decisão do autor: "os dois" | AC-highlight-06, AC-highlight-08 |
| RULE-highlight-04 | O rótulo padrão do nível é obrigatório e tem de 1 a 24 caracteres: um nível nunca fica sem rótulo. O rótulo próprio do NoteOn é opcional; quando existe, obedece ao mesmo teto de 24, e quando está vazio significa "usa o padrão do nível", nunca "sem rótulo" | rule | CAP-highlight-label | Os dois campos têm cardinalidade diferente e por isso validam diferente. O teto de 24 segue a escala já praticada no app, onde o nome do NoteOn vai a 120 e o título de linha a 200; o rótulo é etiqueta e precisa caber na linha ao lado do nome | AC-highlight-07, AC-highlight-09 |
| RULE-highlight-05 | Tirar o destaque de um NoteOn não apaga o rótulo próprio dele: o rótulo volta se ele for destacado de novo. Apagar o rótulo é ação nomeada e separada | invariant | CAP-highlight-label | Mesma disciplina de RULE-noteon-06, já provada em `src/features/outline/LineDescription.tsx`: esconder nunca é apagar | AC-highlight-10 |
| RULE-highlight-06 | A cor do nível sai de um conjunto fechado. Não há cor livre, e a cor do perigo (`--perigo`) não entra no conjunto | rule | CAP-highlight-color | `src/ui/tokens.css`; `--perigo` já significa exclusão em todo modal do produto | AC-highlight-11, AC-highlight-12 |
| RULE-highlight-07 | O nível normal não tem rótulo nem cor: ele é a ausência de destaque, não um terceiro destaque | invariant | CAP-highlight-mark, CAP-highlight-color | Decisão de produto neste PRD | AC-highlight-02, AC-highlight-13 |
| RULE-highlight-08 | Marcar, desmarcar, renomear rótulo e trocar cor gravam sozinho, sem botão de salvar, e a tela diz quando está gravando | rule | CAP-highlight-mark, CAP-highlight-label, CAP-highlight-color | RULE-noteon-13, já valendo em todo o produto | AC-highlight-14 |

## Decision Branches

| BR | Condição | Comportamento esperado | AC |
|---|---|---|---|
| BR-highlight-01 | Nenhum NoteOn destacado | A lista se comporta como hoje: atualização mais recente primeiro, sem nenhuma faixa de cor na tela | AC-highlight-05 |
| BR-highlight-02 | Dois NoteOns no mesmo nível de destaque | Desempata pela atualização mais recente | AC-highlight-04 |
| BR-highlight-03 | NoteOn destacado sem rótulo próprio | Mostra o rótulo padrão do nível | AC-highlight-06 |
| BR-highlight-04 | NoteOn destacado com rótulo próprio | Mostra o rótulo próprio; o padrão do nível não aparece nele | AC-highlight-08 |
| BR-highlight-05 | Autor renomeia o rótulo de um nível | Todo NoteOn daquele nível sem rótulo próprio passa a mostrar o nome novo, na hora | AC-highlight-06 |
| BR-highlight-06 | Autor tira o destaque de um NoteOn que tinha rótulo próprio | O NoteOn volta para o normal, sem rótulo e sem cor; o texto do rótulo próprio continua gravado e reaparece se ele for destacado de novo | AC-highlight-10 |
| BR-highlight-07 | Rótulo vazio ou acima de 24 caracteres | Recusa antes de gravar, com erro na própria linha do campo e `aria-invalid` no input | AC-highlight-07, AC-highlight-09 |
| BR-highlight-08 | Autor troca a cor de um nível | Todo NoteOn daquele nível muda de cor na hora | AC-highlight-12 |
| BR-highlight-09 | Falha ao gravar a marcação, o rótulo ou a cor | Aviso nomeando a ação, sem desfazer o que está na tela e sem perder o texto digitado | AC-highlight-14 |
| BR-highlight-10 | `prefers-reduced-motion: reduce` ativo | A mudança de faixa na lista acontece sem animação | AC-highlight-15 |
| BR-highlight-11 | A configuração dos níveis ainda não chegou, ou falhou ao carregar | Esqueleto enquanto carrega; na falha, aviso nomeando a ação com opção de repetir. Campo em branco nunca aparece, porque pareceria rótulo apagado | AC-highlight-17 |
| BR-highlight-12 | A lista e a configuração dos níveis chegam em momentos diferentes | A lista só pinta quando já sabe faixa, cor e rótulo: nenhum NoteOn aparece sem destaque e se recoloca depois | AC-highlight-18 |

## Fluxos

**Destacar.** O autor abre o catálogo e, na linha do NoteOn, escolhe o nível de
destaque por uma ação nomeada, ao lado de Abrir, Renomear e Apagar. O NoteOn
sobe para a faixa dele na hora, com a cor e o rótulo do nível. Escolher "normal"
tira a marca e ele volta para a faixa de baixo.

**Ordenar.** A lista abre sozinha na ordem certa: super destaques, destaques,
normais, e dentro de cada faixa o mais recente primeiro. Não há controle de
ordenação para configurar e não há nada para arrastar — a posição é consequência
do destaque, e é assim que o autor a muda.

**Nomear o destaque.** O autor abre a configuração dos níveis e renomeia
"Super destaque" e "Destaque" para o que fizer sentido no trabalho dele. O nome
novo aparece em todos os NoteOns daqueles níveis. Quando um NoteOn específico
precisa dizer outra coisa, o autor escreve um rótulo próprio nele, que vence o
padrão só ali.

**Escolher a cor.** Na mesma configuração, cada nível recebe uma cor de um
conjunto fechado. A lista repinta na hora. Não há campo de cor livre: o conjunto
existe para a tela continuar legível sobre o fundo escuro do app.

**Desmarcar sem perder.** Tirar o destaque devolve o NoteOn ao normal, sem cor e
sem rótulo. O texto do rótulo próprio não some: ele volta se o NoteOn for
destacado de novo. Apagar esse texto é ação nomeada e separada de desmarcar.

## Métricas de sucesso

- O autor abre o app e o NoteOn em que ele precisa trabalhar hoje está entre os
  primeiros da lista, sem ele ter mexido nele por último.
- Renomear o rótulo de um nível troca o nome em todos os NoteOns daquele nível
  numa ação só.
- Um catálogo sem nenhum destaque continua exatamente como era antes desta
  entrega.

## Prototype contract

- status: none
- feature: highlight
- prototype: none
- manifest: none
- binding interactions: nenhuma
- approved deviations: não se aplica
- baseline: o comportamento atual do repositório, inspecionado nos caminhos
  citados em Current System Fit
- identity: none

**Referências históricas excluídas.** Encontradas na busca e deliberadamente não
vinculadas, por pertencerem a outra feature:

| Caminho | Dono / estado |
|---|---|
| `.aioson/briefings/clave/prototype.html` | `clave` / approved |
| `.aioson/briefings/clave/prototype-manifest.md` | `clave` / approved |
| `.aioson/briefings/clave/review.html` | `clave` / approved |
| `.aioson/briefings/clave/identity.md` | `clave` / feature-owned |

Nenhuma governa `highlight`. A feature `noteon`, encerrada e arquivada em
`.aioson/context/done/noteon/`, também não tem protótipo próprio: ela declarou
`prototype_status: none` e foi verificada contra o comportamento do repositório.

## Identidade visual

`highlight` tem superfície visível e **não tem autoridade visual resolvida**:
`identity: none`, e `.aioson/context/identity.md` não existe. Lacuna de produto
declarada, não padrão neutro.

A rota é a mesma que `noteon` seguiu e que já está provada no repositório:
**intent-first ancorada no design system deste projeto** (`src/ui/tokens.css`,
`src/ui/fonts.css`, `src/ui/motion.css`). O que a identidade vincularia, quando
resolvida: o conjunto fechado de cores de destaque, o desenho do rótulo na linha
e o peso da faixa em relação ao nome do NoteOn.

Anti-objetivos declarados para esta origem: nada de reusar `--perigo` como cor de
prioridade (RULE-highlight-06); nada de vocabulário ou metáfora do domínio de
live; e o negrito continua sendo escolha de conteúdo, não textura de destaque —
o sistema de quatro pesos de
`.aioson/learnings/gotchas/peso-tipografico-vira-textura.md` vale aqui.

## Perguntas em aberto

| # | Pergunta | Estado | Padrão aplicado se ninguém responder |
|---|---|---|---|
| Q1 | Quantas cores tem o conjunto fechado, e quais? | não bloqueante | Um conjunto pequeno derivado dos tokens do app, com contraste conferido sobre `--tinta`, e `--perigo` fora. O número exato é decisão de implementação dentro dessa restrição |
| Q2 | A configuração dos níveis mora numa tela própria ou num modal a partir do catálogo? | não bloqueante | Modal do design system aberto do próprio catálogo, como criar e renomear já fazem. O app não tem tela de configurações e esta entrega não é motivo para criar uma |
| Q3 | O rótulo próprio de um NoteOn é editado onde? | não bloqueante | No mesmo lugar em que o nível é escolhido, para marcar e nomear serem um gesto só |
| Q4 | Um catálogo grande precisa de rolagem por faixa ou cabeçalho de seção? | não bloqueante | Não nesta entrega. A cor e o rótulo já separam as faixas visualmente, e a lista do autor é curta |

## Acceptance Criteria

| AC | CAP | Observable behavior | Evidence |
|---|---|---|---|
| AC-highlight-01 | CAP-highlight-mark | Cada NoteOn da lista expõe uma ação nomeada para escolher o nível entre normal, destaque e super destaque, ao lado de Abrir, Renomear e Apagar. Escolher um nível move o NoteOn para a faixa dele na hora, sem recarregar a página, e a escolha sobrevive a fechar e reabrir o app | teste de API (vitest) + e2e (playwright) |
| AC-highlight-02 | CAP-highlight-mark | NoteOn no nível normal não mostra rótulo nem cor de destaque: a linha dele fica como era antes desta entrega (RULE-highlight-07) | teste e2e (playwright) |
| AC-highlight-03 | CAP-highlight-mark | O servidor recusa qualquer nível fora dos três, antes de gravar, nomeando o campo (RULE-highlight-01) | teste de API (vitest) |
| AC-highlight-04 | CAP-highlight-order | A lista vem com os super destaques primeiro, os destaques depois e os normais por último; dentro de cada faixa, a atualização mais recente vem antes (RULE-highlight-02). **Revisa a metade de ordenação de AC-noteon-01** | teste de API (vitest) + e2e (playwright) |
| AC-highlight-05 | CAP-highlight-order | Com nenhum NoteOn destacado, a lista tem exatamente a ordem que tinha antes desta entrega: atualização mais recente primeiro | teste de API (vitest) |
| AC-highlight-06 | CAP-highlight-label | Cada nível tem um rótulo padrão editável. Renomear o rótulo de um nível troca o texto em todos os NoteOns daquele nível que não têm rótulo próprio, sem recarregar a página (RULE-highlight-03) | teste de API (vitest) + e2e (playwright) |
| AC-highlight-07 | CAP-highlight-label | Rótulo de nível vazio ou acima de 24 caracteres é recusado antes de gravar, com erro na própria linha do campo e `aria-invalid` no input (RULE-highlight-04) | teste de validação (vitest) + e2e (playwright) |
| AC-highlight-08 | CAP-highlight-label | Um NoteOn com rótulo próprio mostra o rótulo dele, e nenhum outro NoteOn do mesmo nível é afetado (RULE-highlight-03) | teste de API (vitest) + e2e (playwright) |
| AC-highlight-09 | CAP-highlight-label | Rótulo próprio acima de 24 caracteres é recusado antes de gravar. Rótulo próprio vazio faz o NoteOn voltar ao padrão do nível, e não a "sem rótulo" (RULE-highlight-04) | teste de validação (vitest) |
| AC-highlight-10 | CAP-highlight-label | Tirar o destaque de um NoteOn que tinha rótulo próprio devolve a linha ao estado normal, e destacá-lo de novo traz o mesmo rótulo de volta. Apagar o rótulo é ação nomeada e distinta de desmarcar (RULE-highlight-05) | teste de API (vitest) + e2e (playwright) |
| AC-highlight-11 | CAP-highlight-color | Cada nível tem uma cor escolhida de um conjunto fechado oferecido na tela. Não existe campo de cor livre nem entrada de hexadecimal, a cor do perigo não está no conjunto, e o servidor recusa por conta própria qualquer cor fora do conjunto, nomeando o campo (RULE-highlight-06) | teste de API (vitest) + e2e (playwright) |
| AC-highlight-12 | CAP-highlight-color | Trocar a cor de um nível repinta todos os NoteOns daquele nível na lista, sem recarregar a página | teste e2e (playwright) |
| AC-highlight-13 | CAP-highlight-color | As duas cores de destaque são distinguíveis entre si e do estado normal sobre o fundo do app, e a distinção não depende só da cor: o rótulo em texto acompanha sempre (RULE-highlight-07) | teste e2e (playwright), lendo o rótulo no DOM real + smoke visual no Play |
| AC-highlight-14 | CAP-highlight-mark, CAP-highlight-label, CAP-highlight-color | Marcar, desmarcar, renomear rótulo e trocar cor gravam sozinho, sem botão de salvar; a tela mostra que está gravando, e falha de gravação é nomeada sem desfazer o que está na tela (RULE-highlight-08) | teste e2e (playwright, com a rota de escrita abortada) |
| AC-highlight-15 | CAP-highlight-order | Com `prefers-reduced-motion: reduce`, o NoteOn que muda de faixa aparece na posição nova sem animação | teste e2e (playwright, com contexto em `reducedMotion`) |
| AC-highlight-16 | CAP-highlight-mark, CAP-highlight-label, CAP-highlight-color | O banco migra de forma aditiva sobre um `data/noteon.db` que já tem NoteOns: nenhum NoteOn existente é perdido, todos nascem no nível normal, e os dois níveis nascem com cor padrão e com os rótulos "Super destaque" e "Destaque" | teste de persistência (vitest, migrando um banco na versão anterior) |
| AC-highlight-17 | CAP-highlight-label, CAP-highlight-color | Enquanto a configuração dos níveis não chegou, a tela mostra o esqueleto de carregamento, não área vazia. Falha ao carregá-la mostra o aviso nomeando a ação com opção de repetir, em vez de campos em branco que pareceriam rótulo apagado | teste e2e (playwright, com a rota de leitura abortada) |
| AC-highlight-18 | CAP-highlight-order, CAP-highlight-color | A lista chega com faixa, cor e rótulo já aplicados: nenhum NoteOn aparece primeiro sem destaque e pula de posição ou de cor depois, e não há salto de layout quando a configuração dos níveis chega | teste e2e (playwright) |
