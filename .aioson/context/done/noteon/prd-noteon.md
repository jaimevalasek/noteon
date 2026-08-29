---
feature: noteon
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

# PRD — NoteOn

## Visão

O autor de curso decide a estrutura cedo e a perde no caminho: ela nasce num documento solto, vira lista no bloco de notas e chega na plataforma do curso já diferente do que foi pensado. NoteOn guarda a estrutura como estrutura.

Um NoteOn é um produto: o curso, com nome e capa opcional. Dentro dele mora uma árvore de três níveis, Módulo, Item e Subitem. Em cada linha o autor decide as três coisas que hoje não têm onde morar juntas: o peso visual daquela linha (h1, h2, h3, texto ou negrito), a descrição que ele não quer ver o tempo todo, e o vídeo de referência que abre por cima sem tirar ele da estrutura.

Esta entrega é de autoria. NoteOn não publica curso, não tem aluno e não tem tela de consumo.

## Problema e usuários

**Autor do curso (usuário único desta entrega).** Dono deste AIOSON Play. Monta vários cursos ao longo do tempo e precisa que a estrutura de cada um sobreviva entre sessões, com o material de apoio preso na linha certa em vez de numa pasta paralela.

O problema não é escrever texto. É que a decisão de hierarquia (isto é módulo, isto é aula, isto é detalhe da aula) e a decisão de peso visual (isto é título, isto é corpo) hoje moram em ferramentas que não guardam nenhuma das duas junto do conteúdo.

Não são usuários desta entrega: aluno, coautor, revisor e a plataforma de curso final.

## Feature Capability Map

| CAP | Promised outcome | Actor / trigger | Scope decision | Rationale |
|---|---|---|---|---|
| CAP-noteon-catalog | O autor vê todos os seus NoteOns numa tela, cria um novo pelo nome, dá ou não uma capa, abre, renomeia e exclui | Autor, ao abrir o app | required | É a "tela para criar os noteon" pedida; sem ela não existe porta de entrada |
| CAP-noteon-outline | Dentro de um NoteOn o autor escreve linhas em até três níveis (Módulo, Item, Subitem), muda o nível de uma linha levando junto o que está embaixo dela, reordena e remove | Autor, dentro de um NoteOn | required | É a estrutura do curso; o pedido nomeia módulo, item e subitem com teto de três níveis |
| CAP-noteon-style | Cada linha tem um estilo visível entre h1, h2, h3, texto e negrito; o estilo nasce do nível e o autor troca quando quer | Autor, na linha | required | Pedido direto, e escolher estilo sem ver o resultado aplicado não fecha a decisão |
| CAP-noteon-note | Uma linha pode ter descrição, que aparece ou some por um controle da própria linha | Autor, na linha | required | Pedido direto: descrição com mostrar/esconder |
| CAP-noteon-media | Uma linha pode guardar um link de mídia; abrir esse link abre um modal com o vídeo tocando em iframe, e um link que recusa iframe oferece saída para fora | Autor, na linha | required | Pedido direto (YouTube em iframe como media play), e a base já resolve o embed |
| CAP-noteon-reset | Abrir o app entrega só NoteOn: nenhuma tela, rota, tabela, nome de arquivo ou identificador do Clave sobra, e o Play instala e roda o app como NoteOn | Autor e AIOSON Play, ao instalar e abrir | required | Pedido explícito de remodelar a base e remover o que não serve |

## Source Coverage

Não há briefing aprovado para `noteon`, então não existem `PROM-*`. A fonte é a mensagem do usuário de 2026-08-26, mapeada aqui pedido a pedido com IDs `USR-*` para que nenhuma promessa suma.

