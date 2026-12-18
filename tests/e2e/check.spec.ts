import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createNoteOn, goToCatalog, seedOutline } from './helpers';
import type { SeedLine } from './helpers';

/**
 * O modo Check no app real: trocar de leitura, marcar o que já foi feito, e a
 * marcação continuar lá amanhã — sem sair do NoteOn e sem editar a estrutura.
 */

/** Um Módulo, dois Itens e dois Subitens no primeiro Item. */
const COURSE: SeedLine[] = [
  { title: 'Fundamentos', depth: 0 },
  { title: 'O que é', depth: 1 },
  { title: 'Definição', depth: 2 },
  { title: 'Exemplo', depth: 2 },
  { title: 'Instalação', depth: 1 }
];

/** Cria um NoteOn com estrutura e o deixa aberto no modo pedido. */
async function openCourse(page: Page, title: string, lines = COURSE): Promise<string> {
  const id = await createNoteOn(page, title);
  await seedOutline(page, id, lines);
  await page.reload();
  await expect(page.getByTestId('noteon-estrutura')).toBeVisible();
  return id;
}

async function enterCheck(page: Page) {
  await page.getByTestId('modo-check').click();
  await expect(page.getByTestId('modo-check')).toHaveAttribute('aria-pressed', 'true');
}

/** Espera a fila de gravação esvaziar antes de conferir o disco. */
async function waitSaved(page: Page) {
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado');
}

/** A lista como o modo Check a mostra: `nível:título`, com `*` na marcada. */
async function shape(page: Page): Promise<string[]> {
  await expect(page.getByTestId('lista-check')).toBeVisible();
  return page.locator('.linha-check').evaluateAll((rows) =>
    rows.map((row) => {
      const level = row.getAttribute('data-level');
      const title = row.querySelector('.titulo-check')?.textContent ?? '';
      const marked = row.querySelector('[role="checkbox"]')?.getAttribute('aria-checked');
      return `${level}:${title}${marked === 'true' ? '*' : ''}`;
    })
  );
}

test('AC-check-01 — o NoteOn aberto mostra os dois modos e abre em Estrutura', async ({ page }) => {
  await openCourse(page, 'Check: dois modos no cabeçalho');

  const modes = page.getByTestId('modos-noteon');
  await expect(modes).toBeVisible();
  await expect(modes).toHaveAttribute('aria-label', 'Modo de leitura deste NoteOn');
  await expect(page.getByTestId('modo-outline')).toHaveText('Estrutura');
  await expect(page.getByTestId('modo-check')).toHaveText('Check');

  // Quem nunca esteve em Check abre para escrever, exatamente como hoje.
  await expect(page.getByTestId('modo-outline')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('modo-check')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.lista-estrutura')).toBeVisible();
});

test('AC-check-02 — trocar de modo não recarrega e não altera a estrutura', async ({ page }) => {
  await openCourse(page, 'Check: troca sem recarregar');

  // Marcar a página: um reload apagaria esta flag.
  await page.evaluate(() => {
    (window as unknown as { __semRecarregar?: boolean }).__semRecarregar = true;
  });

  await enterCheck(page);
  expect(
    await page.evaluate(() => (window as unknown as { __semRecarregar?: boolean }).__semRecarregar)
  ).toBe(true);

  // A mesma ordem, o mesmo recuo e a mesma numeração nos dois modos.
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:O que é',
    '2:Definição',
    '2:Exemplo',
    '1:Instalação'
  ]);
  await expect(page.getByTestId('check-linha-3')).toHaveAttribute('data-level', '2');
  await expect(page.getByTestId('check-linha-3').locator('.numero-linha')).toHaveText('1.1');

  await page.getByTestId('modo-outline').click();
  await expect(page.locator('.linha-estrutura')).toHaveCount(5);
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-level', '2');
});

