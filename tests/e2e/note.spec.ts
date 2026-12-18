import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createNoteOn, seedOutline } from './helpers';

/**
 * A descrição da linha na tela real: só existe onde foi pedida, começa
 * escondida quando já está gravada, e esconder nunca é apagar.
 *
 * Revelada, ela é texto lido num card. O campo aparece quando o autor diz que
 * vai escrever — duplo clique no card, ou o botão nomeado ao lado — e some
 * quando ele clica fora.
 */

async function waitSaved(page: Page) {
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado');
}

test('AC-noteon-19 — linha sem descrição não mostra campo nenhum até ser pedida', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Descrição: só onde foi pedida');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 }
  ]);
  await page.reload();

  // Nenhuma das duas linhas tem campo, controle ou painel de descrição.
  await expect(page.getByTestId('descricao-linha-1')).toHaveCount(0);
  await expect(page.getByTestId('descricao-linha-2')).toHaveCount(0);
  await expect(page.locator('.campo-descricao')).toHaveCount(0);

  // Pedir a descrição da linha 2 abre o campo só nela.
  await page.getByTestId('pedir-descricao-2').click();
  await expect(page.getByTestId('descricao-linha-2').locator('.campo-descricao')).toBeVisible();
  await expect(page.getByTestId('descricao-linha-1')).toHaveCount(0);

  // O campo é nomeado pelo nível e pelo número de leitura da linha, e o cursor
  // já está nele.
  await expect(page.getByLabel('Descrição do Item 1', { exact: true })).toBeVisible();
  await expect(page.locator('.campo-descricao')).toBeFocused();
});

test('AC-noteon-20 — descrição gravada mostra o controle nomeado e começa escondida', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Descrição: começa escondida');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0, description: 'O que o aluno precisa saber antes' }
  ]);
  await page.reload();

  const toggle = page.getByTestId('alternar-descricao-1');
  await expect(toggle).toBeVisible();
  // A ação é nomeada em texto, não só por ícone.
  await expect(toggle).toHaveText('mostrar descrição');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  // Começa escondida: nem o card nem o campo estão na tela.
  await expect(page.locator('.cartao-descricao')).toHaveCount(0);
  await expect(page.locator('.campo-descricao')).toHaveCount(0);

  await toggle.click();
  await expect(toggle).toHaveText('esconder descrição');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');

  // Revelar mostra o texto lido, não um formulário aberto no meio da estrutura.
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText(
    'O que o aluno precisa saber antes'
  );
  await expect(page.locator('.campo-descricao')).toHaveCount(0);
});

test('a descrição revelada abre para edição no duplo clique e fecha ao clicar fora', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Descrição: card e campo');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0, description: 'Texto que se lê antes de editar' },
    { title: 'Aula 1', depth: 1 }
  ]);
  await page.reload();

  await page.getByTestId('alternar-descricao-1').click();
  const card = page.getByTestId('cartao-descricao-1');
  await expect(card).toBeVisible();

  // Duplo clique troca o card pelo campo, já com o cursor dentro e o texto lá.
  await card.dblclick();
  const field = page.locator('.campo-descricao');
  await expect(field).toHaveValue('Texto que se lê antes de editar');
  await expect(field).toBeFocused();
  await expect(card).toHaveCount(0);

  // O que foi digitado grava, e clicar fora devolve o card com o texto novo.
  await field.fill('Texto reescrito no campo');
  await waitSaved(page);
  await page.getByTestId('linha-2').locator('.titulo-linha').click();
  await expect(page.locator('.campo-descricao')).toHaveCount(0);
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText('Texto reescrito no campo');

  // E sobrevive a recarregar, começando escondida de novo.
  await page.reload();
  await page.getByTestId('alternar-descricao-1').click();
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText('Texto reescrito no campo');
});

test('o duplo clique é atalho: o botão nomeado abre o mesmo campo, e Esc fecha', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Descrição: editar é ação nomeada');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0, description: 'Texto gravado' }]);
  await page.reload();

  await page.getByTestId('alternar-descricao-1').click();

  // A ação é nomeada em texto, não só no gesto do mouse (AC-noteon-20).
  const edit = page.getByTestId('editar-descricao-1');
  await expect(edit).toHaveText('editar descrição');
  await edit.click();
  await expect(page.locator('.campo-descricao')).toBeFocused();
  // Com o campo aberto, o botão de editar sai: não há o que abrir duas vezes.
  await expect(page.getByTestId('editar-descricao-1')).toHaveCount(0);

  // `Esc` fecha o campo e devolve o card, sem tocar no que está gravado.
  await page.keyboard.press('Escape');
  await expect(page.locator('.campo-descricao')).toHaveCount(0);
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText('Texto gravado');
});