| Pedido | Product decision | CAP / AC | Evidência ou justificativa |
|---|---|---|---|
| USR-noteon-01 — "sistema novo chamado NoteOn" | required | CAP-noteon-reset; AC-noteon-26, AC-noteon-27, AC-noteon-28 | O app inteiro passa a ser NoteOn, não um modo dentro do Clave |
| USR-noteon-02 — "tela para criar os noteon, tipo nome de produto" | required | CAP-noteon-catalog; AC-noteon-01, AC-noteon-02 | Catálogo por nome é a porta de entrada |
| USR-noteon-03 — "com ou sem opção de ter thumb" | required | CAP-noteon-catalog; AC-noteon-03, AC-noteon-04 | Capa opcional de verdade, com estado visível de ausência |
| USR-noteon-04 — "modulo com itens com subitens com até 3 níveis" | required | CAP-noteon-outline; AC-noteon-08, AC-noteon-09, AC-noteon-10 | Três níveis nomeados, com teto no terceiro |
| USR-noteon-05 — "texto normal, negrito, h1, h2, h3, etc." | required (parcial) | CAP-noteon-style; AC-noteon-15, AC-noteon-16, AC-noteon-18 | Conjunto fechado de cinco estilos entra; o "etc." (h4 em diante, itálico, listas, formatação no meio da frase) fica deferido em Fora de escopo, item 3 |
| USR-noteon-06 — "montar os meus cursos com os modulos, aulas" | required | CAP-noteon-outline; AC-noteon-08, AC-noteon-09 | A aula é o Item (nível 2). Os níveis ficam com nomes genéricos para servir cursos de formatos diferentes |
| USR-noteon-07 — "link modal com vídeo em iframe, tipo YouTube como media play" | required | CAP-noteon-media; AC-noteon-22, AC-noteon-23, AC-noteon-24 | `src/features/attachments/videoSource.ts` já resolve YouTube para embed e `AttachmentViewer.tsx` já toca em iframe |
| USR-noteon-08 — "de início é mais para criar o que vou colocar nos cursos" | required (como limite) | Fora de escopo, itens 1 e 2 | Trata a frase como fronteira: autoria entra, consumo e publicação não |
| USR-noteon-09 — "descrição com show/hide para mostrar ou esconder" | required | CAP-noteon-note; AC-noteon-19, AC-noteon-20, AC-noteon-21 | Controle na própria linha, sem tela extra |
| USR-noteon-10 — "mudar tudo, alterar nomes e estrutura, remover o que não precisa, usar como base" | required | CAP-noteon-reset; AC-noteon-26 a AC-noteon-31 | A remoção é entrega, não faxina opcional |

## Current System Fit

| CAP | Existing behavior / evidence | Fit decision | Required product delta |
|---|---|---|---|
| CAP-noteon-catalog | `src/features/rundowns/RundownListPage.tsx` e `RundownForm.tsx` listam, criam, renomeiam e excluem pauta por `server/src/routes/rundowns.ts` sobre a tabela `rundowns` (`server/src/db/schema.sql`), que tem título e data e nenhuma imagem | replace | Pauta sai e NoteOn entra com nome e capa opcional; `date` e `last_opened_at` saem. A capa segue a convenção que `Beat.imagePath` já usa em `shared/types.ts`: caminho relativo na pasta de mídia do app ou URL http(s), nunca caminho absoluto de máquina, e o envio reusa `server/src/services/mediaService.ts`, que já impõe lista de extensões com verificação de assinatura (magic bytes) e teto de 512 MB. A ordem da lista sai de `ORDER BY r.last_opened_at DESC` (`server/src/repositories/rundownRepository.ts:57`) e passa a ordenar por atualização mais recente, já que `last_opened_at` não sobrevive |
| CAP-noteon-outline | `shared/types.ts` define `Beat.depth` e `shared/validation/beat.ts` valida a árvore plana (`BEAT_MAX_DEPTH = 2`, primeira linha no nível 0, sem salto de mais de um nível); `src/features/board/BeatFields.tsx` já faz avançar, recuar, mover e remover com `normalizeDepths` levando a subárvore junto | extend | Preservar o modelo de lista plana com `depth` e `position`, onde o pai é a linha anterior mais próxima de nível menor, e promovê-lo à estrutura principal do NoteOn em vez de sub-lista de um bloco. O teto de 30 por bloco (`BEATS_MAX_PER_BLOCK`) sai e vira teto por NoteOn. Uma diferença deliberada de comportamento: hoje `BeatFields.tsx:293` remove só a linha e `normalizeDepths` sobe os filhos órfãos um nível; no NoteOn remover uma linha remove a subárvore inteira (AC-noteon-12), porque apagar um módulo e ver as aulas subirem para o topo da estrutura não é o resultado que o autor pediu |
| CAP-noteon-style | Nenhuma entidade do Clave carrega estilo. `src/features/guide/richText.tsx` só expande `<span class="termo">` e `<span class="tecla">` em texto constante do guia, e não é editor de texto | new | Estilo por linha, conjunto fechado, com padrão derivado do nível. A linha é desenhada no estilo escolhido enquanto está sendo editada, não numa tela de pré-visualização separada |
| CAP-noteon-note | `src/features/board/BeatFields.tsx` já esconde a linha de imagem do ponto atrás de um `+` por linha e mantém revelado o que tem conteúdo gravado (`openImages`, indexado por id de rascunho). Nenhuma entidade do domínio tem descrição | new | Descrição por linha com a mesma disciplina de revelação já provada no editor: conteúdo gravado nunca fica escondido por acidente, e esconder é diferente de apagar |
| CAP-noteon-media | `src/features/attachments/videoSource.ts` resolve YouTube (`/watch`, `youtu.be`, `/embed`, `/shorts`) para `youtube-nocookie.com/embed/{id}`, separa arquivo local de URL http(s), e `AttachmentViewer.tsx` já renderiza iframe para YouTube, `video` para arquivo e link externo para o resto, com erro nomeado quando falha. `src/ui/Modal.tsx` dá a concha com `Esc`, foco inicial e fundo clicável | reuse | Um link por linha, aberto por cima da estrutura no modal do design system. O anexo múltiplo do Clave não vem junto: a tabela `attachments`, os tipos `code`, `chat` e `file`, e a tomada de tela cheia (`fullscreen`) saem |
| CAP-noteon-reset | Rotas conhecidas em `src/core/router.ts` (`rundowns`, `board`, `stage`, `library`, `report`); telas em `src/features/{rundowns,board,stage,runs,report,library,guide}`; rotas de servidor em `server/src/routes/{rundowns,blocks,library,runs,attachments,preferences}.ts`; tabelas `rundowns`, `library_items`, `blocks`, `attachments`, `runs`, `run_steps`, `run_cuts`; nome do app em `manifest.json` (`slug: clave`), em `package.json`, em `data/clave.db` por `server/src/db/paths.ts`, no cabeçalho `x-clave-filename` de `server/src/routes/media.ts` e no vocabulário de `src/core/vocabulary.ts` | replace | O domínio de live inteiro sai. Ficam a concha de UI (`src/ui/`), o roteador por hash, o acesso a dados versionado por `PRAGMA user_version` (`server/src/db/`), a mídia (`server/src/routes/media.ts`) e o catálogo de API (`server/src/http/apiCatalog.ts`), agora descrevendo só as rotas do NoteOn |