test('AC-check-03 — o NoteOn reabre no modo em que foi deixado', async ({ page }) => {
  const first = await openCourse(page, 'Check: reabre em Check');
  const second = await openCourse(page, 'Check: continua em Estrutura', [{ title: 'Só um Módulo', depth: 0 }]);

  await page.goto(`/#/noteon/${first}`);
  await enterCheck(page);
  await waitSaved(page);

  // Fechar e reabrir: o modo é do NoteOn, não da sessão.
  await page.reload();
  await expect(page.getByTestId('modo-check')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('lista-check')).toBeVisible();

  // E o modo de um NoteOn não contamina o do vizinho.
  await page.goto(`/#/noteon/${second}`);
  await expect(page.getByTestId('modo-outline')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.lista-estrutura')).toBeVisible();
});

test('AC-check-04 — o modo Check não mostra controle de estrutura nem campo editável', async ({
  page
}) => {
  await openCourse(page, 'Check: somente leitura');
  await enterCheck(page);

  // Nenhum campo: o título é texto.
  await expect(page.locator('input.titulo-linha')).toHaveCount(0);
  await expect(page.locator('textarea')).toHaveCount(0);
  await expect(page.getByTestId('check-linha-1').locator('.titulo-check')).toHaveText(
    'Fundamentos'
  );

  // Nenhum controle de estrutura, nem o de escrever a próxima linha.
  for (const control of [
    'nova-linha',
    'adicionar-abaixo-1',
    'avancar-2',
    'recuar-2',
    'subir-2',
    'descer-2',
    'remover-1',
    'pedir-descricao-1',
    'pedir-midia-1'
  ]) {
    await expect(page.getByTestId(control), control).toHaveCount(0);
  }
  await expect(page.getByTestId('estilo-1')).toHaveCount(0);
});

test('AC-check-05 — a linha continua mostrando número, recuo, descrição e mídia', async ({
  page
}) => {
  await openCourse(page, 'Check: conteúdo continua legível', [
    { title: 'Fundamentos', depth: 0 },
    {
      title: 'O que é',
      depth: 1,
      description: 'O que o aluno já precisa saber',
      mediaUrl: 'https://youtu.be/abc123'
    }
  ]);
  await enterCheck(page);

  const line = page.getByTestId('check-linha-2');
  await expect(line.locator('.numero-linha')).toHaveText('1');
  await expect(line.locator('.descricao-check')).toHaveText('O que o aluno já precisa saber');

  // O botão de assistir abre o mesmo modal de hoje.
  await page.getByTestId('check-abrir-midia-2').click();
  await expect(page.getByTestId('quadro-midia')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('quadro-midia')).toHaveCount(0);
});

test('AC-check-06 — NoteOn sem linha nenhuma aponta para o modo Estrutura', async ({ page }) => {
  await createNoteOn(page, 'Check: estrutura em branco');
  await enterCheck(page);

  const empty = page.getByTestId('estado-vazio-check');
  await expect(empty).toBeVisible();
  await expect(page.locator('[role="checkbox"]')).toHaveCount(0);
  await expect(page.getByTestId('progresso-check')).toHaveCount(0);

  await page.getByTestId('ir-para-estrutura').click();
  await expect(page.getByTestId('modo-outline')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('estado-vazio-estrutura')).toBeVisible();
});

test('AC-check-07/23 — marcar e desmarcar grava sozinho e sobrevive a recarregar', async ({
  page
}) => {
  await openCourse(page, 'Check: marca uma linha');
  await enterCheck(page);

  // Nenhum botão de salvar: a marcação grava sozinha.
  await expect(page.getByRole('button', { name: 'Salvar' })).toHaveCount(0);

  await page.getByTestId('check-caixa-3').click();
  // AC-check-23: a linha mostra o estado novo, sem esperar recarregar.
  await expect(page.getByTestId('check-caixa-3')).toHaveAttribute('aria-checked', 'true');
  await waitSaved(page);

  await page.reload();
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:O que é',
    '2:Definição*',
    '2:Exemplo',
    '1:Instalação'
  ]);

  await page.getByTestId('check-caixa-3').click();
  await expect(page.getByTestId('check-caixa-3')).toHaveAttribute('aria-checked', 'false');
  await waitSaved(page);

  await page.reload();
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:O que é',
    '2:Definição',
    '2:Exemplo',
    '1:Instalação'
  ]);
});

