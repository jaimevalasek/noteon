import { expect, test } from '@playwright/test';

/**
 * Smoke de producao do destaque: dirige o `pnpm dev` que ja esta no ar, sobre o
 * `data/noteon.db` real do dono — o mesmo banco que estava na versao 1 antes
 * desta entrega, entao a migracao aditiva e exercitada de verdade.
 */
test('destaque — marcar, ordenar, renomear o nivel, trocar a cor e o rotulo proprio', async ({
  page
}) => {
  await page.goto('/');
  await expect(page.getByTestId('noteons-lista')).toBeVisible();

  // O NoteOn do dono, que ja existia antes da migracao, continua na lista.
  const existing = await page.locator('.linha-noteon .nome').allInnerTexts();
  console.log(`[smoke] catalogo depois da migracao: ${JSON.stringify(existing)}`);
  expect(existing.length).toBeGreaterThan(0);

  // Dois NoteOns descartaveis para a prova.
  const ids: string[] = [];
  for (const title of ['QA destaque — curso antigo', 'QA destaque — curso recente']) {
    await page.goto('/#/noteons');
    await expect(page.getByTestId('noteons-lista')).toBeVisible();
    await page.getByTestId('acao-criar-noteon').click();
    await page.getByLabel('Nome do NoteOn').fill(title);
    await page.getByRole('button', { name: 'Criar', exact: true }).click();
    await expect(page).toHaveURL(/#\/noteon\//);
    ids.push((page.url().split('#/noteon/')[1] ?? '').split('?')[0]);
  }
  const [older, newer] = ids;

  await page.goto('/#/noteons');
  await expect(page.getByTestId('noteons-lista')).toBeVisible();

  // Marcar o mais antigo como super destaque: ele sobe na hora.
  await page.getByTestId(`destaque-${older}`).selectOption('2');
  await expect(page.locator('.linha-noteon').first()).toContainText('QA destaque — curso antigo');

  const olderRow = page.locator('.linha-noteon', { hasText: 'QA destaque — curso antigo' });
  await expect(olderRow).toHaveAttribute('data-highlight', '2');
  await expect(olderRow).toHaveAttribute('data-color', 'gold');
  await expect(olderRow.getByTestId('marca-destaque')).toHaveText('Super destaque');

  // O mais recente vira destaque simples e fica entre o super e os normais.
  await page.getByTestId(`destaque-${newer}`).selectOption('1');
  const order = await page.locator('.linha-noteon .nome').allInnerTexts();
  expect(order.indexOf('QA destaque — curso antigo')).toBeLessThan(
    order.indexOf('QA destaque — curso recente')
  );
  console.log(`[smoke] ordem com destaque: ${JSON.stringify(order)}`);

  // Renomear o nivel alcanca todo NoteOn dele.
  await page.getByTestId('acao-niveis-destaque').click();
  await page.getByTestId('nivel-2').locator('input').fill('Lancando agora');
  await page.getByTestId('nivel-2').getByTestId('cor-green').click();
  await page.getByRole('button', { name: 'Gravar níveis' }).click();
  await expect(olderRow.getByTestId('marca-destaque')).toHaveText('Lancando agora');
  await expect(olderRow).toHaveAttribute('data-color', 'green');

  // Rotulo proprio vence o padrao so naquele NoteOn.
  await page.getByTestId(`rotulo-${older}`).click();
  await page.getByLabel('Rótulo deste NoteOn').fill('Regravar aula 3');
  await page.getByRole('button', { name: 'Gravar rótulo' }).click();
  await expect(olderRow.getByTestId('marca-destaque')).toHaveText('Regravar aula 3');

  await page.screenshot({
    path: '.aioson/context/features/highlight/qa-evidence/shots/catalogo-destaque.png',
    fullPage: true
  });

  // Tudo sobrevive a recarregar: esta e a prova de que gravou no disco.
  await page.reload();
  await expect(olderRow.getByTestId('marca-destaque')).toHaveText('Regravar aula 3');
  await expect(olderRow).toHaveAttribute('data-color', 'green');

  // Limpeza: devolve os niveis ao padrao e apaga os descartaveis.
  await page.request.put('/api/highlight-tiers', {
    data: {
      tiers: [
        { level: 2, label: 'Super destaque', color: 'gold' },
        { level: 1, label: 'Destaque', color: 'sky' }
      ]
    }
  });
  for (const id of ids) await page.request.delete(`/api/noteons/${id}`);
  console.log('[smoke] descartaveis apagados e niveis devolvidos ao padrao');
});
