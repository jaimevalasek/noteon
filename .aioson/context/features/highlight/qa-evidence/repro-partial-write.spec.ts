import { expect, test } from '@playwright/test';

/**
 * Reproducao dirigida na tela real do achado Q-01 do ciclo 1: o autor troca os
 * dois niveis de uma vez e erra o rotulo do segundo.
 *
 * Antes da correcao, a tela recusava e o primeiro nivel ja tinha ido para o
 * disco. Depois dela, este teste passa: a assercao do fim e o comportamento
 * correto, entao ele falha de novo se a escrita parcial voltar.
 */
test('niveis: recusar um nao deixa o outro gravado — tela e disco concordam', async ({
  page
}) => {
  await page.goto('/#/noteons');
  await expect(page.getByTestId('noteons-lista')).toBeVisible();

  await page.getByTestId('acao-niveis-destaque').click();
  // O autor edita os dois de uma vez: renomeia o super destaque e apaga sem
  // querer o rotulo do destaque.
  await page.getByTestId('nivel-2').locator('input').fill('Lancando agora');
  await page.getByTestId('nivel-2').getByTestId('cor-lilac').click();
  await page.getByTestId('nivel-1').locator('input').fill('');
  await page.getByRole('button', { name: 'Gravar níveis' }).click();

  // A tela diz que nao gravou: erro no campo, modal aberto.
  await expect(page.getByTestId('nivel-1').locator('.erro-campo')).toBeVisible();
  await expect(page.getByTestId('modal')).toBeVisible();

  // O autor desiste, acreditando que nada foi gravado.
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await expect(page.getByTestId('modal')).toHaveCount(0);

  // Mas o disco discorda: o nivel 2 ja tinha ido.
  const onDisk = await (await page.request.get('/api/noteons')).json();
  const level2 = onDisk.tiers.find((tier: { level: number }) => tier.level === 2);
  console.log(`[repro] nivel 2 no disco depois do "cancelar": ${JSON.stringify(level2)}`);

  await page.reload();
  await page.getByTestId('acao-niveis-destaque').click();
  const shown = await page.getByTestId('nivel-2').locator('input').inputValue();
  console.log(`[repro] rotulo do nivel 2 depois de recarregar: ${JSON.stringify(shown)}`);
  await page.screenshot({
    path: '.aioson/context/features/highlight/qa-evidence/shots/repro-escrita-parcial.png',
    fullPage: false
  });

  // Limpeza: devolve o padrao.
  await page.request.put('/api/highlight-tiers', {
    data: {
      tiers: [
        { level: 2, label: 'Super destaque', color: 'gold' },
        { level: 1, label: 'Destaque', color: 'sky' }
      ]
    }
  });

  expect(shown, 'o rotulo gravado apesar da recusa na tela').toBe('Super destaque');
});