test('AC-check-28 — a linha em branco não mostra caixa; escrever o título a traz', async ({
  page
}) => {
  const id = await openCourse(page, 'Check: linha em branco', [
    { title: 'Fundamentos', depth: 0 },
    { title: 'O que é', depth: 1 },
    { title: '', depth: 1 }
  ]);
  await enterCheck(page);

  await expect(page.getByTestId('check-caixa-2')).toBeVisible();
  await expect(page.getByTestId('check-caixa-3')).toHaveCount(0);

  // Preencher o título dela no modo Estrutura faz a caixa aparecer.
  await page.getByTestId('modo-outline').click();
  await page.getByTestId('linha-3').locator('.titulo-linha').fill('Aula que faltava');
  await waitSaved(page);

  await page.goto(`/#/noteon/${id}`);
  await enterCheck(page);
  await expect(page.getByTestId('check-caixa-3')).toBeVisible();
});

test('AC-check-20 — a caixa é alcançável e acionável pelo teclado, com nome que a nomeia', async ({
  page
}) => {
  await openCourse(page, 'Check: caixa pelo teclado');
  await enterCheck(page);

  const box = page.getByTestId('check-caixa-3');
  await expect(box).toHaveAttribute('role', 'checkbox');
  await expect(box).toHaveAttribute('aria-label', 'Marcar o Subitem 1.1: Definição');

  // Alcançada por Tab e acionada pela barra de espaço, como todo botão.
  await box.focus();
  await expect(box).toBeFocused();
  await page.keyboard.press('Space');
  await expect(box).toHaveAttribute('aria-checked', 'true');
  await waitSaved(page);
});

test('AC-check-08 — falha de gravação devolve a caixa ao estado anterior e oferece reenviar', async ({
  page
}) => {
  await openCourse(page, 'Check: falha ao marcar');
  await enterCheck(page);

  let shouldFail = true;
  await page.route('**/api/noteons/*/nodes/*', async (route) => {
    if (!shouldFail) return route.continue();
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ status: 500, code: 'internal_error', message: 'disco cheio', fields: [] })
    });
  });

  await page.getByTestId('check-caixa-3').click();

  const banner = page.getByTestId('faixa-erro');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('gravar a marcação desta linha');
  // Nenhuma marca falsa: a caixa volta ao que estava no disco.
  await expect(page.getByTestId('check-caixa-3')).toHaveAttribute('aria-checked', 'false');

  // Reenviar o mesmo trabalho grava de verdade.
  shouldFail = false;
  await banner.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByTestId('check-caixa-3')).toHaveAttribute('aria-checked', 'true');
  await waitSaved(page);

  await page.unroute('**/api/noteons/*/nodes/*');
  await page.reload();
  await expect(page.getByTestId('check-caixa-3')).toHaveAttribute('aria-checked', 'true');
});

test('AC-check-09 — acompanhar um curso não muda a posição dele no catálogo', async ({ page }) => {
  const older = await openCourse(page, 'Check: catálogo — curso antigo');
  await createNoteOn(page, 'Check: catálogo — curso recente');

  await goToCatalog(page);
  const names = () => page.locator('.linha-noteon .nome').allInnerTexts();
  const before = await names();

  await page.goto(`/#/noteon/${older}`);
  await enterCheck(page);
  await page.getByTestId('check-caixa-3').click();
  await waitSaved(page);

  await goToCatalog(page);
  expect(await names()).toEqual(before);
});

test('AC-check-26 — o esqueleto vem antes de qualquer decisão de modo', async ({ page }) => {
  const id = await openCourse(page, 'Check: esqueleto antes da estrutura');
  await enterCheck(page);
  await waitSaved(page);

  // Segura a leitura do NoteOn: até ela voltar, nenhuma caixa e nenhum contador.
  await page.route(`**/api/noteons/${id}`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });

  // Reabrir de verdade: a página remonta e a estrutura volta a ser buscada.
  await page.reload();
  await expect(page.getByTestId('estado-loading')).toBeVisible();
  await expect(page.locator('[role="checkbox"]')).toHaveCount(0);
  await expect(page.getByTestId('progresso-check')).toHaveCount(0);

  await page.unroute(`**/api/noteons/${id}`);
  await expect(page.getByTestId('lista-check')).toBeVisible();
});

