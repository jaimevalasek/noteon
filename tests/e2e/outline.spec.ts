import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createNoteOn, seedOutline } from './helpers';

/**
 * A estrutura dirigida pela tela real: escrever, avançar, recuar, mover e
 * remover, tudo gravando sozinho.
 */

/**
 * Escreve uma linha nova no fim e digita o título nela. A linha só aparece
 * quando o servidor devolve a lista com o id definitivo, então o helper espera
 * a contagem crescer antes de digitar — sem isso a digitação cairia na linha
 * anterior e a sobrescreveria.
 */
async function addLine(page: Page, title: string) {
  const before = await page.locator('.linha-estrutura').count();
  const opener = before
    ? page.getByTestId('nova-linha')
    : page.getByTestId('escrever-primeiro-modulo');
  await opener.click();
  await expect(page.locator('.linha-estrutura')).toHaveCount(before + 1);
  await page.locator('.linha-estrutura').nth(before).locator('.titulo-linha').fill(title);
}

/** A estrutura como o DOM a mostra: `nível:título`, de cima para baixo. */
async function shape(page: Page): Promise<string[]> {
  // `evaluateAll` não espera nada: sem isto, ler logo depois de um reload pega
  // o esqueleto de carregamento e devolve lista vazia.
  await expect(page.getByTestId('noteon-estrutura')).toBeVisible();
  return page.locator('.linha-estrutura').evaluateAll((rows) =>
    rows.map((row) => {
      const level = row.getAttribute('data-level');
      const input = row.querySelector('input.titulo-linha') as HTMLInputElement | null;
      return `${level}:${input?.value ?? ''}`;
    })
  );
}

/** Espera a fila de gravação esvaziar antes de conferir o disco. */
async function waitSaved(page: Page) {
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado');
}

test('AC-noteon-07 — NoteOn novo convida a escrever o primeiro Módulo', async ({ page }) => {
  await createNoteOn(page, 'Estrutura: convite inicial');
  const empty = page.getByTestId('estado-vazio-estrutura');
  await expect(empty).toBeVisible();
  await expect(empty).toContainText('Estrutura em branco');
  await expect(page.getByTestId('escrever-primeiro-modulo')).toBeVisible();
});

test('AC-noteon-08 — a primeira linha nasce Módulo e a seguinte nasce irmã dela', async ({
  page
}) => {
  await createNoteOn(page, 'Estrutura: primeira linha');
  await addLine(page, 'Fundamentos');
  await expect(page.getByTestId('linha-1')).toHaveAttribute('data-level', '0');

  await addLine(page, 'Avançado');
  expect(await shape(page)).toEqual(['0:Fundamentos', '0:Avançado']);
});

test('AC-noteon-08 — a linha nova herda o nível da irmã anterior', async ({ page }) => {
  await createNoteOn(page, 'Estrutura: irmã herda o nível');
  await addLine(page, 'Fundamentos');
  await addLine(page, 'Aula 1');
  await page.getByTestId('avancar-2').click();
  await waitSaved(page);

  await addLine(page, 'Aula 2');
  expect(await shape(page)).toEqual(['0:Fundamentos', '1:Aula 1', '1:Aula 2']);
});

test('o + da linha escreve logo abaixo dela, no mesmo nível, sem descer até o fim', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Estrutura: escrever no meio');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 },
    { title: 'Detalhe', depth: 2 },
    { title: 'Avançado', depth: 0 }
  ]);
  await page.reload();

  // O + da Aula 1 entra depois do Detalhe dela, como irmã da Aula 1 — não no
  // meio dos filhos e não no fim da estrutura.
  await page.getByTestId('adicionar-abaixo-2').click();
  await expect(page.locator('.linha-estrutura')).toHaveCount(5);
  await page.getByTestId('linha-4').locator('.titulo-linha').fill('Aula 2');
  await waitSaved(page);

  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:Aula 1',
    '2:Detalhe',
    '1:Aula 2',
    '0:Avançado'
  ]);

  await page.reload();
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:Aula 1',
    '2:Detalhe',
    '1:Aula 2',
    '0:Avançado'
  ]);
});

