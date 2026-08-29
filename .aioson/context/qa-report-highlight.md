---
feature: highlight
verdict: pass
verified_at: 2026-08-27T21:07:01.654Z
production_entry: "PORT=5312 BACKEND_PORT=3412 AIOSON_APP_DIR=C:/dev/playapps/aioson-noteon AIOSON_APP_SLUG=noteon pnpm dev → http://127.0.0.1:5312/ (webview do Play em dev-link)"
---

# QA Report — highlight

## Veredito e achados bloqueantes

**PASS.** Os 19 critérios de aceite passam no app real, pelo caminho de produção,
sobre o `data/noteon.db` do dono. Nenhum achado bloqueante em aberto.

Este é o segundo ciclo. O primeiro fechou em FAIL com três bloqueantes; todos
foram corrigidos pelo `@dev` e reverificados aqui com evidência nova — as mesmas
sondagens que falhavam antes, agora verdes.

| # | Achado do ciclo 1 | Estado | Evidência da reverificação |
|---|---|---|---|
| Q-01 | A tela dizia que a gravação dos níveis foi recusada e metade já tinha ido para o disco | **Corrigido** | `PATCH /highlight-tiers/:level` virou `PUT /highlight-tiers`, que valida a lista inteira antes de escrever e grava em `db.transaction`. Sondagem viva: `PUT` com o nível 1 inválido → 422 e os níveis no disco **idênticos** aos de antes. Na tela (`qa-evidence/repro-partial-write.spec.ts`), depois de recusar e cancelar, recarregar mostra `"Super destaque"` — o valor original |
| Q-02 | `PATCH .../highlight` sem `highlightLabel` apagava o rótulo próprio gravado | **Corrigido** | `validateHighlight` passou a checar presença (`'highlightLabel' in input`), e `updateHighlight` monta o `UPDATE` só com as colunas presentes. Sondagem viva: `{highlight:1}` sobre um NoteOn com `"Regravar aula 3"` mantém o rótulo; `{highlight:1,highlightLabel:""}` continua voltando ao padrão do nível |
| Q-03 | `highlight: null` era aceito com 200 e virava nível 0 | **Corrigido** | Presença e tipo conferidos antes da conversão. Sondagem viva: `null`, `undefined`, campo ausente, corpo vazio e `"2"` → todos **422 `highlight`**, e o destaque e o rótulo gravados seguem intactos |

O conselho não bloqueante do ciclo 1 também foi fechado: o erro do formulário
não adivinha mais o campo. A recusa nomeia `tiers.{index}.label`, o índice diz
qual nível pintar, e o e2e prova que `aria-invalid` cai no nível 1 e **não** no 2.

A causa raiz de Q-02 e Q-03 era uma só — ler valor onde se devia checar presença
— e o conserto seguiu o padrão que o projeto já tinha em `validateNodePatch`.
O buraco que deixou os três passarem verdes era de teste: nenhum caso cobria
campo ausente ou nulo, só valores errados. Entraram 5 casos de API e 2 e2e
exatamente aí.

## CAP/AC evidence table

