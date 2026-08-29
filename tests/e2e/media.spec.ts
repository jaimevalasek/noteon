import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createNoteOn, effectiveOpacity, movePointerAway, seedOutline } from './helpers';

/**
 * A mídia da linha na tela real: um link só, tocando por cima da estrutura, com
 * saída para fora quando o site recusa o quadro e erro nomeado quando não abre.
 */

async function waitSaved(page: Page) {
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado');
}

test('AC-noteon-22 — a linha guarda um link e passa a mostrar o acesso à mídia', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Mídia: acesso na linha');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 }
  ]);
  await page.reload();

  // Sem link, não há acesso à mídia em nenhuma das linhas.
  await expect(page.getByTestId('abrir-midia-1')).toHaveCount(0);
  await expect(page.getByTestId('abrir-midia-2')).toHaveCount(0);

  await page.getByTestId('pedir-midia-2').click();
  await page.getByTestId('midia-linha-2').locator('.campo-midia').fill('https://youtu.be/noteon123');
  await waitSaved(page);

  // Só a linha 2 ganhou o acesso, e ele sobrevive a recarregar.
  await expect(page.getByTestId('abrir-midia-2')).toBeVisible();
  await expect(page.getByTestId('abrir-midia-1')).toHaveCount(0);

  await page.reload();
  await expect(page.getByTestId('abrir-midia-2')).toBeVisible();

  // O critério diz que a linha MOSTRA o acesso, e quem lê a estrutura está com
  // o mouse longe dela. `toBeVisible()` sozinho não prova isso: ele passa com
  // `opacity: 0`, que foi exatamente como o acesso já esteve escondido dentro
  // do grupo de controles.
  await movePointerAway(page);
  expect(await effectiveOpacity(page.getByTestId('abrir-midia-2'))).toBeGreaterThan(0.5);
  // E o acesso nomeia a ação em texto, não só por ícone.
  await expect(page.getByTestId('abrir-midia-2')).toContainText('assistir mídia');
});

test('AC-noteon-22 — a linha guarda no máximo um link: gravar de novo troca o que havia', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Mídia: um link só');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0, mediaUrl: 'https://youtu.be/primeiro' }
  ]);
  await page.reload();

  await expect(page.getByTestId('abrir-midia-1')).toHaveCount(1);

  await page.getByTestId('pedir-midia-1').click();
  const field = page.getByTestId('midia-linha-1').locator('.campo-midia');
  await expect(field).toHaveValue('https://youtu.be/primeiro');
  await field.fill('https://youtu.be/segundo');
  await waitSaved(page);

  await page.reload();
  await expect(page.getByTestId('abrir-midia-1')).toHaveCount(1);
  await page.getByTestId('pedir-midia-1').click();
  await expect(page.getByTestId('midia-linha-1').locator('.campo-midia')).toHaveValue(
    'https://youtu.be/segundo'
  );
});

test('AC-noteon-23 — as quatro formas do YouTube tocam em embed sem cookie de rastreio', async ({
  page
}) => {
  const forms = [
    { link: 'https://www.youtube.com/watch?v=noteon123', name: 'Forma watch' },
    { link: 'https://youtu.be/noteon123', name: 'Forma youtu.be' },
    { link: 'https://www.youtube.com/embed/noteon123', name: 'Forma embed' },
    { link: 'https://www.youtube.com/shorts/noteon123', name: 'Forma shorts' }
  ];

  const id = await createNoteOn(page, 'Mídia: formas do YouTube');
  await seedOutline(
    page,
    id,
    forms.map((form) => ({ title: form.name, depth: 0, mediaUrl: form.link }))
  );
  await page.reload();

  for (const [index, form] of forms.entries()) {
    await page.getByTestId(`abrir-midia-${index + 1}`).click();
    const modal = page.getByTestId('modal');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(form.name);
    await expect(page.getByTestId('midia-iframe')).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/noteon123'
    );
    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
  }
});

test('AC-noteon-24 — Esc e clique fora fecham e devolvem o autor à mesma linha', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Mídia: foco volta para a linha');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula com vídeo', depth: 1, mediaUrl: 'https://youtu.be/noteon123' }
  ]);
  await page.reload();

  const access = page.getByTestId('abrir-midia-2');

  await access.click();
  await expect(page.getByTestId('modal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('modal')).toBeHidden();
  await expect(access).toBeFocused();

  // E o mesmo pelo clique fora do modal.
  await access.click();
  const modal = page.getByTestId('modal');
  await expect(modal).toBeVisible();
  await page.locator('.modal-fundo').click({ position: { x: 8, y: 8 } });
  await expect(modal).toBeHidden();
  await expect(access).toBeFocused();
});