test('o + da linha nomeia a ação e some no teto de 300 linhas', async ({ page }) => {
  test.setTimeout(120_000);
  const id = await createNoteOn(page, 'Estrutura: + no teto');
  await seedOutline(
    page,
    id,
    Array.from({ length: 300 }, (_, index) => ({ title: `Módulo ${index + 1}`, depth: 0 }))
  );
  await page.reload();
  await expect(page.locator('.linha-estrutura')).toHaveCount(300);

  const addButton = page.getByTestId('adicionar-abaixo-1');
  await expect(addButton).toBeDisabled();
  await expect(addButton).toHaveAttribute('aria-label', 'Escrever um Módulo abaixo do Módulo 1');
});

test('o teclado monta a estrutura: Enter escreve a irmã abaixo e Alt+seta muda o nível', async ({
  page
}) => {
  await createNoteOn(page, 'Estrutura: pelo teclado');
  await addLine(page, 'Fundamentos');

  const firstTitle = page.locator('[data-testid="linha-1"] input.titulo-linha');
  await firstTitle.focus();
  await firstTitle.press('Enter');
  await expect(page.locator('.linha-estrutura')).toHaveCount(2);
  // O cursor foi para a linha nova: dá para continuar escrevendo sem clicar.
  const secondTitle = page.locator('[data-testid="linha-2"] input.titulo-linha');
  await expect(secondTitle).toBeFocused();

  await secondTitle.pressSequentially('Aula 1');
  await secondTitle.press('Alt+ArrowRight');
  await expect(page.getByTestId('linha-2')).toHaveAttribute('data-level', '1');
  // Mudar o nível não tira o cursor do campo nem perde o que foi digitado.
  await expect(secondTitle).toBeFocused();
  await expect(secondTitle).toHaveValue('Aula 1');

  // A irmã nasce no nível da anterior, e o Alt+seta desce de novo até o teto.
  await secondTitle.press('Enter');
  const thirdTitle = page.locator('[data-testid="linha-3"] input.titulo-linha');
  await expect(thirdTitle).toBeFocused();
  await thirdTitle.pressSequentially('Detalhe');
  await thirdTitle.press('Alt+ArrowRight');
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-level', '2');

  // No terceiro nível não há para onde avançar: nada muda e o cursor fica.
  await thirdTitle.press('Alt+ArrowRight');
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-level', '2');
  await expect(thirdTitle).toBeFocused();

  await thirdTitle.press('Alt+ArrowLeft');
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-level', '1');

  await waitSaved(page);
  await page.reload();
  expect(await shape(page)).toEqual(['0:Fundamentos', '1:Aula 1', '1:Detalhe']);
});

test('o Alt+seta leva a subárvore junto, como o botão', async ({ page }) => {
  const id = await createNoteOn(page, 'Estrutura: teclado leva a subárvore');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 },
    { title: 'Detalhe', depth: 2 }
  ]);
  await page.reload();

  await page.locator('[data-testid="linha-2"] input.titulo-linha').press('Alt+ArrowLeft');
  await waitSaved(page);
  expect(await shape(page)).toEqual(['0:Fundamentos', '0:Aula 1', '1:Detalhe']);
});

test('o Tab continua saindo do título para os controles da linha', async ({ page }) => {
  await createNoteOn(page, 'Estrutura: Tab não foi capturado');
  await addLine(page, 'Fundamentos');

  const title = page.locator('[data-testid="linha-1"] input.titulo-linha');
  await title.focus();
  await title.press('Tab');

  // O foco saiu do título e continua dentro da mesma linha: capturar o Tab aqui
  // deixaria estilo, descrição, mídia, + e ✕ fora do alcance do teclado.
  await expect(title).not.toBeFocused();
  const focusedInsideRow = await page.evaluate(() =>
    Boolean(document.activeElement?.closest('[data-testid="linha-1"]'))
  );
  expect(focusedInsideRow).toBe(true);
});