test('AC-check-27 — a 900px os modos e as caixas continuam visíveis, sem rolagem lateral', async ({
  page
}) => {
  await page.setViewportSize({ width: 900, height: 720 });
  await openCourse(page, 'Check: largura de 900px');
  await enterCheck(page);

  await expect(page.getByTestId('modo-check')).toBeVisible();
  await expect(page.getByTestId('check-caixa-3')).toBeVisible();
  // A caixa continua acionável nessa largura.
  await page.getByTestId('check-caixa-3').click();
  await expect(page.getByTestId('check-caixa-3')).toHaveAttribute('aria-checked', 'true');
  await waitSaved(page);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('AC-check-22 — troca de modo e caixa não animam com prefers-reduced-motion', async ({
  browser
}) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();

  await openCourse(page, 'Check: sem animação');
  await enterCheck(page);

  // Os três estados continuam visíveis, e nenhum deles depende de movimento.
  const box = page.getByTestId('check-caixa-3');
  await expect(box).toBeVisible();
  const motion = await box.evaluate((element) => {
    const computed = getComputedStyle(element);
    return { transition: computed.transitionDuration, animation: computed.animationDuration };
  });
  expect(Number.parseFloat(motion.transition)).toBeLessThanOrEqual(0.001);
  expect(Number.parseFloat(motion.animation)).toBeLessThanOrEqual(0.001);

  await box.click();
  await expect(box).toHaveAttribute('aria-checked', 'true');
  await waitSaved(page);

  await context.close();
});

test('AC-check-24 — o catálogo de rotas descreve o modo e a marcação', async ({ page }) => {
  const response = await page.request.get('/api/aioson-play');
  expect(response.status()).toBe(200);
  const catalog = (await response.json()) as {
    endpoints: {
      path: string;
      method: string;
      params: { name: string; required: boolean }[];
    }[];
  };

  const viewMode = catalog.endpoints.find(
    (endpoint) => endpoint.path === '/api/noteons/:id/view-mode' && endpoint.method === 'PATCH'
  );
  expect(viewMode).toBeDefined();
  expect(viewMode?.params.some((param) => param.name === 'viewMode' && param.required)).toBe(true);

  const nodePatch = catalog.endpoints.find(
    (endpoint) => endpoint.path === '/api/noteons/:id/nodes/:nodeId' && endpoint.method === 'PATCH'
  );
  expect(nodePatch?.params.some((param) => param.name === 'checked')).toBe(true);
});

test('AC-check-10/12 — marcar o Módulo marca a subárvore e as mães acompanham', async ({
  page
}) => {
  await openCourse(page, 'Check: cascata pelo Módulo');
  await enterCheck(page);

  // A linha-mãe tem caixa e ela começa vazia.
  await expect(page.getByTestId('check-caixa-1')).toHaveAttribute('aria-checked', 'false');

  let writes = 0;
  page.on('request', (request) => {
    if (request.method() === 'PATCH' && /\/nodes\//.test(request.url())) writes += 1;
  });

  await page.getByTestId('check-caixa-1').click();
  expect(await shape(page)).toEqual([
    '0:Fundamentos*',
    '1:O que é*',
    '2:Definição*',
    '2:Exemplo*',
    '1:Instalação*'
  ]);
  await waitSaved(page);
  // AC-check-10: uma gravação só, não uma por linha.
  expect(writes).toBe(1);

  await page.reload();
  expect(await shape(page)).toEqual([
    '0:Fundamentos*',
    '1:O que é*',
    '2:Definição*',
    '2:Exemplo*',
    '1:Instalação*'
  ]);
});

test('AC-check-12/13 — a mãe passa de vazia a parcial e a marcada conforme as folhas', async ({
  page
}) => {
  await openCourse(page, 'Check: agregação sobe');
  await enterCheck(page);

  const module = page.getByTestId('check-caixa-1');
  const item = page.getByTestId('check-caixa-2');

  await expect(item).toHaveAttribute('aria-checked', 'false');

  // Primeira folha do Item: ele vira misto, e o Módulo também.
  await page.getByTestId('check-caixa-3').click();
  await expect(item).toHaveAttribute('aria-checked', 'mixed');
  await expect(module).toHaveAttribute('aria-checked', 'mixed');

  // A última folha que faltava fecha o Item na mesma interação, sem recarregar.
  await page.getByTestId('check-caixa-4').click();
  await expect(item).toHaveAttribute('aria-checked', 'true');
  // O Módulo continua misto: "Instalação" ainda está aberta.
  await expect(module).toHaveAttribute('aria-checked', 'mixed');

  await page.getByTestId('check-caixa-5').click();
  await expect(module).toHaveAttribute('aria-checked', 'true');
  await waitSaved(page);
});

test('AC-check-19 — desmarcar com mais de uma marcação abaixo pergunta antes de apagar', async ({
  page
}) => {
  await openCourse(page, 'Check: modal de desmarcar');
  await enterCheck(page);

  // Marcar nunca abre modal, nem numa linha parcialmente marcada.
  await page.getByTestId('check-caixa-3').click();
  await expect(page.getByTestId('modal')).toHaveCount(0);
  await page.getByTestId('check-caixa-1').click();
  await expect(page.getByTestId('modal')).toHaveCount(0);
  await waitSaved(page);

  await page.getByTestId('check-caixa-1').click();
  const modal = page.getByTestId('modal');
  await expect(modal).toBeVisible();
  // Nomeia a linha, quantas marcações vão junto e o que marcar de novo fará.
  await expect(modal).toContainText('Desmarcar o Módulo "Fundamentos"?');
  // O Item "O que é" não é folha de trabalho: abaixo do Módulo contam as três
  // folhas — os dois Subitens e "Instalação".
  await expect(modal).toContainText('3 linhas marcadas abaixo dele');
  await expect(modal).toContainText('todas as 3 linhas abaixo');

  // Cancelar não escreve nada.
  await modal.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByTestId('check-caixa-1')).toHaveAttribute('aria-checked', 'true');
  await page.reload();
  await expect(page.getByTestId('check-caixa-1')).toHaveAttribute('aria-checked', 'true');

  // Confirmar limpa a subárvore inteira.
  await page.getByTestId('check-caixa-1').click();
  await page.getByTestId('modal').getByRole('button', { name: 'Desmarcar' }).click();
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:O que é',
    '2:Definição',
    '2:Exemplo',
    '1:Instalação'
  ]);
  await waitSaved(page);

  await page.reload();
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:O que é',
    '2:Definição',
    '2:Exemplo',
    '1:Instalação'
  ]);
});

