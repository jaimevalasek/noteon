import { expect, test } from '@playwright/test';
import { createNoteOn, goToCatalog } from './helpers';

/**
 * Nada do que o autor montou se perde: os dados vivem em disco, o boot mostra
 * carregamento em vez de vazio, e a falha de escrita aparece na tela sem apagar
 * o que foi digitado.
 */

test('AC-noteon-06 — o NoteOn criado sobrevive a recarregar o app', async ({ page }) => {
  await createNoteOn(page, 'Curso que precisa sobreviver');

  await page.reload();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Curso que precisa sobreviver' })
  ).toBeVisible();

  await goToCatalog(page);
  await expect(
    page.locator('.linha-noteon', { hasText: 'Curso que precisa sobreviver' })
  ).toBeVisible();
});

test('AC-noteon-06 — nenhum dado do produto vai para o localStorage', async ({ page }) => {
  await createNoteOn(page, 'Curso fora do localStorage');

  const storage = await page.evaluate(() => ({
    local: Object.entries(window.localStorage),
    session: Object.entries(window.sessionStorage)
  }));
  expect(storage.local).toEqual([]);
  expect(storage.session).toEqual([]);
});

test('AC-noteon-33 — falha de escrita aparece na tela e preserva o que foi digitado', async ({
  page
}) => {
  await goToCatalog(page);

  // O backend recusa a gravação: nada pode ser dado como salvo.
  await page.route('**/api/noteons', async (route) => {
    if (route.request().method() !== 'POST') return route.continue();
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 500,
        code: 'internal_error',
        message: 'disco cheio',
        fields: []
      })
    });
  });

  await page.getByTestId('acao-criar-noteon').click();
  await page.getByLabel('Nome do NoteOn').fill('Curso que não vai salvar');
  await page.getByRole('button', { name: 'Criar', exact: true }).click();

  const banner = page.getByTestId('faixa-erro');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('criar o NoteOn');
  // O que o autor digitou continua no formulário.
  await expect(page.getByLabel('Nome do NoteOn')).toHaveValue('Curso que não vai salvar');
  await expect(page).toHaveURL(/#\/noteons/);
});

test('AC-noteon-33 — falha ao carregar a lista oferece tentar de novo', async ({ page }) => {
  // A leitura do boot e a da lista são a mesma rota, então o teste liga a falha
  // só depois de o app já ter subido: o aviso conferido é o da lista, não o de
  // abrir o app. Entrar por uma rota de NoteOn deixa a lista ainda por montar.
  let shouldFail = false;
  await page.route('**/api/noteons', async (route) => {
    if (!shouldFail || route.request().method() !== 'GET') return route.continue();
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ status: 500, code: 'internal_error', message: 'disco cheio', fields: [] })
    });
  });

  await page.goto('/#/noteon/nao-existe-para-este-teste');
  await expect(page.getByTestId('noteon-inexistente')).toBeVisible();

  shouldFail = true;
  await page.getByTestId('noteon-inexistente').getByRole('button').click();

  const banner = page.getByTestId('faixa-erro');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('carregar os NoteOns');

  shouldFail = false;
  await banner.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByTestId('noteons-lista')).toBeVisible({ timeout: 10_000 });
});

test('AC-noteon-33 — backend fora do ar é dito na tela, não engolido', async ({ page }) => {
  await page.route('**/api/noteons', (route) => route.abort('connectionrefused'));
  await page.goto('/#/noteons');

  const banner = page.getByTestId('faixa-erro');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('abrir o NoteOn');
  await expect(banner).toContainText('não conseguiu falar com o próprio servidor');
});