test('no teto de 300 linhas o Enter não escreve mais nada', async ({ page }) => {
  test.setTimeout(120_000);
  const id = await createNoteOn(page, 'Estrutura: Enter no teto');
  await seedOutline(
    page,
    id,
    Array.from({ length: 300 }, (_, index) => ({ title: `Módulo ${index + 1}`, depth: 0 }))
  );
  await page.reload();
  await expect(page.locator('.linha-estrutura')).toHaveCount(300);

  await page.locator('[data-testid="linha-1"] input.titulo-linha').press('Enter');
  await expect(page.locator('.linha-estrutura')).toHaveCount(300);
});

test('AC-noteon-09 — avançar e recuar levam a subárvore junto, até o terceiro nível', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Estrutura: subárvore');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 },
    { title: 'Detalhe', depth: 2 },
    { title: 'Avançado', depth: 0 }
  ]);
  await page.reload();

  // Recuar a Aula 1 leva o Detalhe junto, um nível abaixo dela.
  await page.getByTestId('recuar-2').click();
  await waitSaved(page);
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '0:Aula 1',
    '1:Detalhe',
    '0:Avançado'
  ]);

  // Avançar devolve as duas ao lugar.
  await page.getByTestId('avancar-2').click();
  await waitSaved(page);
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:Aula 1',
    '2:Detalhe',
    '0:Avançado'
  ]);

  // O Subitem não avança: não existe quarto nível.
  await expect(page.getByTestId('avancar-3')).toBeDisabled();

  // E o que a tela mostra é o que ficou no disco.
  await page.reload();
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:Aula 1',
    '2:Detalhe',
    '0:Avançado'
  ]);
});

test('AC-noteon-11 — mover leva a subárvore e preserva a ordem de leitura', async ({ page }) => {
  const id = await createNoteOn(page, 'Estrutura: mover');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 },
    { title: 'Detalhe', depth: 2 },
    { title: 'Aula 2', depth: 1 }
  ]);
  await page.reload();

  await page.getByTestId('descer-2').click();
  await waitSaved(page);
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:Aula 2',
    '1:Aula 1',
    '2:Detalhe'
  ]);

  await page.reload();
  expect(await shape(page)).toEqual([
    '0:Fundamentos',
    '1:Aula 2',
    '1:Aula 1',
    '2:Detalhe'
  ]);
});

test('AC-noteon-13 — cada linha expõe o próprio nível para leitor de tela', async ({ page }) => {
  const id = await createNoteOn(page, 'Estrutura: nível anunciado');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 },
    { title: 'Detalhe', depth: 2 }
  ]);
  await page.reload();

  // `exact` separa a linha em si dos botões que também nomeiam o nível
  // ("Recuar um nível o Módulo 1"). O leitor de tela ouve nível e número de
  // leitura, mesmo onde a tela mostra só o número.
  await expect(page.getByLabel('Módulo 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Item 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Subitem 1.1', { exact: true })).toBeVisible();

  // O recuo visual continua existindo, além do nome anunciado.
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-level', '2');
});

test('a coluna do nível numera Itens e Subitens, e renumera ao mover', async ({ page }) => {
  const id = await createNoteOn(page, 'Estrutura: numeração');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 },
    { title: 'Detalhe A', depth: 2 },
    { title: 'Detalhe B', depth: 2 },
    { title: 'Aula 2', depth: 1 },
    { title: 'Avançado', depth: 0 },
    { title: 'Aula 3', depth: 1 }
  ]);
  await page.reload();

  // `allInnerTexts` não espera nada: sem esperar a estrutura, ler logo depois
  // de um reload pega o esqueleto e devolve lista vazia.
  const labels = async () => {
    await expect(page.getByTestId('noteon-estrutura')).toBeVisible();
    return page.locator('.rotulo-nivel').allInnerTexts();
  };

  // O Módulo continua nomeado; Item e Subitem contam dentro da linha-mãe, e a
  // contagem dos Itens recomeça em cada Módulo.
  expect(await labels()).toEqual(['MÓDULO', '1', '1.1', '1.2', '2', 'MÓDULO', '1']);

  // Mover renumera na hora, sem buraco na sequência.
  await page.getByTestId('descer-2').click();
  await waitSaved(page);
  expect(await labels()).toEqual(['MÓDULO', '1', '2', '2.1', '2.2', 'MÓDULO', '1']);

  await page.reload();
  expect(await labels()).toEqual(['MÓDULO', '1', '2', '2.1', '2.2', 'MÓDULO', '1']);
});