test('AC-check-19 — desmarcar com uma marcação só abaixo escreve direto', async ({ page }) => {
  await openCourse(page, 'Check: sem modal com uma marca');
  await enterCheck(page);

  await page.getByTestId('check-caixa-3').click();
  await waitSaved(page);

  // O Item está parcial, com uma única folha marcada abaixo (BR-check-08).
  await expect(page.getByTestId('check-caixa-2')).toHaveAttribute('aria-checked', 'mixed');
  await page.getByTestId('check-caixa-2').click();
  // Marcar: escreve direto e fecha o Item.
  await expect(page.getByTestId('modal')).toHaveCount(0);
  await expect(page.getByTestId('check-caixa-2')).toHaveAttribute('aria-checked', 'true');
  await waitSaved(page);

  // Desmarcar a folha sozinha nunca pergunta: não há nada abaixo dela.
  await page.getByTestId('check-caixa-3').click();
  await expect(page.getByTestId('modal')).toHaveCount(0);
  await expect(page.getByTestId('check-caixa-3')).toHaveAttribute('aria-checked', 'false');
  await waitSaved(page);
});

test('AC-check-14 — avançar e recuar no modo Estrutura devolve a marcação da folha', async ({
  page
}) => {
  const id = await openCourse(page, 'Check: ida e volta de nível', [
    { title: 'Fundamentos', depth: 0 },
    { title: 'O que é', depth: 1 }
  ]);
  await enterCheck(page);

  await page.getByTestId('check-caixa-2').click();
  await waitSaved(page);

  // Nasce uma linha abaixo dela e ela deixa de ser folha (BR-check-16).
  await page.getByTestId('modo-outline').click();
  await page.getByTestId('adicionar-abaixo-2').click();
  await expect(page.locator('.linha-estrutura')).toHaveCount(3);
  await page.getByTestId('linha-3').locator('.titulo-linha').fill('Detalhe novo');
  await waitSaved(page);
  await page.getByTestId('avancar-3').click();
  await waitSaved(page);

  await page.goto(`/#/noteon/${id}`);
  await enterCheck(page);
  // Ela mostra vazia porque entrou trabalho que ninguém fez.
  await expect(page.getByTestId('check-caixa-2')).toHaveAttribute('aria-checked', 'false');

  // Some a linha nova e ela volta a mostrar o que tinha guardado (BR-check-17).
  await page.getByTestId('modo-outline').click();
  await page.getByTestId('remover-3').click();
  await page.getByTestId('modal').getByRole('button', { name: 'Remover', exact: true }).click();
  await waitSaved(page);

  await page.goto(`/#/noteon/${id}`);
  await enterCheck(page);
  await expect(page.getByTestId('check-caixa-2')).toHaveAttribute('aria-checked', 'true');
});