test('AC-noteon-21 — esconder e mostrar não alteram o que está gravado', async ({ page }) => {
  const id = await createNoteOn(page, 'Descrição: esconder não apaga');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0 }]);
  await page.reload();

  await page.getByTestId('pedir-descricao-1').click();
  await page.locator('.campo-descricao').fill('Texto que precisa sobreviver a esconder');
  await waitSaved(page);

  // Esconder, mostrar de novo: o texto continua igual, agora lido no card.
  await page.getByTestId('alternar-descricao-1').click();
  await expect(page.locator('.cartao-descricao')).toHaveCount(0);
  await expect(page.locator('.campo-descricao')).toHaveCount(0);
  await page.getByTestId('alternar-descricao-1').click();
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText(
    'Texto que precisa sobreviver a esconder'
  );

  // E sobrevive a fechar e reabrir o app, começando escondida de novo.
  await page.reload();
  await expect(page.getByTestId('alternar-descricao-1')).toHaveText('mostrar descrição');
  await page.getByTestId('alternar-descricao-1').click();
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText(
    'Texto que precisa sobreviver a esconder'
  );
});

test('AC-noteon-21 — apagar é ação nomeada, distinta de esconder, e passa pelo modal', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Descrição: apagar é outra coisa');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0, description: 'Texto a apagar' }]);
  await page.reload();

  await page.getByTestId('alternar-descricao-1').click();

  // Os dois controles existem, com rótulos distintos.
  await expect(page.getByTestId('alternar-descricao-1')).toHaveText('esconder descrição');
  await expect(page.getByTestId('apagar-descricao-1')).toHaveText('apagar descrição');

  // Apagar perde conteúdo, então confirma pelo modal do design system.
  await page.getByTestId('apagar-descricao-1').click();
  const modal = page.getByTestId('modal');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('Esconder a descrição guarda o texto');

  // Esc cancela e o texto continua lá.
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText('Texto a apagar');

  await page.getByTestId('apagar-descricao-1').click();
  await page.getByTestId('modal').getByRole('button', { name: 'Apagar descrição' }).click();
  await waitSaved(page);

  // Sem descrição, a linha volta a não mostrar campo nem controle.
  await expect(page.getByTestId('descricao-linha-1')).toHaveCount(0);
  await expect(page.getByTestId('pedir-descricao-1')).toBeVisible();

  await page.reload();
  await expect(page.getByTestId('descricao-linha-1')).toHaveCount(0);
});

test('a revelação é indexada pela linha, não pela posição dela na lista', async ({ page }) => {
  const id = await createNoteOn(page, 'Descrição: revelação segue a linha');
  await seedOutline(page, id, [
    { title: 'Primeira', depth: 0, description: 'Descrição da primeira' },
    { title: 'Segunda', depth: 0, description: 'Descrição da segunda' }
  ]);
  await page.reload();

  // Revela só a primeira.
  await page.getByTestId('alternar-descricao-1').click();
  await expect(page.getByTestId('alternar-descricao-1')).toHaveText('esconder descrição');
  await expect(page.getByTestId('alternar-descricao-2')).toHaveText('mostrar descrição');

  // Descer a primeira: a revelação vai junto com ela, não fica na posição 1.
  await page.getByTestId('descer-1').click();
  await waitSaved(page);

  await expect(page.getByTestId('linha-2').locator('.titulo-linha')).toHaveValue('Primeira');
  await expect(page.getByTestId('alternar-descricao-2')).toHaveText('esconder descrição');
  await expect(page.getByTestId('alternar-descricao-1')).toHaveText('mostrar descrição');
});

test('AC-noteon-31 — a revelação não anima com prefers-reduced-motion', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();

  const id = await createNoteOn(page, 'Descrição: sem animação');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0, description: 'Texto revelado' }]);
  await page.reload();

  await page.getByTestId('alternar-descricao-1').click();
  const field = page.getByTestId('cartao-descricao-1');
  await expect(field).toBeVisible();

  // Nenhuma transição nem animação sobrevive ao bloco de reduced-motion.
  const motion = await field.evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      transition: computed.transitionDuration,
      animation: computed.animationDuration
    };
  });
  expect(Number.parseFloat(motion.transition)).toBeLessThanOrEqual(0.001);
  expect(Number.parseFloat(motion.animation)).toBeLessThanOrEqual(0.001);

  await context.close();
});