| CAP | AC | Result | Evidence |
|---|---|---|---|
| CAP-highlight-mark | AC-highlight-01 | PASS | Smoke de produção (`qa-evidence/highlight-smoke.spec.ts`) contra o `pnpm dev` no ar: escolher "super destaque" leva o NoteOn ao topo sem recarregar, e a escolha sobrevive ao reload. e2e `highlight.spec.ts:37` |
| CAP-highlight-mark | AC-highlight-02 | PASS | e2e `highlight.spec.ts:57`: linha normal tem `data-highlight="0"` e nenhuma `marca-destaque`. Confirmado no smoke com os NoteOns do dono no nível normal |
| CAP-highlight-mark | AC-highlight-03 | PASS | `qa-evidence/boundary-probe.mjs` no servidor vivo: `3`, `-1`, `1.5`, `"dois"`, `"2"`, `null` e o corpo sem o campo → **todos 422 `highlight`**, e o estado gravado segue intacto depois de cada recusa. `tests/api/highlight.test.ts` cobre os mesmos casos |
| CAP-highlight-order | AC-highlight-04 | PASS | Servidor vivo: faixas em ordem decrescente `[2,2,2,1,1,0]`, e `updated_at` intocado ao marcar (`2026-08-27T21:03:47.658Z` antes e depois) |
| CAP-highlight-order | AC-highlight-05 | PASS | Servidor vivo: dentro da faixa normal as datas saem em ordem decrescente. `tests/e2e/noteons.spec.ts:28` (AC-noteon-01) segue verde sem mudança |
| CAP-highlight-label | AC-highlight-06 | PASS | Servidor vivo: renomear o nível 2 devolve `padrao=""` e `proprio="So meu"` — nenhuma linha de `noteons` foi tocada. e2e `highlight.spec.ts:137` prova os dois NoteOns trocando de rótulo sem recarregar |
| CAP-highlight-label | AC-highlight-07 | PASS | Servidor vivo: rótulo de nível vazio → 422 `tiers.1.label`; acima de 24 → 422 `tiers.1.label`. e2e `highlight.spec.ts:165` prova `aria-invalid` e o erro na própria linha do campo, com o modal aberto |
| CAP-highlight-label | AC-highlight-08 | PASS | Servidor vivo e e2e `highlight.spec.ts:201`: o rótulo próprio aparece só na linha dele, e o vizinho no mesmo nível continua com o padrão |
| CAP-highlight-label | AC-highlight-09 | PASS | `tests/api/highlight.test.ts`: 24 caracteres aceito, 25 → 422 `highlightLabel`, e o vazio aceito como "volta ao padrão do nível" |
| CAP-highlight-label | AC-highlight-10 | PASS | Servidor vivo: `PATCH {highlight:1}` sobre um NoteOn com `"Regravar aula 3"` **mantém** o rótulo. e2e `highlight.spec.ts:201` (tirar o destaque guarda o texto, destacar de novo o traz) e `highlight.spec.ts:292` (trocar o nível pela lista não apaga). Apagar segue sendo ação nomeada e distinta |
| CAP-highlight-color | AC-highlight-11 | PASS | Servidor vivo: `danger`, `perigo`, `#e25d5d`, `GOLD` e `""` → 422 `tiers.1.color`. e2e `highlight.spec.ts:179` prova cinco cores nomeadas e nenhum `input[type=color]` na tela |
| CAP-highlight-color | AC-highlight-12 | PASS | e2e `highlight.spec.ts:179`: trocar a cor do nível repinta a linha (`data-color` de `gold` para `lilac`) sem recarregar. Confirmado no smoke, com a lista repintando em verde |
| CAP-highlight-color | AC-highlight-13 | PASS | e2e `highlight.spec.ts:66`: o rótulo vem em texto, com opacidade efetiva `> 0.5` com o ponteiro afastado. `noteons.css` distingue os níveis por largura do filete, fundo e preenchimento da pílula, além da cor |
| CAP-highlight-mark, CAP-highlight-label, CAP-highlight-color | AC-highlight-14 | PASS | Marcação: e2e `highlight.spec.ts:102` (faixa nomeando "destacar o NoteOn", lista intacta). Níveis: sondagem viva mostra `PUT` recusado deixando o disco **idêntico**, e e2e `highlight.spec.ts:266` prova que recusar o nível 1 não grava o 2, com o erro caindo no campo certo |
| CAP-highlight-order | AC-highlight-15 | PASS | e2e `highlight.spec.ts:116` com contexto em `reducedMotion`: `animationDuration` e `transitionDuration` da linha ≤ 0.001s |
| CAP-highlight-mark, CAP-highlight-label, CAP-highlight-color | AC-highlight-16 | PASS | `tests/api/persistence.test.ts` migra um banco criado na versão 1 com NoteOns: nada se perde, todos nascem normais, capa preservada, níveis semeados. Confirmado no banco **real** do dono: `data/noteon.db` em `schema v3` com "Curso Aioson Play" e "Curso Desenvolvimento de Sites Com IA" intactos |
| CAP-highlight-label, CAP-highlight-color | AC-highlight-17 | PASS | e2e `highlight.spec.ts:232`: com a leitura do catálogo abortada, a tela mostra o aviso nomeando a ação com "Tentar de novo" e a configuração não é alcançável; depois do retry, os campos abrem preenchidos, nunca em branco |
| CAP-highlight-order, CAP-highlight-color | AC-highlight-18 | PASS | e2e `highlight.spec.ts:88`: depois do reload a linha já vem com `data-highlight`, `data-color` e a marca visível. `GET /api/noteons` devolve `{ noteons, tiers }` numa resposta, então não existe instante sem destaque |