test('AC-check-16 — o cabeçalho mostra "X de Y" e o contador anda na mesma interação', async ({
  page
}) => {
  await openCourse(page, 'Check: contador do cabeçalho');
  await enterCheck(page);

  const counter = page.getByTestId('progresso-check');
  // Três folhas de trabalho: os dois Subitens e "Instalação". As mães não contam.
  await expect(counter).toHaveText('0 de 3 marcadas');

  await page.getByTestId('check-caixa-3').click();
  await expect(counter).toHaveText('1 de 3 marcadas');

  // A cascata do Módulo fecha as três de uma vez.
  await page.getByTestId('check-caixa-1').click();
  await expect(counter).toHaveText('3 de 3 marcadas');
  await waitSaved(page);

  await page.reload();
  await expect(page.getByTestId('progresso-check')).toHaveText('3 de 3 marcadas');
});

test('AC-check-28 — a linha em branco não entra no total; escrever o título faz subir', async ({
  page
}) => {
  const id = await openCourse(page, 'Check: total ignora linha em branco', [
    { title: 'Fundamentos', depth: 0 },
    { title: 'O que é', depth: 1 },
    { title: '', depth: 1 }
  ]);
  await enterCheck(page);
  await expect(page.getByTestId('progresso-check')).toHaveText('0 de 1 marcadas');

  await page.getByTestId('modo-outline').click();
  await page.getByTestId('linha-3').locator('.titulo-linha').fill('Aula que faltava');
  await waitSaved(page);

  await page.goto(`/#/noteon/${id}`);
  await enterCheck(page);
  await expect(page.getByTestId('progresso-check')).toHaveText('0 de 2 marcadas');
});

test('AC-check-17/18 — o card do catálogo mostra o progresso de quem marcou', async ({ page }) => {
  const marked = await openCourse(page, 'Check: card com progresso');
  const plain = await openCourse(page, 'Check: card sem marcação nenhuma', [
    { title: 'Fundamentos', depth: 0 },
    { title: 'O que é', depth: 1 }
  ]);

  await page.goto(`/#/noteon/${marked}`);
  await enterCheck(page);
  await page.getByTestId('check-caixa-3').click();
  await waitSaved(page);

  // Voltar ao catálogo, sem recarregar à mão: o progresso chega na mesma
  // resposta única que já traz os níveis de destaque.
  await goToCatalog(page);
  const markedCard = page.getByTestId(`noteon-${marked}`);
  await expect(markedCard.getByTestId(`progresso-${marked}`)).toHaveText('1 de 3 marcadas');
  await expect(markedCard).toContainText('5 linhas');

  // AC-check-17: quem nunca marcou nada continua com o card de hoje.
  const plainCard = page.getByTestId(`noteon-${plain}`);
  await expect(plainCard.getByTestId(`progresso-${plain}`)).toHaveCount(0);
  await expect(plainCard).toContainText('2 linhas');
});

