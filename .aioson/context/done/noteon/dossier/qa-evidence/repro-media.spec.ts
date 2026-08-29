import { expect, test } from '@playwright/test';

/**
 * Reproducao dirigida de AC-noteon-22: "com o link preenchido a linha mostra o
 * acesso a midia". Verifica o que o autor enxerga sem passar o mouse na linha.
 *
 * A medida e a opacidade efetiva (a do elemento vezes a de cada ancestral),
 * porque `toBeVisible()` do Playwright passa com `opacity: 0` — foi assim que o
 * acesso ficou invisivel e mesmo assim verde na primeira entrega.
 */

async function effectiveOpacity(page, testId: string): Promise<number> {
  return page.getByTestId(testId).evaluate((element: Element) => {
    let opacity = 1;
    let current: Element | null = element;
    while (current) {
      opacity *= Number.parseFloat(window.getComputedStyle(current).opacity || '1');
      current = current.parentElement;
    }
    return opacity;
  });
}

test('AC-noteon-22 — o acesso a midia e visivel sem hover?', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('noteons-lista')).toBeVisible();
  await page.getByTestId('acao-criar-noteon').click();
  await page.getByLabel('Nome do NoteOn').fill('QA repro — acesso a midia');
  await page.getByRole('button', { name: 'Criar', exact: true }).click();
  await expect(page).toHaveURL(/#\/noteon\//);
  const noteonId = (page.url().split('#/noteon/')[1] ?? '').split('?')[0];

  // Semeia pela mesma rota de producao que a tela usa.
  const seeded = await page.request.put(`/api/noteons/${noteonId}/outline`, {
    data: {
      nodes: [
        {
          id: '',
          title: 'Aula com video',
          depth: 0,
          style: 'h2',
          styleLocked: false,
          description: '',
          mediaUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
        }
      ]
    }
  });
  expect(seeded.status()).toBe(200);

  await page.reload();
  await expect(page.getByTestId('linha-1')).toBeVisible();

  // Mouse bem longe da linha: o estado normal de quem esta lendo a estrutura.
  await page.mouse.move(5, 700);
  await page.waitForTimeout(400);

  const access = await effectiveOpacity(page, 'abrir-midia-1');
  // Um controle que mora no grupo de hover, medido no mesmo instante: e ele que
  // prova que a medida discrimina de verdade, em vez de passar por acidente.
  const hoverOnly = await effectiveOpacity(page, 'pedir-midia-1');
  console.log(`[repro] opacidade sem hover — acesso a midia: ${access} | controle de hover: ${hoverOnly}`);

  expect(access, 'o acesso a midia tem de estar visivel sem hover').toBeGreaterThan(0.5);
  expect(hoverOnly, 'o grupo de controles continua escondido ate o hover').toBeLessThan(0.05);

  // O acesso nomeia a acao em texto, nao so por icone.
  await expect(page.getByTestId('abrir-midia-1')).toContainText('assistir mídia');

  // E ele abre a midia de verdade, no modal do design system.
  await page.getByTestId('abrir-midia-1').click();
  await expect(page.getByTestId('modal')).toBeVisible();
  await expect(page.getByTestId('midia-iframe')).toHaveAttribute(
    'src',
    /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/
  );
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('abrir-midia-1')).toBeFocused();

  await page.screenshot({ path: '.aioson/context/features/noteon/qa-evidence/shots/repro-sem-hover.png', fullPage: false });

  await page.request.delete(`/api/noteons/${noteonId}`);
});