## Escopo do MVP

1. Catálogo de NoteOns com nome, capa opcional, abrir, renomear e excluir.
2. Árvore de três níveis dentro do NoteOn: escrever, avançar, recuar, mover e remover, sempre levando a subárvore junto.
3. Estilo por linha entre h1, h2, h3, texto e negrito, desenhado na própria linha.
4. Descrição opcional por linha, com mostrar/esconder.
5. Um link de mídia por linha, abrindo em modal com iframe.
6. Repropósito completo da base para NoteOn, incluindo manifesto, catálogo de API e banco próprio.

O trabalho é gravado sozinho no banco local do app, sem botão de salvar, e sobrevive a fechar e reabrir.

## Fora de escopo

1. **Visão de aluno e consumo.** Não existe tela de leitura separada, progresso, marcação de concluído nem player de curso.
2. **Publicar ou exportar para a plataforma de curso.** Não há exportação, integração ou sincronização com nenhum destino externo.
3. **Formatação dentro da frase.** Negrito e títulos valem para a linha inteira. Não há negrito, itálico ou link no meio do texto, nem h4 em diante, nem listas.
4. **Vários autores, login e permissões.** Sem `aioson-auth`, sem perfis, sem compartilhamento.
5. **Busca, etiquetas, favoritos, duplicar NoteOn e modelos prontos.**
6. **Arrastar para reordenar.** Reordenar é por ação nomeada; o arraste fica para depois de a estrutura estar em uso.
7. **Mais de uma mídia por linha, e anexo de código, chat ou arquivo.**
8. **Migrar dados do Clave duplicado.** NoteOn começa vazio.
9. **Comportamento responsivo fora da janela do Play.** O alvo é o webview desktop do AIOSON Play. Largura de telefone e tablet fica sem critério de aceite nesta entrega, e isto é deferimento declarado, não esquecimento.
10. **Estado de acesso negado.** Sem login e sem perfis (item 4), não existe estado de permissão negada a especificar. Volta junto com `aioson-auth`, se voltar.

## Business Rules