test('AC-check-21 — marcar o Módulo que carrega 300 linhas reflete na tela abaixo de 200 ms', async ({
  page
}) => {
  test.setTimeout(120_000);
  const id = await createNoteOn(page, 'Check: trezentas linhas');
  // Um Módulo carregando 299 Itens: a subárvore dele é o NoteOn inteiro.
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    ...Array.from({ length: 299 }, (_, index) => ({
      title: `Aula ${index + 1}`,
      depth: 1
    }))
  ]);
  await page.reload();
  await enterCheck(page);
  await expect(page.locator('.linha-check')).toHaveCount(300);

  // Medido no próprio navegador: do clique até o quadro pintado com a
  // subárvore inteira marcada. A pintura é otimista, então isto mede a tela,
  // não a ida ao servidor.
  const painted = await page.evaluate(async () => {
    const box = document.querySelector<HTMLElement>('[data-testid="check-caixa-1"]');
    if (!box) throw new Error('caixa do Módulo não encontrada');
    const startedAt = performance.now();
    box.click();
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve(null)))
    );
    const last = document.querySelector('[data-testid="check-caixa-300"]');
    return {
      elapsed: performance.now() - startedAt,
      last: last?.getAttribute('aria-checked'),
      first: document
        .querySelector('[data-testid="check-caixa-1"]')
        ?.getAttribute('aria-checked')
    };
  });

  expect(painted.first).toBe('true');
  expect(painted.last, 'a última linha da subárvore reflete a cascata').toBe('true');
  expect(painted.elapsed, 'marcar 300 linhas de uma vez').toBeLessThan(200);

  await expect(page.getByTestId('progresso-check')).toHaveText('299 de 299 marcadas');
  await waitSaved(page);
});

/**
 * Segura a resposta de cada escrita, para as seguintes entrarem na fila antes de
 * ela voltar. É a ordem que o autor produz clicando rápido.
 */
async function delayWrites(page: Page, failing: (url: string) => boolean = () => false) {
  await page.route('**/api/noteons/**', async (route) => {
    if (route.request().method() !== 'PATCH') return route.continue();
    if (failing(route.request().url())) {
      await page.waitForTimeout(400);
      return route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ status: 500, code: 'internal_error', message: 'disco cheio', fields: [] })
      });
    }
    const response = await route.fetch();
    await page.waitForTimeout(400);
    return route.fulfill({ response });
  });
}

/** Anota cada estado que as caixas mostram, inclusive o que dura um quadro só. */
async function recordBoxes(page: Page) {
  await page.getByTestId('lista-check').evaluate((list) => {
    const seen: string[] = [];
    (window as unknown as { seenBoxes: string[] }).seenBoxes = seen;
    new MutationObserver((changes) => {
      for (const { target } of changes) {
        const box = target as Element;
        seen.push(`${box.getAttribute('data-testid')}=${box.getAttribute('aria-checked')}`);
      }
    }).observe(list, { subtree: true, attributeFilter: ['aria-checked'] });
  });
  return () => page.evaluate(() => (window as unknown as { seenBoxes: string[] }).seenBoxes);
}

test('a box marked while earlier writes are in flight never flickers', async ({ page }) => {
  await openCourse(page, 'Check: sem piscar');
  await delayWrites(page);

  // A troca de modo e a primeira marcação ainda estão voltando nos cliques.
  await enterCheck(page);
  const seenBoxes = await recordBoxes(page);
  await page.getByTestId('check-caixa-3').click();
  await page.getByTestId('check-caixa-5').click();
  await waitSaved(page);

  // Cada caixa muda uma vez só: as mães passam a parcial e ficam.
  expect((await seenBoxes()).sort()).toEqual([
    'check-caixa-1=mixed',
    'check-caixa-2=mixed',
    'check-caixa-3=true',
    'check-caixa-5=true'
  ]);

  await page.reload();
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:O que é',
    '2:Definição*',
    '2:Exemplo',
    '1:Instalação*'
  ]);
});

test('a failed write does not undo a later mark over the same line', async ({ page }) => {
  await openCourse(page, 'Check: falha no meio da fila');
  await enterCheck(page);
  await waitSaved(page);

  let writes = 0;
  await delayWrites(page, () => (writes += 1) === 1);
  const seenBoxes = await recordBoxes(page);
  // A folha falha; o Módulo, que a contém, já foi marcado logo depois.
  await page.getByTestId('check-caixa-3').click();
  await page.getByTestId('check-caixa-1').click();
  await waitSaved(page);

  expect((await seenBoxes()).filter((change) => change.startsWith('check-caixa-3'))).toEqual([
    'check-caixa-3=true'
  ]);
  await page.reload();
  expect((await shape(page)).every((line) => line.endsWith('*'))).toBe(true);
});
