import { expect, test } from '@playwright/test';
import { createNoteOn, goToCatalog } from './helpers';

/**
 * O catálogo do NoteOn dirigido pela tela real: criar, renomear, abrir e
 * excluir pelo modal do design system.
 */

/**
 * A suíte inteira compartilha um banco só, e este é o único caso que precisa do
 * catálogo vazio. Amarrá-lo à ordem dos arquivos o quebraria assim que outra
 * suíte passasse a rodar antes, então ele encena a lista vazia na própria rota
 * e dirige o estado vazio real da tela. Que o servidor devolva lista vazia num
 * banco novo é conferido em `tests/api/noteons.test.ts`.
 */
test('AC-noteon-01 — sem nenhum NoteOn a tela convida a criar o primeiro', async ({ page }) => {
  await page.route('**/api/noteons', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        workspaces: [
          {
            id: 'ws-vazio',
            title: 'Meus cursos',
            description: '',
            noteonCount: 0,
            createdAt: '2026-08-01T10:00:00.000Z',
            updatedAt: '2026-08-01T10:00:00.000Z'
          }
        ],
        workspaceId: 'ws-vazio',
        noteons: [],
        tiers: []
      })
    });
  });

  await goToCatalog(page);
  await expect(page.getByTestId('estado-vazio-noteons')).toBeVisible();
  await expect(page.getByTestId('criar-primeiro-noteon')).toHaveText('Criar o primeiro NoteOn');
  await expect(page.locator('.linha-noteon')).toHaveCount(0);
});

test('AC-noteon-01 — a lista traz os NoteOns do atualizado mais recente ao mais antigo', async ({
  page
}) => {
  await createNoteOn(page, 'Ordem: curso antigo');
  await createNoteOn(page, 'Ordem: curso novo');
  await goToCatalog(page);

  const names = await page.locator('.linha-noteon .nome').allInnerTexts();
  const older = names.indexOf('Ordem: curso antigo');
  const newer = names.indexOf('Ordem: curso novo');
  expect(newer).toBeGreaterThanOrEqual(0);
  expect(newer).toBeLessThan(older);
});

test('AC-noteon-02 — nome vazio é recusado no próprio campo, com aria-invalid', async ({ page }) => {
  await goToCatalog(page);
  await page.getByTestId('acao-criar-noteon').click();
  await page.getByRole('button', { name: 'Criar', exact: true }).click();

  const field = page.getByLabel('Nome do NoteOn');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('.erro-campo')).toContainText('Dê um nome ao NoteOn');
  // Nada foi criado e o modal continua aberto com o foco no campo.
  await expect(page.getByTestId('modal')).toBeVisible();
  await expect(field).toBeFocused();
});

test('AC-noteon-02 — nome acima de 120 caracteres é recusado antes de gravar', async ({ page }) => {
  await goToCatalog(page);
  // O `maxLength` do campo trunca a digitação; quem decide de verdade é a rota,
  // então o teste manda o nome longo por ela e confere a recusa nomeada.
  const response = await page.request.post('/api/noteons', {
    data: { title: 'x'.repeat(121) }
  });
  expect(response.status()).toBe(422);
  const body = await response.json();
  expect(body.fields[0].field).toBe('title');
  expect(body.fields[0].message).toContain('120');
});

test('AC-noteon-04 — NoteOn sem capa mostra o lugar neutro, nunca imagem quebrada', async ({
  page
}) => {
  await createNoteOn(page, 'Curso sem capa nenhuma');
  await goToCatalog(page);
  const row = page.locator('.linha-noteon', { hasText: 'Curso sem capa nenhuma' });
  await expect(row.getByTestId('capa-vazia')).toBeVisible();
});

test('AC-noteon-04 — capa que falha ao carregar cai no mesmo lugar neutro', async ({ page }) => {
  await createNoteOn(page, 'Curso com capa quebrada', 'nao-existe-no-disco.png');
  await goToCatalog(page);
  const row = page.locator('.linha-noteon', { hasText: 'Curso com capa quebrada' });
  await expect(row.getByTestId('capa-vazia')).toBeVisible();
  await expect(row.getByTestId('capa-imagem')).toHaveCount(0);
});