test('AC-noteon-38 — linha vazia sai na hora, sem modal', async ({ page }) => {
  await createNoteOn(page, 'Estrutura: linha vazia');
  await addLine(page, 'Fundamentos');
  await waitSaved(page);

  // Linha nova, sem título, sem filhos, sem descrição e sem link.
  await page.getByTestId('nova-linha').click();
  await waitSaved(page);
  expect(await page.locator('.linha-estrutura').count()).toBe(2);

  await page.getByTestId('remover-2').click();
  await expect(page.getByTestId('modal')).toHaveCount(0);
  await waitSaved(page);
  expect(await shape(page)).toEqual(['0:Fundamentos']);
});

test('AC-noteon-12 — remover linha com filhos passa pelo modal e leva a subárvore', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Estrutura: remover com filhos');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 },
    { title: 'Detalhe', depth: 2 },
    { title: 'Avançado', depth: 0 }
  ]);
  await page.reload();

  await page.getByTestId('remover-1').click();
  const modal = page.getByTestId('modal');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('Fundamentos');
  await expect(modal).toContainText('2 linhas');

  // Esc cancela sem remover.
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  expect(await page.locator('.linha-estrutura').count()).toBe(4);

  await page.getByTestId('remover-1').click();
  await page.getByTestId('modal').getByRole('button', { name: 'Remover', exact: true }).click();
  await waitSaved(page);
  expect(await shape(page)).toEqual(['0:Avançado']);

  await page.reload();
  expect(await shape(page)).toEqual(['0:Avançado']);
});

test('AC-noteon-32 — tudo grava sozinho e a tela diz quando está gravando', async ({ page }) => {
  await createNoteOn(page, 'Estrutura: gravação automática');

  // Nenhum botão de salvar existe na tela.
  await expect(page.getByRole('button', { name: 'Salvar' })).toHaveCount(0);

  // A escrita estrutural passa por "gravando…" antes de voltar a "gravado".
  await page.route('**/api/noteons/*/outline', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  await page.getByTestId('escrever-primeiro-modulo').click();
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravando…');
  await waitSaved(page);
  await page.unroute('**/api/noteons/*/outline');

  await page.locator('.linha-estrutura').first().locator('.titulo-linha').fill('Fundamentos');
  await waitSaved(page);

  // Fechar e reabrir traz a linha exatamente como foi deixada.
  await page.reload();
  expect(await shape(page)).toEqual(['0:Fundamentos']);
});

test('AC-noteon-32 — falha de gravação é nomeada e não limpa o que está na tela', async ({
  page
}) => {
  await createNoteOn(page, 'Estrutura: falha ao gravar');
  await addLine(page, 'Fundamentos');
  await waitSaved(page);

  let shouldFail = true;
  await page.route('**/api/noteons/*/outline', async (route) => {
    if (!shouldFail) return route.continue();
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ status: 500, code: 'internal_error', message: 'disco cheio', fields: [] })
    });
  });

  await page.getByTestId('nova-linha').click();
  const banner = page.getByTestId('faixa-erro');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('gravar a estrutura');
  // O que já estava gravado continua na tela, e a linha que não gravou não
  // aparece como se tivesse gravado.
  expect(await shape(page)).toEqual(['0:Fundamentos']);

  // Tentar de novo reenvia o mesmo trabalho e a linha entra de verdade.
  shouldFail = false;
  await banner.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(banner).toBeHidden();
  await waitSaved(page);
  expect(await shape(page)).toEqual(['0:Fundamentos', '0:']);

  await page.reload();
  expect(await shape(page)).toEqual(['0:Fundamentos', '0:']);
});

