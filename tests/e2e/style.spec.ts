import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createNoteOn, seedOutline } from './helpers';

/**
 * O estilo da linha na tela real: nasce do nível, é desenhado no próprio campo
 * e sobrevive à troca de nível quando o autor o escolheu à mão.
 */

async function waitSaved(page: Page) {
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado');
}

/** O desenho aplicado ao campo de título da linha, como o browser o calcula. */
async function drawnStyle(page: Page, line: number) {
  return page
    .getByTestId(`linha-${line}`)
    .locator('.titulo-linha')
    .evaluate((element) => {
      const computed = getComputedStyle(element);
      return {
        fontSize: computed.fontSize,
        fontWeight: computed.fontWeight,
        color: computed.color,
        lineHeight: computed.lineHeight
      };
    });
}

test('AC-noteon-16 — o estilo nasce do nível e nenhuma linha nasce Título 1', async ({ page }) => {
  const id = await createNoteOn(page, 'Estilo: padrão do nível');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 },
    { title: 'Detalhe', depth: 2 }
  ]);
  await page.reload();

  await expect(page.getByTestId('linha-1')).toHaveAttribute('data-style', 'h2');
  await expect(page.getByTestId('linha-2')).toHaveAttribute('data-style', 'h3');
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-style', 'text');

  // O h1 da tela é o nome do NoteOn, e ele é único.
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.locator('.linha-estrutura[data-style="h1"]')).toHaveCount(0);
});

test('AC-noteon-15 — trocar o estilo redesenha a própria linha, sem tela de prévia', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Estilo: desenho na própria linha');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0 }]);
  await page.reload();

  const before = await drawnStyle(page, 1);
  await page.getByTestId('estilo-1').selectOption('text');
  await waitSaved(page);

  await expect(page.getByTestId('linha-1')).toHaveAttribute('data-style', 'text');
  const after = await drawnStyle(page, 1);
  expect(after).not.toEqual(before);

  // O campo editável é o que mostra o estilo: não há segundo lugar onde ler a linha.
  await expect(page.getByTestId('linha-1').locator('.titulo-linha')).toHaveValue('Fundamentos');
  await expect(page.locator('[data-testid*="previa"], [data-testid*="preview"]')).toHaveCount(0);

  await page.reload();
  await expect(page.getByTestId('linha-1')).toHaveAttribute('data-style', 'text');
});

test('AC-noteon-17 — trocar o estilo não muda o nível', async ({ page }) => {
  const id = await createNoteOn(page, 'Estilo: nível intacto');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 }
  ]);
  await page.reload();

  await page.getByTestId('estilo-2').selectOption('h1');
  await waitSaved(page);

  await expect(page.getByTestId('linha-2')).toHaveAttribute('data-style', 'h1');
  await expect(page.getByTestId('linha-2')).toHaveAttribute('data-level', '1');
  // A linha continua sendo o Item 1 do Módulo 1: só o desenho dela mudou.
  await expect(page.getByLabel('Item 1', { exact: true })).toBeVisible();
});

test('AC-noteon-17 — o estilo escolhido à mão sobrevive à troca de nível', async ({ page }) => {
  const id = await createNoteOn(page, 'Estilo: escolha manual sobrevive');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Escolhida à mão', depth: 1 },
    { title: 'Segue o nível', depth: 1 }
  ]);
  await page.reload();

  // A linha 2 recebe uma escolha manual; a linha 3 fica como está.
  await page.getByTestId('estilo-2').selectOption('bold');
  await waitSaved(page);
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-style', 'h3');

  // Recuar as duas ao nível de Módulo.
  await page.getByTestId('recuar-2').click();
  await waitSaved(page);
  await page.getByTestId('recuar-3').click();
  await waitSaved(page);

  await expect(page.getByTestId('linha-2')).toHaveAttribute('data-level', '0');
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-level', '0');

  // A escolhida à mão continua em negrito; a outra passou a seguir o novo nível.
  await expect(page.getByTestId('linha-2')).toHaveAttribute('data-style', 'bold');
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-style', 'h2');

  await page.reload();
  await expect(page.getByTestId('linha-2')).toHaveAttribute('data-style', 'bold');
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-style', 'h2');
});

test('AC-noteon-18 — os cinco estilos se distinguem por mais do que o peso da fonte', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Estilo: cinco distintos');
  await seedOutline(page, id, [
    { title: 'Título 1', depth: 0, style: 'h1', styleLocked: true },
    { title: 'Título 2', depth: 0, style: 'h2', styleLocked: true },
    { title: 'Título 3', depth: 0, style: 'h3', styleLocked: true },
    { title: 'Texto', depth: 0, style: 'text', styleLocked: true },
    { title: 'Negrito', depth: 0, style: 'bold', styleLocked: true }
  ]);
  await page.reload();

  const drawn = [];
  for (let line = 1; line <= 5; line += 1) drawn.push(await drawnStyle(page, line));

  // Cada par tem de diferir, e nunca só no peso da fonte.
  for (let a = 0; a < drawn.length; a += 1) {
    for (let b = a + 1; b < drawn.length; b += 1) {
      const one = drawn[a];
      const another = drawn[b];
      expect(one, `estilos ${a + 1} e ${b + 1} desenham igual`).not.toEqual(another);

      const beyondWeight =
        one.fontSize !== another.fontSize ||
        one.color !== another.color ||
        one.lineHeight !== another.lineHeight;
      expect(beyondWeight, `estilos ${a + 1} e ${b + 1} só diferem no peso da fonte`).toBe(true);
    }
  }
});