test('AC-noteon-02 — renomear grava o novo nome na lista', async ({ page }) => {
  await createNoteOn(page, 'Curso com nome provisório');
  await goToCatalog(page);
  const row = page.locator('.linha-noteon', { hasText: 'Curso com nome provisório' });
  await row.getByRole('button', { name: 'Renomear' }).click();
  await page.getByLabel('Nome do NoteOn').fill('Curso com nome definitivo');
  await page.getByTestId('modal').getByRole('button', { name: 'Renomear', exact: true }).click();

  await expect(page.locator('.linha-noteon', { hasText: 'Curso com nome definitivo' })).toBeVisible();
  await expect(page.locator('.linha-noteon', { hasText: 'Curso com nome provisório' })).toHaveCount(
    0
  );
});

test('AC-noteon-05 — excluir passa pelo modal, e Esc cancela sem excluir', async ({ page }) => {
  await createNoteOn(page, 'Curso que sobrevive ao Esc');
  await goToCatalog(page);
  const row = page.locator('.linha-noteon', { hasText: 'Curso que sobrevive ao Esc' });
  await row.getByRole('button', { name: 'Apagar' }).click();

  const modal = page.getByTestId('modal');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('Curso que sobrevive ao Esc');
  await expect(modal).toContainText('não pode ser desfeita');

  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(row).toBeVisible();
});

test('AC-noteon-05 — confirmar no modal apaga o NoteOn de verdade', async ({ page }) => {
  await createNoteOn(page, 'Curso que vai embora');
  await goToCatalog(page);
  const row = page.locator('.linha-noteon', { hasText: 'Curso que vai embora' });
  await row.getByRole('button', { name: 'Apagar' }).click();
  await page.getByTestId('modal').getByRole('button', { name: 'Apagar NoteOn' }).click();

  await expect(row).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.linha-noteon', { hasText: 'Curso que vai embora' })).toHaveCount(0);
});

test('AC-noteon-05 — nenhum diálogo nativo do browser participa da exclusão', async ({ page }) => {
  await createNoteOn(page, 'Curso sem confirm nativo');
  await goToCatalog(page);

  let nativeDialog = false;
  page.on('dialog', (dialog) => {
    nativeDialog = true;
    void dialog.dismiss();
  });

  const row = page.locator('.linha-noteon', { hasText: 'Curso sem confirm nativo' });
  await row.getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByTestId('modal')).toBeVisible();
  expect(nativeDialog).toBe(false);
});

test('AC-noteon-36 — abrir leva à estrutura, voltar traz a lista, recarregar reabre', async ({
  page
}) => {
  await createNoteOn(page, 'Curso que abre e volta');
  await goToCatalog(page);
  const row = page.locator('.linha-noteon', { hasText: 'Curso que abre e volta' });
  await row.getByRole('button', { name: 'Abrir' }).click();

  await expect(page).toHaveURL(/#\/noteon\//);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Curso que abre e volta' })
  ).toBeVisible();

  // Recarregar na rota do NoteOn reabre aquele NoteOn.
  await page.reload();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Curso que abre e volta' })
  ).toBeVisible();

  await page.getByRole('button', { name: '← Todos os NoteOns' }).click();
  await expect(page.getByTestId('noteons-lista')).toBeVisible();
});

test('AC-noteon-36 — rota de NoteOn que não existe mostra aviso, não tela em branco', async ({
  page
}) => {
  await page.goto('/#/noteon/nao-existe-mesmo');
  const notice = page.getByTestId('noteon-inexistente');
  await expect(notice).toBeVisible();
  await expect(notice).toContainText('Este NoteOn não existe mais');
  await notice.getByRole('button', { name: '← Todos os NoteOns' }).click();
  await expect(page.getByTestId('noteons-lista')).toBeVisible();
});

test('AC-noteon-35 — a lista mostra o esqueleto antes do conteúdo, sem salto de layout', async ({
  page
}) => {
  await page.route('**/api/noteons', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600));
    await route.continue();
  });

  await page.goto('/#/noteons');
  await expect(page.getByTestId('estado-loading')).toBeVisible();
  await expect(page.getByTestId('noteons-lista')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('estado-loading')).toBeHidden();
});
