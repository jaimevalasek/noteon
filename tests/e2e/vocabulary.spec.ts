import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createNoteOn, goToCatalog } from './helpers';

/**
 * AC-noteon-27 — nenhuma tela entregue cita o app anterior nem o vocabulário de
 * live. A varredura roda no DOM real, não no fonte.
 */

const FORBIDDEN = [
  /\bclave\b/i,
  /\bpauta[s]?\b/i,
  /\bbloco[s]?\b/i,
  /\bponto[s]?\b/i,
  /\bresgate[s]?\b/i,
  /\bpalco\b/i,
  /\bbancada\b/i,
  /\bacervo\b/i,
  /\bao ar\b/i
];

async function assertCleanVocabulary(page: Page, screen: string) {
  const text = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
  for (const term of FORBIDDEN) {
    expect(text, `${screen} usa ${term}`).not.toMatch(term);
  }
}

test('as telas do produto falam o vocabulário do NoteOn', async ({ page }) => {
  await goToCatalog(page);
  await expect(page.getByRole('heading', { level: 1, name: 'NoteOns' })).toBeVisible();
  await assertCleanVocabulary(page, 'Catálogo');

  await createNoteOn(page, 'Curso do vocabulário');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Curso do vocabulário' })
  ).toBeVisible();
  await assertCleanVocabulary(page, 'NoteOn aberto');

  // O formulário fala Nome do NoteOn e Capa, não título de live nem etiqueta.
  await goToCatalog(page);
  await page.getByTestId('acao-criar-noteon').click();
  const modal = page.getByTestId('modal');
  await expect(modal).toContainText('Criar NoteOn');
  await expect(modal).toContainText('Nome do NoteOn');
  await expect(modal).toContainText('Capa');
  await assertCleanVocabulary(page, 'Formulário de NoteOn');
  await page.keyboard.press('Escape');

  // O modal de exclusão nomeia o NoteOn e a consequência.
  const row = page.locator('.linha-noteon', { hasText: 'Curso do vocabulário' });
  await row.getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByTestId('modal')).toContainText('Apagar o NoteOn');
  await assertCleanVocabulary(page, 'Modal de exclusão');
  await page.keyboard.press('Escape');
});

test('a marca e a navegação do app são do NoteOn', async ({ page }) => {
  await goToCatalog(page);
  await expect(page.locator('#topbar .wordmark')).toHaveText('NoteOn');
  await expect(page.locator('#topbar nav button')).toHaveText(['NoteOns']);
  await expect(page).toHaveTitle('NoteOn');
});