| RULE | Statement | Kind | Applies to | Source | Provado por |
|---|---|---|---|---|---|
| RULE-noteon-01 | A primeira linha de um NoteOn está sempre no nível Módulo | invariant | CAP-noteon-outline | Regra herdada de `shared/validation/beat.ts`, onde o primeiro ponto é obrigatoriamente nível 0 | AC-noteon-08, AC-noteon-10 |
| RULE-noteon-02 | Nenhuma linha fica mais de um nível abaixo da linha anterior, porque isso descreveria um filho sem pai | invariant | CAP-noteon-outline | `shared/validation/beat.ts`, validação da árvore plana | AC-noteon-09, AC-noteon-10 |
| RULE-noteon-03 | O nível mais fundo é o terceiro (Subitem); não existe quarto nível | rule | CAP-noteon-outline | Pedido do usuário (USR-noteon-04); `BEAT_MAX_DEPTH = 2` na base | AC-noteon-09, AC-noteon-10 |
| RULE-noteon-04 | Nenhuma linha nasce h1, porque o h1 da tela é o nome do NoteOn (RULE-noteon-04) | rule | CAP-noteon-style | Decisão de produto neste PRD | AC-noteon-16 |
| RULE-noteon-05 | Trocar o nível de uma linha não reescreve estilo que o autor já escolheu à mão nela | rule | CAP-noteon-style | Decisão de produto neste PRD | AC-noteon-17 |
| RULE-noteon-06 | Esconder a descrição nunca altera nem apaga o conteúdo gravado; apagar é ação nomeada e separada | invariant | CAP-noteon-note | Padrão já provado em `src/features/board/BeatFields.tsx` para a imagem opt-in | AC-noteon-21 |
| RULE-noteon-07 | Toda exclusão que perde conteúdo passa pelo modal do design system, e `alert`, `confirm` e `prompt` nativos não participam de nenhuma confirmação. Remover uma linha vazia, sem filhos, sem descrição e sem link não perde conteúdo e por isso não confirma | rule | CAP-noteon-catalog, CAP-noteon-outline | `.aioson/rules/status-change-confirmation.md`; `src/ui/Modal.tsx`; a base já remove a linha direto em `src/features/board/BeatFields.tsx:293`, mas lá o modal do editor ainda podia ser cancelado, e com gravação automática (RULE-noteon-13) essa saída não existe mais | AC-noteon-05, AC-noteon-12, AC-noteon-38 |
| RULE-noteon-08 | Capa e mídia local só aceitam caminho relativo dentro da pasta de mídia do app ou URL http(s); caminho absoluto de máquina é recusado | invariant | CAP-noteon-catalog, CAP-noteon-media | Convenção de `Beat.imagePath` em `shared/types.ts`; `.aioson/rules/security-baseline.md` | AC-noteon-03, AC-noteon-25 |
| RULE-noteon-09 | Um NoteOn comporta no máximo 300 linhas | rule | CAP-noteon-outline | Decisão de produto neste PRD, aberta em Q5 | AC-noteon-14 |
| RULE-noteon-10 | Uma linha guarda no máximo um link de mídia | rule | CAP-noteon-media | Decisão de produto neste PRD; Fora de escopo, item 7 | AC-noteon-22 |
| RULE-noteon-11 | Toda porta lida vem de `process.env.PORT` ou `process.env.BACKEND_PORT`; nenhuma porta é fixa no código | rule | CAP-noteon-reset | `CLAUDE.md`, regra inviolável 1 da integração com o AIOSON Play | AC-noteon-28 |
| RULE-noteon-12 | NoteOn não lê nem migra o banco do Clave duplicado; sobe com banco próprio e vazio | invariant | CAP-noteon-reset | Decisão de produto neste PRD, assumida em Q4 | AC-noteon-30 |
| RULE-noteon-13 | O trabalho grava sozinho, sem botão de salvar. Enquanto a gravação não confirma a tela diz que está gravando, e falha de gravação é nomeada com a ação de repetir, sem limpar o que está na tela | rule | CAP-noteon-outline, CAP-noteon-style, CAP-noteon-note, CAP-noteon-media | Decisão de @sheldon na revisão: a base grava por botão (`src/features/board/BlockDrawer.tsx:135`), mas ali o editor é um modal com começo e fim; no NoteOn a edição acontece na própria linha, e perder a estrutura por fechar a janela é a pior falha possível deste produto | AC-noteon-32, AC-noteon-33 |
| RULE-noteon-14 | Título de linha aceita até 200 caracteres e descrição até 2000 | rule | CAP-noteon-outline, CAP-noteon-note | Segue os limites que a base já pratica: `BEAT_TEXT_MAX_LENGTH = 200`, `BLOCK_TITLE_MAX_LENGTH = 140`, `RUNDOWN_TITLE_MAX_LENGTH = 120` | AC-noteon-34 |

## Decision Branches

