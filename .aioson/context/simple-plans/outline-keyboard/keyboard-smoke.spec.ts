import { expect, test } from '@playwright/test';

/**
 * Smoke do teclado no app real: montar um curso de tres niveis sem tocar no
 * mouse, do jeito que o dono pediu. Roda contra o `pnpm dev` que ja esta no ar.
 */
test('teclado — montar tres niveis sem mouse, e a estrutura sobreviver ao reload', async ({
  page
}) => {
  await page.goto('/');
  await expect(page.getByTestId('noteons-lista')).toBeVisible();
  await page.getByTestId('acao-criar-noteon').click();
  await page.getByLabel('Nome do NoteOn').fill('QA teclado — Curso pelo teclado');
  await page.getByRole('button', { name: 'Criar', exact: true }).click();
  await expect(page).toHaveURL(/#\/noteon\//);
  const noteonId = (page.url().split('#/noteon/')[1] ?? '').split('?')[0];

  await page.getByTestId('escrever-primeiro-modulo').click();
  const line = (n: number) => page.locator(`[data-testid="linha-${n}"] input.titulo-linha`);

  // Modulo 1
  await expect(line(1)).toBeFocused();
  await line(1).pressSequentially('Fundamentos de React');

  // Enter escreve a irma; Alt+seta desce para Item.
  await line(1).press('Enter');
  await expect(line(2)).toBeFocused();
  await line(2).pressSequentially('O que e um componente');
  await line(2).press('Alt+ArrowRight');
  await expect(page.getByTestId('linha-2')).toHaveAttribute('data-level', '1');

  // A irma nasce no nivel do Item; a terceira desce para Subitem.
  await line(2).press('Enter');
  await line(3).pressSequentially('Props na pratica');
  await line(3).press('Enter');
  await line(4).pressSequentially('Prop obrigatoria x opcional');
  await line(4).press('Alt+ArrowRight');
  await expect(page.getByTestId('linha-4')).toHaveAttribute('data-level', '2');

  // De volta ao topo: Alt+seta recua ate Modulo.
  await line(4).press('Enter');
  await line(5).pressSequentially('Estado e eventos');
  await line(5).press('Alt+ArrowLeft');
  await line(5).press('Alt+ArrowLeft');
  await expect(page.getByTestId('linha-5')).toHaveAttribute('data-level', '0');

  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado');
  await page.screenshot({
    path: '.aioson/context/simple-plans/outline-keyboard/shots/teclado.png',
    fullPage: true
  });

  await page.reload();
  await expect(page.getByTestId('noteon-estrutura')).toBeVisible();
  const shape = await page.locator('.linha-estrutura').evaluateAll((rows) =>
    rows.map((row) => {
      const level = row.getAttribute('data-level');
      const input = row.querySelector('input.titulo-linha') as HTMLInputElement | null;
      return `${level}:${input?.value ?? ''}`;
    })
  );
  console.log(`[teclado] estrutura no disco: ${JSON.stringify(shape, null, 0)}`);
  expect(shape).toEqual([
    '0:Fundamentos de React',
    '1:O que e um componente',
    '1:Props na pratica',
    '2:Prop obrigatoria x opcional',
    '0:Estado e eventos'
  ]);

  await page.request.delete(`/api/noteons/${noteonId}`);
});