test('AC-noteon-37 — NoteOn de 300 linhas rola e aceita edição sem congelar', async ({ page }) => {
  test.setTimeout(120_000);
  const id = await createNoteOn(page, 'Estrutura: trezentas linhas');
  await seedOutline(
    page,
    id,
    Array.from({ length: 300 }, (_, index) => ({ title: `Módulo ${index + 1}`, depth: 0 }))
  );
  await page.reload();

  await expect(page.locator('.linha-estrutura')).toHaveCount(300);
  // No teto, a tela diz o limite em vez de oferecer mais uma linha.
  await expect(page.getByTestId('teto-linhas')).toContainText('300');
  await expect(page.getByTestId('nova-linha')).toHaveCount(0);

  const target = page.getByTestId('linha-150').locator('.titulo-linha');
  await target.scrollIntoViewIfNeeded();

  const startedAt = Date.now();
  await target.fill('Módulo 150 editado no meio da lista');
  const elapsed = Date.now() - startedAt;
  expect(elapsed, 'digitar no meio de 300 linhas').toBeLessThan(5000);

  await waitSaved(page);
  await page.reload();
  await expect(page.getByTestId('linha-150').locator('.titulo-linha')).toHaveValue(
    'Módulo 150 editado no meio da lista'
  );
});

/** Segura a resposta de toda escrita, como num clique atrás do outro. */
async function delayWrites(page: Page) {
  await page.route('**/api/noteons/**', async (route) => {
    if (route.request().method() === 'GET') return route.continue();
    const response = await route.fetch();
    await page.waitForTimeout(500);
    await route.fulfill({ response });
  });
}

/** Anota cada estrutura que a tela mostra, como `título:nível`, sem repetir. */
async function recordStructure(page: Page) {
  await page.getByTestId('noteon-estrutura').evaluate((outline) => {
    const seen: string[] = [];
    (window as unknown as { seenStructures: string[] }).seenStructures = seen;
    new MutationObserver(() => {
      const shown = [...outline.querySelectorAll('.linha-estrutura')]
        .map((line) => {
          const title = line.querySelector<HTMLInputElement>('.titulo-linha')?.value;
          return `${title}:${line.getAttribute('data-level')}`;
        })
        .join(' ');
      if (seen.at(-1) !== shown) seen.push(shown);
    }).observe(outline, { subtree: true, childList: true, attributeFilter: ['data-level'] });
  });
  return () =>
    page.evaluate(() => (window as unknown as { seenStructures: string[] }).seenStructures);
}

test('lines moved in quick succession never jump back, and no move is lost', async ({ page }) => {
  const id = await createNoteOn(page, 'Estrutura: mover rápido');
  await seedOutline(
    page,
    id,
    ['A', 'B', 'C', 'D'].map((title) => ({ title, depth: 0 }))
  );
  await page.reload();
  await expect(page.getByTestId('linha-4')).toBeVisible();
  await delayWrites(page);

  // O título digitado logo antes do primeiro movimento vai junto com ele.
  await page.getByTestId('linha-1').locator('.titulo-linha').fill('A1');
  const seenStructures = await recordStructure(page);
  const firstResponse = page.waitForResponse('**/api/noteons/*/outline');
  await page.getByTestId('descer-1').click();
  await page.getByTestId('descer-2').click();
  // O terceiro clique cai entre a resposta do primeiro movimento e a do segundo.
  await firstResponse;
  await page.getByTestId('descer-3').click();
  await waitSaved(page);

  expect(await seenStructures()).toEqual([
    'B:0 A1:0 C:0 D:0',
    'B:0 C:0 A1:0 D:0',
    'B:0 C:0 D:0 A1:0'
  ]);
  await page.reload();
  await expect(page.locator('.titulo-linha')).toHaveCount(4);
  expect(
    await page
      .locator('.titulo-linha')
      .evaluateAll((titles) => titles.map((title) => (title as HTMLInputElement).value))
  ).toEqual(['B', 'C', 'D', 'A1']);
});

test('a line removed while an earlier change is in flight does not come back', async ({ page }) => {
  const id = await createNoteOn(page, 'Estrutura: remover rápido');
  await seedOutline(page, id, [
    { title: 'A', depth: 0 },
    { title: 'B', depth: 0 },
    { title: '', depth: 0 }
  ]);
  await page.reload();
  await expect(page.getByTestId('linha-3')).toBeVisible();
  await delayWrites(page);

  const seenStructures = await recordStructure(page);
  await page.getByTestId('avancar-2').click();
  await page.getByTestId('remover-3').click();
  await waitSaved(page);

  expect(await seenStructures()).toEqual(['A:0 B:1 :0', 'A:0 B:1']);
  await page.reload();
  await expect(page.locator('.titulo-linha')).toHaveCount(2);
});