| BR | Condição | Comportamento esperado | AC |
|---|---|---|---|
| BR-noteon-01 | Nenhum NoteOn criado ainda | A tela inicial mostra o convite nomeando a ação de criar o primeiro, não uma área vazia nem tabela sem linhas | AC-noteon-01 |
| BR-noteon-02 | NoteOn sem capa, ou capa que falha ao carregar | A lista desenha um lugar neutro do mesmo tamanho da capa; nunca imagem quebrada | AC-noteon-04 |
| BR-noteon-03 | NoteOn recém-criado, ainda sem linhas | A estrutura mostra o convite para escrever o primeiro módulo | AC-noteon-07 |
| BR-noteon-04 | Linha sem descrição | Nenhum campo de descrição aparece até o autor pedir a descrição naquela linha | AC-noteon-19 |
| BR-noteon-05 | Linha com descrição gravada | O controle de mostrar/esconder aparece e a descrição começa escondida | AC-noteon-20 |
| BR-noteon-06 | Linha vazia, sem filhos, sem descrição e sem link | Remover tira a linha na hora, sem modal | AC-noteon-38 |
| BR-noteon-07 | Linha com filhos, ou com texto, descrição ou link | Remover passa pelo modal nomeando o alvo e quantas linhas vão junto, e remove a subárvore inteira ao confirmar | AC-noteon-12, AC-noteon-38 |
| BR-noteon-08 | Link de mídia é do YouTube (`/watch`, `youtu.be`, `/embed`, `/shorts`) | O modal toca em iframe de embed sem cookie de rastreio | AC-noteon-23 |
| BR-noteon-09 | Link de mídia não é do YouTube e o site aceita iframe | O modal abre o link em iframe | AC-noteon-24 |
| BR-noteon-10 | O site recusa exibir em iframe, ou a mídia não abre | A tela oferece abrir em nova janela, ou mostra erro nomeando a linha; nunca modal em branco | AC-noteon-24 |
| BR-noteon-11 | Estrutura enviada é inválida (primeira linha fora do nível 1, salto de mais de um nível, quarto nível) | O servidor recusa antes de qualquer escrita, nomeando a linha | AC-noteon-10 |
| BR-noteon-12 | NoteOn passaria de 300 linhas | A gravação é recusada com mensagem nomeando o teto | AC-noteon-14 |
| BR-noteon-13 | Nome de NoteOn vazio ou acima de 120 caracteres, título de linha acima de 200, descrição acima de 2000 | Recusa antes de gravar, com erro na própria linha do campo e `aria-invalid` | AC-noteon-02, AC-noteon-34 |
| BR-noteon-14 | Arquivo de capa com tipo não permitido, assinatura divergente da extensão, ou acima de 512 MB | Recusa nomeando o motivo | AC-noteon-03 |
| BR-noteon-15 | Leitura falha (lista ou NoteOn) | Aviso nomeando a ação, com opção de repetir | AC-noteon-33 |
| BR-noteon-16 | Gravação falha | Aviso nomeando a ação, sem apagar o que está na tela | AC-noteon-33 |
| BR-noteon-17 | Autor troca o nível de uma linha cujo estilo ele escolheu à mão | O estilo escolhido é preservado; só a linha sem escolha manual segue o estilo do nível | AC-noteon-16, AC-noteon-17 |
| BR-noteon-18 | Rota aponta para um NoteOn que não existe | Aviso nomeando o caso, em vez de tela em branco | AC-noteon-36 |
| BR-noteon-19 | `prefers-reduced-motion: reduce` está ativo | Modal de mídia e revelação da descrição acontecem sem animação | AC-noteon-31 |

## Fluxos

**Criar e abrir um NoteOn.** O autor abre o app e vê seus NoteOns. Sem nenhum, a tela convida a criar o primeiro pelo nome. Ele escreve o nome, o NoteOn aparece na lista e abre. Nome vazio ou acima do teto não grava: o erro aparece na própria linha do campo, nomeando o que falta, e o foco continua lá.

**Montar a estrutura.** Dentro do NoteOn o autor escreve a primeira linha, que nasce Módulo. A linha seguinte nasce irmã da anterior, no mesmo nível, para quem está escrevendo uma sequência não ter de corrigir cada linha. Avançar desce um nível até Subitem e leva junto tudo que está embaixo; recuar sobe do mesmo jeito. Uma estrutura impossível (linha sem pai, salto de dois níveis, quarto nível) não chega a gravar: o servidor recusa nomeando a linha.

**Escolher o peso da linha.** Cada linha nasce com o estilo do seu nível: Módulo em h2, Item em h3, Subitem em texto. O nome do NoteOn é o h1 da tela, então nenhuma linha nasce h1. Trocar o estilo muda só o desenho daquela linha e não mexe no nível. Trocar o nível de uma linha que já teve estilo escolhido à mão respeita a escolha.

**Guardar a descrição.** Linha sem descrição não mostra campo nenhum. O autor pede a descrição naquela linha e o campo aparece. Com descrição gravada, a linha passa a mostrar o controle de mostrar/esconder, e a descrição começa escondida para a estrutura continuar legível de cima a baixo. Esconder não apaga: apagar é uma ação nomeada e separada.

**Prender a mídia.** O autor cola um link na linha e a linha passa a mostrar o acesso à mídia. Abrir traz o modal por cima da estrutura, com o YouTube tocando em iframe de embed. `Esc` ou clique fora fecha e devolve o autor exatamente onde estava. Link que o site recusa exibir em iframe não vira modal em branco: a tela oferece abrir fora. Link que não abre vira erro nomeando a linha.

**Excluir.** Excluir um NoteOn, ou uma linha com filhos, passa pelo modal do design system, que nomeia o alvo e diz quantas linhas vão junto. `Esc` cancela sem excluir. Nenhum diálogo nativo do browser participa.

## Métricas de sucesso

- O autor termina a estrutura completa de um curso (módulos, itens e subitens, com descrições e mídias) sem sair do app e sem apoio de outra ferramenta.
- Reabrir o app depois de fechado traz todos os NoteOns e todas as linhas exatamente como foram deixados.
- Nenhuma tela, rota ou string do Clave é alcançável no app entregue.
- O Play instala o app por dev-link e o webview renderiza com badge verde.