Cobertura executada: **19 PASS / 0 FAIL em 19 ACs; 4 de 4 capacidades inteiras.**

## Commands executed and results

- `aioson prototype:check . --feature=highlight --strict`: `not_applicable`, identidade `none`
- `aioson rules:check . --changed`: **RULES=OK** — 0 violações
- `aioson ac:test-audit . --feature=highlight --strict`: **PASS** — 19/19 cobertos, 0 fracos
- `pnpm test`: **PASS** (exit 0) — **144/144**
- `pnpm test:e2e`: **PASS** (exit 0) — **74/74** em Chromium, sobre `pnpm dev` real
- `pnpm build`: **PASS** (exit 0)
- `pnpm exec tsx scripts/migrate-check.mjs`: **PASS** — `schema v3, tabelas: noteons, outline_nodes, highlight_tiers`
- `node scripts/smoke-boot.mjs`: **PASS** — 13 rotas no catálogo
- `node .aioson/context/features/highlight/qa-evidence/boundary-probe.mjs`: **24/24 PASS** — inclui as três reproduções que falhavam no ciclo 1
- `pnpm exec playwright test --config=.aioson/context/features/highlight/qa-evidence/smoke.config.ts`: **2/2** — smoke de produção e a reprodução dirigida de Q-01 na tela

## Production-path smoke

- Entry: `PORT=5312 BACKEND_PORT=3412 AIOSON_APP_DIR=C:/dev/playapps/aioson-noteon AIOSON_APP_SLUG=noteon pnpm dev`, depois `http://127.0.0.1:5312/` — as mesmas variáveis que o AIOSON Play injeta no dev-link, sobre o banco real do dono.
- Trigger: o autor abre o catálogo, cria dois NoteOns, marca o primeiro como super destaque e o segundo como destaque, abre "Níveis de destaque", renomeia o nível 2 e troca a cor dele, escreve um rótulo próprio no primeiro, recarrega e apaga os descartáveis. Em seguida, mexe nos dois níveis de uma vez errando o segundo, e cancela.
- Real boundary: `POST /api/noteons`, `PATCH /api/noteons/:id/highlight` e `PUT /api/highlight-tiers` no Express real, gravando por `better-sqlite3` em `C:\dev\playapps\aioson-noteon\data\noteon.db` (schema v3), com a escrita dos níveis dentro de `db.transaction`.
- State change: o NoteOn marcado subiu de faixa na resposta da própria escrita; renomear o nível alcançou os dois NoteOns daquele nível sem tocar em linha nenhuma de `noteons`; o rótulo próprio ficou só na linha dele e sobreviveu à troca de nível. Depois da recusa cancelada, o disco seguiu com `{"level":2,"label":"Super destaque","color":"gold"}` — nada de meia gravação.
- Visible result: `qa-evidence/shots/catalogo-destaque.png` mostra o filete colorido à esquerda, a pílula `REGRAVAR AULA 3` preenchida no super destaque, `DESTAQUE` contornada no nível 1, e as linhas normais sem marca. `qa-evidence/shots/repro-escrita-parcial.png` mostra o modal com o erro no nível 1 e o nível 2 intocado.

## Fidelidade ao protótipo e desvios aprovados

Não se aplica. `prototype_status: none` no PRD e no plano, confirmado por
`aioson prototype:check . --feature=highlight --strict` → `not_applicable`. A
verificação foi feita contra PRD, plano, repositório e comportamento de produção.

## Resolução do vínculo de protótipo

- **Dono/caminho corrente:** nenhum. `prototype: null`, `prototype_status: none`,
  `identity: none`, `prototype_feature: null`.
- **Referências históricas excluídas:** `.aioson/briefings/clave/prototype.html`,
  `prototype-manifest.md`, `review.html` e `identity.md` — todas de dono `clave`.
  A feature `noteon`, encerrada e arquivada em `.aioson/context/done/noteon/`,
  também não tem protótipo próprio.

## Evidência dos controles de engenharia e recuperação