test('AC-noteon-24 — o modal sempre oferece sair para nova janela em origem web', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Mídia: saída para fora');
  await seedOutline(page, id, [
    { title: 'Aula em site que recusa o quadro', depth: 0, mediaUrl: 'https://exemplo.test/aula' }
  ]);
  await page.reload();

  await page.getByTestId('abrir-midia-1').click();
  const exitLink = page.getByTestId('abrir-em-nova-janela');
  await expect(exitLink).toBeVisible();
  await expect(exitLink).toHaveText('Abrir em nova janela');
  await expect(exitLink).toHaveAttribute('href', 'https://exemplo.test/aula');
  await expect(exitLink).toHaveAttribute('rel', 'noreferrer noopener');
  await expect(exitLink).toHaveAttribute('target', '_blank');
});

test('AC-noteon-24 — mídia que não carrega vira erro nomeando a linha, nunca modal em branco', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Mídia: quadro que não carrega');
  await seedOutline(page, id, [
    { title: 'Aula que não abre', depth: 0, mediaUrl: 'https://exemplo.test/nunca-carrega' }
  ]);
  await page.reload();

  // O quadro nunca termina de carregar: o vigia troca a mídia pelo erro.
  await page.route('https://exemplo.test/**', () => {
    /* deixa a requisição pendente de propósito */
  });

  await page.getByTestId('abrir-midia-1').click();
  const failure = page.getByTestId('erro-midia');
  await expect(failure).toBeVisible({ timeout: 10_000 });
  await expect(failure).toContainText('Aula que não abre');
  // O modal nunca fica em branco: erro nomeado mais a saída para fora.
  await expect(page.getByTestId('abrir-em-nova-janela')).toBeVisible();
});

test('AC-noteon-25 — link inválido é recusado com o erro na própria linha', async ({ page }) => {
  const id = await createNoteOn(page, 'Mídia: link inválido');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0 }]);
  await page.reload();

  await page.getByTestId('pedir-midia-1').click();
  const field = page.getByTestId('midia-linha-1').locator('.campo-midia');

  for (const rejected of ['C:\\Users\\autor\\aula.mp4', '../../package.json']) {
    await field.fill(rejected);
    await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByTestId('midia-linha-1').locator('.erro-campo')).toContainText(
      'pasta de mídia do app'
    );
    // Nada foi gravado: a linha continua sem acesso à mídia.
    await expect(page.getByTestId('abrir-midia-1')).toHaveCount(0);
  }

  // O servidor recusa por conta própria, mesmo sem passar pela tela.
  const refused = await page.request.put(`/api/noteons/${id}/outline`, {
    data: {
      nodes: [
        {
          id: '',
          title: 'Fundamentos',
          depth: 0,
          style: 'h2',
          styleLocked: false,
          description: '',
          mediaUrl: 'C:\\Users\\autor\\aula.mp4'
        }
      ]
    }
  });
  expect(refused.status()).toBe(422);
  expect((await refused.json()).fields[0].field).toBe('nodes.0.mediaUrl');

  // Link válido passa e a linha ganha o acesso.
  await field.fill('https://youtu.be/noteon123');
  await expect(field).not.toHaveAttribute('aria-invalid', 'true');
  await waitSaved(page);
  await expect(page.getByTestId('abrir-midia-1')).toBeVisible();
});

test('AC-noteon-31 — o modal de mídia não anima com prefers-reduced-motion', async ({
  browser
}) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();

  const id = await createNoteOn(page, 'Mídia: sem animação');
  await seedOutline(page, id, [
    { title: 'Aula com vídeo', depth: 0, mediaUrl: 'https://youtu.be/noteon123' }
  ]);
  await page.reload();

  await page.getByTestId('abrir-midia-1').click();
  const modal = page.locator('.modal');
  await expect(modal).toBeVisible();

  const motion = await modal.evaluate((element) => {
    const computed = getComputedStyle(element);
    return { animation: computed.animationDuration, transition: computed.transitionDuration };
  });
  expect(Number.parseFloat(motion.animation)).toBeLessThanOrEqual(0.001);
  expect(Number.parseFloat(motion.transition)).toBeLessThanOrEqual(0.001);

  await context.close();
});