## Prototype contract

- status: none
- feature: noteon
- prototype: none
- manifest: none
- binding interactions: nenhuma
- approved deviations: não se aplica
- baseline: o comportamento atual do repositório, inspecionado nos caminhos citados em Current System Fit
- identity: none

**Referências históricas excluídas.** Encontradas na busca e deliberadamente não vinculadas, por pertencerem a outra feature:

| Caminho | Dono / estado |
|---|---|
| `.aioson/briefings/clave/prototype.html` | `clave` / approved |
| `.aioson/briefings/clave/prototype-manifest.md` | `clave` / approved |
| `.aioson/briefings/clave/review.html` | `clave` / approved |
| `.aioson/briefings/clave/identity.md` | `clave` / feature-owned |

Nenhuma delas governa `noteon`, mesmo com a feature `clave` presente neste repositório.

## Identidade visual

NoteOn tem superfície visível e **não tem autoridade visual resolvida**: não existe protótipo próprio (`prototype: none`) nem registro de identidade vinculável (`identity: none`, e `.aioson/context/identity.md` não existe). Isto fica registrado como lacuna de produto declarada, não como padrão neutro.

Rota decidida na revisão de @sheldon, fechando Q1: **origem intent-first ancorada no design system que já está neste repositório** (`src/ui/tokens.css`, `src/ui/fonts.css`, `src/ui/motion.css`, `src/ui/Modal.tsx`), que é comportamento atual do código e não artefato de outra feature. Anti-objetivos declarados para essa origem: nada de vocabulário, cor de estado ou metáfora de live (Palco, Bancada, AO AR, fio de ouro do gate). O peso tipográfico segue o sistema de quatro pesos registrado em `.aioson/learnings/gotchas/peso-tipografico-vira-textura.md`, porque negrito como padrão passa nos gates visuais e ainda assim deixa a tela pesada, e aqui negrito é escolha de conteúdo do autor.

Alternativa que o autor pode acionar a qualquer momento antes do DEV do visual, sem invalidar este PRD: rodar `/briefing` para `noteon` e gerar protótipo e identidade próprios. Isso troca `prototype_status` e `identity_status` para `current` e exige nova revisão desta seção.

O que a identidade vincula quando resolvida: escala tipográfica dos cinco estilos, densidade e recuo dos três níveis, e o desenho do estado sem capa.

## Perguntas em aberto

| # | Pergunta | Estado | Padrão aplicado se ninguém responder |
|---|---|---|---|
| Q1 | Qual rota de origem visual: intent-first sobre o design system já presente, ou `/briefing` com protótipo próprio de `noteon`? | resolvido por @sheldon, não bloqueante | Intent-first sobre `src/ui/`, com os anti-objetivos declarados em Identidade visual. O design system já está no repositório e é comportamento atual, não artefato de outra feature; `/briefing` continua disponível se o autor quiser protótipo próprio antes do DEV |
| Q2 | Como o conteúdo sai do NoteOn para a plataforma de curso? | não bloqueante | Nenhuma saída no MVP. Copiar como Markdown é o primeiro candidato quando a pergunta voltar |
| Q3 | Os níveis se chamam Módulo, Item e Subitem, ou Módulo, Aula e Tópico? | não bloqueante | Módulo, Item e Subitem, por servirem cursos de formatos diferentes; a aula ocupa o Item |
| Q4 | O projeto Clave original continua no diretório próprio dele, fora desta cópia? | não bloqueante | Sim. `data/clave.db`, `data/clave.db-wal` e `data/clave.db.bak` deste repositório são cópia descartável e não serão migrados |
| Q5 | O teto de 300 linhas por NoteOn cabe no maior curso que você monta? | não bloqueante | 300 linhas, com mensagem nomeando o teto ao ultrapassar |

## Acceptance Criteria