| Controle | Verificação executada | Resultado | Recuperação |
|---|---|---|---|
| compatibility / migração sobre dados | `migrate-check` + `tests/api/persistence.test.ts` + o banco real do dono | PASS — v1→v3 sem perder NoteOn, capa nem linha | **Exercitada:** `backupBeforeMigrating` gravou `data/noteon.db.bak` antes de aplicar; o arquivo está no disco |
| validation (SEC-SBD-01) | 24 sondagens no servidor vivo | PASS — nível, rótulo e cor recusados nomeando o campo, **inclusive campo ausente e nulo**, e nada é escrito na recusa | A recusa é anterior à escrita em todos os casos; confirmado lendo o estado depois de cada 422 |
| regressão de ordenação | `tests/api/highlight.test.ts` + `tests/e2e/noteons.spec.ts` intacto + sondagem viva | PASS — catálogo sem destaque mantém a ordem por `updated_at`; AC-noteon-01 segue verde | Reverter a cláusula `ORDER BY`; nenhum dado muda |
| ownership de dado do catálogo | Sondagem viva: renomear o nível com um NoteOn de rótulo próprio ao lado | PASS — o servidor não copia rótulo de nível para dentro de linha nenhuma | Nenhum dado é copiado, não há o que desfazer |
| atomicidade da escrita dos níveis | Sondagem viva e e2e `highlight.spec.ts:266` | PASS — `PUT` recusado deixa o disco idêntico; validação da lista inteira antes de qualquer escrita, dentro de `db.transaction` | A transação desfaz sozinha; não há estado meio gravado para recuperar |
| falha de escrita / retry | e2e `highlight.spec.ts:102` e `:266` | PASS — a marcação nomeia a ação e preserva a tela; a gravação dos níveis mantém o modal aberto com o erro no campo certo | Corrigir o campo e gravar de novo reenvia a lista inteira |
| salto de layout na chegada | e2e `highlight.spec.ts:88` | PASS — `GET /api/noteons` traz `{ noteons, tiers }` numa resposta | Não altera estado persistente |
| acessibilidade | e2e `highlight.spec.ts:66,165,266` | PASS — rótulo em texto sempre junto da cor, opacidade efetiva > 0.5 sem hover, `aria-invalid` no campo certo, cada cor nomeada em texto | Não altera estado persistente |
| movimento | e2e `highlight.spec.ts:116` com `reducedMotion` | PASS — sem animação nem transição | Não altera estado persistente |

## Notas de regressão e segurança

- Sem findings de `@pentester`: `.aioson/context/security-findings-highlight.json`
  não existe. Nada a adjudicar.
- Sondagens próprias no servidor real, todas recusadas: nível fora do conjunto,
  nível ausente ou nulo, nível como texto, cor fora do conjunto (inclusive a do
  perigo e um hexadecimal cru), nível 0 na lista de configuráveis, lista de
  níveis incompleta ou com nível repetido, e NoteOn inexistente.
- A migração 3 repara bancos que migraram com os nomes de cor em pt-BR. O banco
  real do dono está em `schema v3` com cores em inglês, e
  `tests/api/persistence.test.ts` reconstrói o estado antigo e prova a tradução.
- O contrato de `PATCH /noteons/:id/highlight` publicado por
  `GET /api/aioson-play` agora descreve o comportamento real: `highlightLabel`
  ausente mantém o rótulo gravado, vazio volta ao padrão do nível.
- **Estado do dono observado, não alterado:** o NoteOn "Curso Aioson Play" segue
  com `highlight: 2` e sem rótulo próprio. Continua sem dar para atribuir se foi
  o dono testando ou resíduo de execução minha, e reverter destruiria uma escolha
  dele se tiver sido dele. Um clique no seletor da linha devolve para "Sem
  destaque".

## Conselho, não bloqueio

- **Estado global nos testes e2e.** `tests/e2e/highlight.spec.ts` usa
  `restoreTiers` porque os níveis são globais e a suíte roda contra um banco só.
  Funciona e ficou mais simples com a escrita única, mas segue criando
  dependência de ordem entre casos. Se a suíte crescer, vale isolar os níveis
  por teste.
- **Classes CSS em português.** As classes novas desta entrega
  (`highlight-badge`, `highlight-picker`, `highlight-colors`, `highlight-tier`)
  nasceram em inglês, como o plano pedia — mas elas convivem com
  `.linha-noteon`, `.nome`, `.acoes` e os `data-testid` em pt-BR, herdados. O
  desvio consciente registrado no dossiê de `noteon` continua valendo e continua
  precisando de decisão do dono para virar um passe único.
