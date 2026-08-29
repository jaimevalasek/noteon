import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import type { LineStyle } from '../../shared/types';

/** Passos comuns às suítes: montar um NoteOn real pela própria interface. */

/**
 * Opacidade real do elemento na tela, multiplicando a dele pela de cada
 * ancestral. `toBeVisible()` do Playwright passa com `opacity: 0` — ele mede
 * caixa e `visibility`, não o que o olho enxerga —, então um controle escondido
 * atrás de um pai transparente passaria despercebido num critério que promete
 * que a tela "mostra" alguma coisa.
 */
export async function effectiveOpacity(target: Locator): Promise<number> {
  return target.evaluate((element) => {
    let opacity = 1;
    let current: Element | null = element;
    while (current) {
      opacity *= Number.parseFloat(window.getComputedStyle(current).opacity || '1');
      current = current.parentElement;
    }
    return opacity;
  });
}

/** Tira o ponteiro de cima da lista: é assim que o autor lê a estrutura. */
export async function movePointerAway(page: Page): Promise<void> {
  await page.mouse.move(4, 4);
  await page.waitForTimeout(250);
}

/** Volta ao catálogo e espera a lista pintar. */
export async function goToCatalog(page: Page): Promise<void> {
  await page.goto('/#/noteons');
  await expect(page.getByTestId('noteons-lista')).toBeVisible();
}

/** Cria um NoteOn pelo formulário real e devolve o id da rota que ele abriu. */
export async function createNoteOn(
  page: Page,
  title: string,
  coverPath?: string
): Promise<string> {
  // Esperar a lista pintar antes de clicar: `goto` volta antes do primeiro
  // render, e sem esta espera o clique corre contra o esqueleto de carregamento.
  await goToCatalog(page);
  await page.getByTestId('acao-criar-noteon').click();
  await page.getByLabel('Nome do NoteOn').fill(title);
  if (coverPath) await page.getByLabel('Capa (opcional)').fill(coverPath);
  await page.getByRole('button', { name: 'Criar', exact: true }).click();
  await expect(page).toHaveURL(/#\/noteon\//);
  return (page.url().split('#/noteon/')[1] ?? '').split('?')[0];
}

export interface SeedLine {
  title: string;
  depth: number;
  style?: LineStyle;
  styleLocked?: boolean;
  description?: string;
  mediaUrl?: string;
}

/**
 * Semeia a estrutura pela mesma rota que a tela usa. Vale para os casos em que
 * montar linha a linha pela interface só somaria tempo ao teste — o caminho de
 * escrita continua sendo o de produção, e cada suíte que testa a montagem em si
 * usa os botões da tela.
 */
export async function seedOutline(page: Page, noteonId: string, lines: SeedLine[]): Promise<void> {
  const response = await page.request.put(`/api/noteons/${noteonId}/outline`, {
    data: {
      nodes: lines.map((line) => ({
        id: '',
        title: line.title,
        depth: line.depth,
        style: line.style ?? 'text',
        styleLocked: line.styleLocked ?? false,
        description: line.description ?? '',
        mediaUrl: line.mediaUrl ?? ''
      }))
    }
  });
  expect(response.status(), await response.text()).toBe(200);
}