| AC | CAP | Observable behavior | Evidence |
|---|---|---|---|
| AC-noteon-01 | CAP-noteon-catalog | A tela inicial lista os NoteOns pelo nome, com a capa quando existe, ordenados da atualização mais recente para a mais antiga. Sem nenhum NoteOn ela mostra um convite nomeando a ação de criar o primeiro, não uma área vazia | teste de API (vitest) + e2e (playwright) |
| AC-noteon-02 | CAP-noteon-catalog | Criar ou renomear um NoteOn exige nome de 1 a 120 caracteres. Nome vazio ou acima do teto é recusado antes de gravar, com erro na própria linha do campo e `aria-invalid` no input | teste de validação (vitest) + e2e (playwright) |
| AC-noteon-03 | CAP-noteon-catalog | A capa é opcional e aceita arquivo enviado para a pasta de mídia do app ou URL http(s). Caminho absoluto de máquina é recusado, e arquivo de tipo não permitido, com assinatura que não bate com a extensão, ou acima de 512 MB é recusado nomeando o motivo (RULE-noteon-08) | teste de API (vitest) |
| AC-noteon-04 | CAP-noteon-catalog | NoteOn sem capa aparece com um lugar neutro do mesmo tamanho da capa, e capa que falha ao carregar cai no mesmo lugar neutro. A lista nunca mostra imagem quebrada | smoke visual no Play |
| AC-noteon-05 | CAP-noteon-catalog | Excluir um NoteOn passa pelo modal do design system nomeando o NoteOn e a consequência, remove todas as linhas dele, e `Esc` cancela sem excluir. Nenhum `confirm` nativo participa (RULE-noteon-07) | teste e2e (playwright) |
| AC-noteon-06 | CAP-noteon-catalog | Fechar e reabrir o app traz a lista, as linhas, os estilos, as descrições e os links como foram deixados | teste de persistência (vitest) |
| AC-noteon-07 | CAP-noteon-outline | NoteOn recém-criado mostra um convite para escrever o primeiro módulo, não uma área vazia | teste e2e (playwright) |
| AC-noteon-08 | CAP-noteon-outline | A primeira linha do NoteOn é sempre Módulo, e uma linha nova nasce irmã da última escrita, no mesmo nível (RULE-noteon-01) | teste de validação (vitest) + e2e (playwright) |
| AC-noteon-09 | CAP-noteon-outline | Avançar uma linha desce um nível até o teto de três (Módulo, Item, Subitem) e leva junto tudo que está abaixo dela; recuar sobe do mesmo jeito, mantendo os filhos um nível abaixo (RULE-noteon-02, RULE-noteon-03) | teste unitário da normalização (vitest) + e2e (playwright) |
| AC-noteon-10 | CAP-noteon-outline | O servidor recusa estrutura inválida antes de qualquer escrita, nomeando a linha: primeira linha fora do nível 1, salto de mais de um nível, ou nível acima do terceiro (RULE-noteon-01, RULE-noteon-02, RULE-noteon-03) | teste de API (vitest) |
| AC-noteon-11 | CAP-noteon-outline | Mover uma linha para cima ou para baixo leva a subárvore inteira e preserva a ordem de leitura | teste unitário (vitest) + e2e (playwright) |
| AC-noteon-12 | CAP-noteon-outline | Remover uma linha com filhos abre o modal nomeando quantas linhas vão junto, e remove a subárvore inteira ao confirmar; `Esc` cancela sem remover (RULE-noteon-07) | teste e2e (playwright) |
| AC-noteon-13 | CAP-noteon-outline | Cada linha expõe o próprio nível para leitor de tela, além do recuo visual | teste e2e (playwright), lendo o nível anunciado no DOM real |
| AC-noteon-14 | CAP-noteon-outline | Um NoteOn comporta até 300 linhas. Acima disso a gravação é recusada com mensagem nomeando o teto (RULE-noteon-09) | teste de API (vitest) |
| AC-noteon-15 | CAP-noteon-style | Cada linha tem exatamente um estilo entre h1, h2, h3, texto e negrito, e é desenhada nesse estilo enquanto está sendo editada, sem tela de pré-visualização separada | teste e2e (playwright) |
| AC-noteon-16 | CAP-noteon-style | O estilo padrão vem do nível: Módulo nasce h2, Item nasce h3, Subitem nasce texto. Nenhuma linha nasce h1, porque o h1 da tela é o nome do NoteOn (RULE-noteon-04) | teste unitário (vitest) |
| AC-noteon-17 | CAP-noteon-style | Trocar o estilo não muda o nível, e trocar o nível não reescreve estilo que o autor já escolheu à mão naquela linha (RULE-noteon-05) | teste unitário (vitest) + e2e (playwright) |
| AC-noteon-18 | CAP-noteon-style | Os cinco estilos são visivelmente distintos entre si na tela, e a distinção não depende só do peso da fonte | smoke visual no Play |
| AC-noteon-19 | CAP-noteon-note | Linha sem descrição não mostra campo de descrição. O campo aparece depois que o autor pede a descrição naquela linha | teste e2e (playwright) |
| AC-noteon-20 | CAP-noteon-note | Linha com descrição gravada mostra o controle de mostrar/esconder, a descrição começa escondida, e o controle nomeia a ação em vez de usar só um ícone | teste e2e (playwright) |
| AC-noteon-21 | CAP-noteon-note | Esconder e mostrar a descrição não altera o conteúdo gravado. Apagar a descrição é ação nomeada e distinta de escondê-la (RULE-noteon-06) | teste de API (vitest) + e2e (playwright) |
| AC-noteon-22 | CAP-noteon-media | Uma linha guarda no máximo um link de mídia, e com o link preenchido a linha mostra o acesso à mídia (RULE-noteon-10) | teste de API (vitest) |
| AC-noteon-23 | CAP-noteon-media | Abrir a mídia abre o modal do design system por cima da estrutura. Link do YouTube nas formas `/watch`, `youtu.be`, `/embed` e `/shorts` toca em iframe de embed sem cookie de rastreio | teste unitário de resolução de origem (vitest) + e2e (playwright) |
| AC-noteon-24 | CAP-noteon-media | `Esc` ou clique fora fecha o modal e devolve o autor à mesma posição na estrutura. Link que o site recusa exibir em iframe oferece abrir em nova janela, e mídia que não abre vira erro nomeando a linha, nunca modal em branco | e2e (playwright) + smoke visual no Play |
| AC-noteon-25 | CAP-noteon-media | Link inválido é recusado ao gravar, com erro na própria linha (RULE-noteon-08) | teste de validação (vitest) |
| AC-noteon-26 | CAP-noteon-reset | Nenhuma rota, tela ou tabela do Clave responde no app. Os hashes antigos `#/rundowns`, `#/board`, `#/stage`, `#/library` e `#/report` não abrem tela nenhuma | teste de rota (vitest) + e2e (playwright) |
| AC-noteon-27 | CAP-noteon-reset | Nenhum identificador de código, rota, tabela, cabeçalho HTTP ou nome de arquivo de banco carrega o domínio de live (`Rundown`, `Block`, `Beat`, `Run`, `RunStep`, `LibraryItem`, `Attachment`, `clave`), e os identificadores novos continuam em inglês. Nenhuma string de interface cita Clave nem o vocabulário de live (Pauta, Bloco, Ponto, Resgate, Palco, Bancada, Acervo, AO AR) | teste de varredura de vocabulário (vitest) |
| AC-noteon-28 | CAP-noteon-reset | `manifest.json` declara `slug: noteon`, nome NoteOn, e as duas portas por `port_env`; toda leitura de porta vem de `process.env.PORT` ou `process.env.BACKEND_PORT`, sem porta fixa no código (RULE-noteon-11) | teste de plataforma (vitest) + smoke de dev-link no Play |
| AC-noteon-29 | CAP-noteon-reset | `GET /api/aioson-play` lista exatamente as rotas registradas no Express, sem entrada inventada nem rota escondida | teste de plataforma (vitest, comparando catálogo e rotas registradas) |
| AC-noteon-30 | CAP-noteon-reset | NoteOn sobe com banco próprio e vazio, sem ler nem migrar o banco duplicado do Clave, e a primeira abertura não mostra erro de banco (RULE-noteon-12) | teste de persistência (vitest) + smoke no Play |
| AC-noteon-31 | CAP-noteon-reset | Com `prefers-reduced-motion: reduce`, abrir e fechar o modal de mídia e revelar a descrição acontecem sem animação | smoke visual no Play, contra `src/ui/motion.css` |
| AC-noteon-32 | CAP-noteon-outline | Escrever uma linha, mudar o nível, mover, trocar o estilo, editar a descrição ou o link grava sozinho, sem botão de salvar. Enquanto a gravação não confirma, a tela mostra que está gravando (RULE-noteon-13) | teste e2e (playwright) |
| AC-noteon-33 | CAP-noteon-catalog | Falha ao carregar mostra o aviso nomeando a ação com opção de repetir, e falha ao gravar mostra o aviso nomeando a ação sem apagar o que está na tela (RULE-noteon-13) | teste de API (vitest) + teste e2e (playwright) |
| AC-noteon-34 | CAP-noteon-outline | Título de linha acima de 200 caracteres e descrição acima de 2000 são recusados antes de gravar, nomeando a linha e o limite (RULE-noteon-14) | teste de validação (vitest) |
| AC-noteon-35 | CAP-noteon-catalog | Enquanto a lista ou o NoteOn ainda não chegaram, a tela mostra o esqueleto de carregamento, não área vazia nem salto de layout quando o conteúdo chega | teste e2e (playwright) |
| AC-noteon-36 | CAP-noteon-catalog | Abrir um NoteOn da lista leva à estrutura dele e voltar traz a lista; recarregar o app na rota de um NoteOn reabre aquele NoteOn, e rota de NoteOn que não existe mostra aviso nomeando o caso em vez de tela em branco | teste e2e (playwright) |
| AC-noteon-37 | CAP-noteon-outline | Um NoteOn no teto de 300 linhas rola e aceita edição de uma linha sem congelar a tela | smoke de desempenho no Play, com NoteOn de 300 linhas |
| AC-noteon-38 | CAP-noteon-outline | Remover uma linha vazia, sem filhos, sem descrição e sem link tira a linha na hora, sem modal. Qualquer linha com filhos, texto, descrição ou link passa pelo modal antes de sumir (RULE-noteon-07) | teste e2e (playwright) |