/** Abre um NoteOn com estas linhas, todas no nível 0, e atrasa as escritas. */
async function openDelayed(page: Page, name: string, titles: string[]) {
  const id = await createNoteOn(page, name);
  await seedOutline(
    page,
    id,
    titles.map((title) => ({ title, depth: 0 }))
  );
  await page.reload();
  await expect(page.getByTestId(`linha-${titles.length}`)).toBeVisible();
  await delayWrites(page);
  return id;
}

test('text still being saved survives a move of its own line', async ({ page }) => {
  await openDelayed(page, 'Estrutura: digitar e mover', ['A', 'B']);

  const textSent = page.waitForRequest((request) => request.method() === 'PATCH');
  await page.getByTestId('linha-1').locator('.titulo-linha').fill('Título novo');
  await textSent;
  await page.getByTestId('descer-1').click();
  await waitSaved(page);

  await page.reload();
  expect(await shape(page)).toEqual(['0:B', '0:Título novo']);
});

test('a line being created survives a move, and takes the cursor with it', async ({ page }) => {
  await openDelayed(page, 'Estrutura: criar e mover', ['A', 'B']);

  await page.getByTestId('adicionar-abaixo-1').click();
  await page.getByTestId('descer-1').click();
  await expect(page.locator('.linha-estrutura')).toHaveCount(3);
  // O cursor cai na linha criada, onde quer que o movimento a tenha deixado.
  await page.keyboard.type('Nova');
  await waitSaved(page);

  await page.reload();
  // O movimento vale como foi visto, e a linha continua abaixo da que a criou.
  expect(await shape(page)).toEqual(['0:B', '0:A', '0:Nova']);
});

test('two lines created in quick succession both exist', async ({ page }) => {
  await openDelayed(page, 'Estrutura: criar duas', ['A', 'B']);

  await page.getByTestId('adicionar-abaixo-1').click();
  await page.getByTestId('adicionar-abaixo-2').click();
  await waitSaved(page);

  expect(await shape(page)).toEqual(['0:A', '0:', '0:B', '0:']);
  await page.reload();
  expect(await shape(page)).toEqual(['0:A', '0:', '0:B', '0:']);
});

test('text that failed to save goes along with the next structural write', async ({ page }) => {
  await openDelayed(page, 'Estrutura: falha e movimento', ['A', 'B']);
  await page.route('**/api/noteons/*/nodes/*', (route) =>
    route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ status: 500, code: 'internal_error', message: 'disco cheio', fields: [] })
    })
  );

  await page.getByTestId('linha-1').locator('.titulo-linha').fill('Não gravou');
  await expect(page.getByTestId('faixa-erro')).toContainText('gravar a linha “Não gravou”');
  await page.getByTestId('descer-1').click();
  await waitSaved(page);

  await page.reload();
  expect(await shape(page)).toEqual(['0:B', '0:Não gravou']);
});

test('leaving right after typing saves the text and never paints the next NoteOn', async ({
  page
}) => {
  const other = await createNoteOn(page, 'Estrutura: o próximo');
  await seedOutline(page, other, [{ title: 'Do outro', depth: 0 }]);
  const id = await openDelayed(page, 'Estrutura: sair digitando', ['A']);

  const saved = page.waitForResponse((response) => response.request().method() === 'PATCH');
  await page.getByTestId('linha-1').locator('.titulo-linha').fill('Última tecla');
  await page.evaluate((next) => (window.location.hash = `#/noteon/${next}`), other);
  await expect(page.getByTestId('linha-1').locator('.titulo-linha')).toHaveValue('Do outro');
  // A resposta do NoteOn anterior chega com o seguinte já aberto.
  await saved;
  await page.waitForTimeout(300);
  expect(await shape(page)).toEqual(['0:Do outro']);

  await page.goto(`/#/noteon/${id}`);
  await page.reload();
  expect(await shape(page)).toEqual(['0:Última tecla']);
});

/** Faz as escritas que casam com `pattern` falharem enquanto `failing.on`. */
async function failWrites(page: Page, pattern: string) {
  const failing = { on: true };
  await page.route(pattern, async (route) => {
    if (!failing.on || route.request().method() === 'GET') return route.fallback();
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ status: 500, code: 'internal_error', message: 'disco cheio', fields: [] })
    });
  });
  return failing;
}

test('the warning stays until every text that failed is saved', async ({ page }) => {
  const id = await createNoteOn(page, 'Aviso: texto não gravado');
  await seedOutline(
    page,
    id,
    ['A', 'B', 'C'].map((title) => ({ title, depth: 0 }))
  );
  await page.reload();
  const title = (line: number) => page.getByTestId(`linha-${line}`).locator('.titulo-linha');
  const banner = page.getByTestId('faixa-erro');
  const failing = await failWrites(page, '**/api/noteons/*/nodes/*');

  // O aviso nomeia a linha: o autor pode já estar longe dela.
  await title(1).fill('Primeira');
  await expect(banner).toContainText('gravar a linha “Primeira”');
  await expect(page.getByTestId('estado-gravacao')).toHaveText('não gravado');
  await title(2).fill('Segunda');
  await expect(banner).toContainText('gravar 2 linhas');

  // Outra gravação dá certo, e o aviso continua: aquelas duas seguem sem gravar.
  failing.on = false;
  const otherSaved = page.waitForResponse((response) => response.request().method() === 'PATCH');
  await title(3).fill('Terceira');
  await otherSaved;
  await expect(page.getByTestId('estado-gravacao')).toHaveText('não gravado');
  await expect(banner).toContainText('gravar 2 linhas');

  await banner.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(banner).toBeHidden();
  await waitSaved(page);
  await page.reload();
  expect(await shape(page)).toEqual(['0:Primeira', '0:Segunda', '0:Terceira']);
});

test('retrying sends the text on the screen, never the older one that failed', async ({ page }) => {
  const id = await createNoteOn(page, 'Aviso: reenviar o texto novo');
  await seedOutline(page, id, [{ title: 'A', depth: 0 }]);
  await page.reload();
  const title = page.getByTestId('linha-1').locator('.titulo-linha');
  const banner = page.getByTestId('faixa-erro');
  const failing = await failWrites(page, '**/api/noteons/*/nodes/*');

  await title.fill('Versão velha');
  await expect(banner).toBeVisible();
  failing.on = false;
  await title.fill('Versão nova');
  await banner.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(banner).toBeHidden();
  await waitSaved(page);
  await page.reload();
  expect(await shape(page)).toEqual(['0:Versão nova']);

  // Escrever de novo na linha que falhou também resolve, sem tocar no aviso.
  failing.on = true;
  await title.fill('Falhou outra vez');
  await expect(banner).toBeVisible();
  failing.on = false;
  await title.fill('Gravou sozinha');
  await expect(banner).toBeHidden();
  await waitSaved(page);
});

test('a move that failed keeps its place and its warning while other writes succeed', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Aviso: movimento não gravado');
  await seedOutline(
    page,
    id,
    ['A', 'B'].map((title) => ({ title, depth: 0 }))
  );
  await page.reload();
  await expect(page.getByTestId('linha-2')).toBeVisible();
  const banner = page.getByTestId('faixa-erro');
  const failing = await failWrites(page, '**/api/noteons/*/outline');

  await page.getByTestId('descer-1').click();
  await expect(banner).toContainText('gravar a estrutura');
  const textSaved = page.waitForResponse((response) => response.request().method() === 'PATCH');
  await page.getByTestId('linha-1').locator('.titulo-linha').fill('B2');
  await textSaved;
  await expect(page.getByTestId('estado-gravacao')).toHaveText('não gravado');
  expect(await shape(page)).toEqual(['0:B2', '0:A']);
  await expect(banner).toContainText('gravar a estrutura');

  failing.on = false;
  await banner.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(banner).toBeHidden();
  await waitSaved(page);
  await page.reload();
  expect(await shape(page)).toEqual(['0:B2', '0:A']);
});
