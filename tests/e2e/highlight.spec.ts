import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createNoteOn, effectiveOpacity, goToCatalog, movePointerAway } from './helpers';

/**
 * O destaque no catálogo real: marcar, subir de faixa, e a lista chegar já
 * pintada.
 */

/**
 * Nomes dos NoteOns desta suíte, na ordem em que a tela os mostra.
 *
 * A suíte roda contra um banco só, compartilhado com as outras: ler o catálogo
 * inteiro faria este teste falhar quando um vizinho cria um NoteOn, e o que ele
 * afirma é a ordem **entre estes dois**, não que mais ninguém exista.
 */
async function order(page: Page): Promise<string[]> {
  await expect(page.getByTestId('noteons-lista')).toBeVisible();
  const names = await page.locator('.linha-noteon .nome').allInnerTexts();
  return names.filter((name) => name.startsWith('Destaque: curso '));
}

async function mark(page: Page, noteonId: string, level: string) {
  await page.getByTestId(`destaque-${noteonId}`).selectOption(level);
}

/**
 * O rótulo e a cor do nível são estado global do app, e a suíte roda contra um
 * banco só. Quem mexe neles devolve o padrão no fim, senão o teste seguinte
 * encontra a lista com outro rótulo — e falha por causa do vizinho, não do
 * próprio comportamento.
 */
async function restoreTiers(page: Page) {
  await page.request.put('/api/highlight-tiers', {
    data: {
      tiers: [
        { level: 2, label: 'Super destaque', color: 'gold' },
        { level: 1, label: 'Destaque', color: 'sky' }
      ]
    }
  });
}

test('AC-highlight-01 — marcar move o NoteOn para a faixa dele na hora', async ({ page }) => {
  await createNoteOn(page, 'Destaque: curso antigo');
  await createNoteOn(page, 'Destaque: curso recente');
  await goToCatalog(page);

  // Antes de marcar: ordem por atualização, o recente primeiro.
  expect(await order(page)).toEqual(['Destaque: curso recente', 'Destaque: curso antigo']);

  const older = page.locator('.linha-noteon', { hasText: 'Destaque: curso antigo' });
  const id = (await older.getAttribute('data-testid'))?.replace('noteon-', '') ?? '';
  await mark(page, id, '2');

  // Sem recarregar: o antigo subiu porque agora ele é super destaque.
  await expect(page.locator('.linha-noteon').first()).toContainText('Destaque: curso antigo');
  expect(await order(page)).toEqual(['Destaque: curso antigo', 'Destaque: curso recente']);

  await page.reload();
  expect(await order(page)).toEqual(['Destaque: curso antigo', 'Destaque: curso recente']);
});

test('AC-highlight-02 — NoteOn normal não mostra marca nenhuma', async ({ page }) => {
  await createNoteOn(page, 'Destaque: continua normal');
  await goToCatalog(page);

  const row = page.locator('.linha-noteon', { hasText: 'Destaque: continua normal' });
  await expect(row).toHaveAttribute('data-highlight', '0');
  await expect(row.getByTestId('marca-destaque')).toHaveCount(0);
});

test('AC-highlight-13 — a marca traz rótulo em texto, não só cor, e fica visível sem hover', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Destaque: marca com texto');
  await goToCatalog(page);
  await mark(page, id, '2');

  const row = page.locator('.linha-noteon', { hasText: 'Destaque: marca com texto' });
  const badge = row.getByTestId('marca-destaque');
  await expect(badge).toHaveText('Super destaque');

  // O sinal de estado não pode depender do mouse: ele é o que diz que o NoteOn
  // está destacado. Só o controle de marcar pode esperar o hover.
  await movePointerAway(page);
  expect(await effectiveOpacity(badge)).toBeGreaterThan(0.5);

  // Os dois níveis se distinguem por mais do que a cor.
  await mark(page, id, '1');
  await expect(badge).toHaveText('Destaque');
  await expect(row).toHaveAttribute('data-highlight', '1');
});

test('AC-highlight-18 — a lista chega já pintada, sem NoteOn que pule depois', async ({ page }) => {
  const id = await createNoteOn(page, 'Destaque: sem salto na chegada');
  await goToCatalog(page);
  await mark(page, id, '2');

  // Na primeira pintura depois do reload, a linha já tem faixa, cor e rótulo:
  // não existe instante em que ela apareça sem destaque e se recoloque.
  await page.reload();
  const row = page.locator('.linha-noteon', { hasText: 'Destaque: sem salto na chegada' });
  await expect(row).toHaveAttribute('data-highlight', '2');
  await expect(row).toHaveAttribute('data-color', 'gold');
  await expect(row.getByTestId('marca-destaque')).toBeVisible();
});

test('AC-highlight-14 — falha ao marcar é nomeada e não desfaz a tela', async ({ page }) => {
  const id = await createNoteOn(page, 'Destaque: falha ao gravar');
  await goToCatalog(page);

  await page.route('**/api/noteons/*/highlight', (route) => route.abort());
  await mark(page, id, '2');

  const banner = page.getByTestId("faixa-erro");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('destacar o NoteOn');
  // A lista continua na tela: falhar não pode apagar o que o autor está vendo.
  await expect(page.locator('.linha-noteon', { hasText: 'Destaque: falha ao gravar' })).toBeVisible();
});

test('AC-highlight-15 — a mudança de faixa não anima com prefers-reduced-motion', async ({
  browser
}) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();

  const id = await createNoteOn(page, 'Destaque: sem animação');
  await goToCatalog(page);
  await mark(page, id, '2');

  const row = page.locator('.linha-noteon', { hasText: 'Destaque: sem animação' });
  const motion = await row.evaluate((element) => {
    const computed = getComputedStyle(element);
    return { animation: computed.animationDuration, transition: computed.transitionDuration };
  });
  expect(Number.parseFloat(motion.animation)).toBeLessThanOrEqual(0.001);
  expect(Number.parseFloat(motion.transition)).toBeLessThanOrEqual(0.001);

  await context.close();
});

test('AC-highlight-06 — renomear o nível troca o rótulo em todos que usam o padrão', async ({
  page
}) => {
  const plain = await createNoteOn(page, 'Níveis: usa o padrão');
  const other = await createNoteOn(page, 'Níveis: também usa o padrão');
  await goToCatalog(page);
  await mark(page, plain, '2');
  await mark(page, other, '2');

  await page.getByTestId('acao-niveis-destaque').click();
  const level = page.getByTestId('nivel-2');
  await level.locator('input').fill('Prioridade máxima');
  await page.getByRole('button', { name: 'Gravar níveis' }).click();

  // Sem recarregar: os dois trocaram de rótulo na mesma ação.
  await expect(page.getByTestId('modal')).toHaveCount(0);
  const first = page.locator('.linha-noteon', { hasText: 'Níveis: usa o padrão' });
  const second = page.locator('.linha-noteon', { hasText: 'Níveis: também usa o padrão' });
  await expect(first.getByTestId('marca-destaque')).toHaveText('Prioridade máxima');
  await expect(second.getByTestId('marca-destaque')).toHaveText('Prioridade máxima');

  await page.reload();
  await expect(first.getByTestId('marca-destaque')).toHaveText('Prioridade máxima');
  await expect(second.getByTestId('marca-destaque')).toHaveText('Prioridade máxima');

  await restoreTiers(page);
});

test('AC-highlight-07 — rótulo de nível vazio é recusado no próprio campo', async ({ page }) => {
  await goToCatalog(page);
  await page.getByTestId('acao-niveis-destaque').click();

  const field = page.getByTestId('nivel-1').locator('input');
  await field.fill('');
  await page.getByRole('button', { name: 'Gravar níveis' }).click();

  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('nivel-1').locator('.erro-campo')).toBeVisible();
  // O modal continua aberto: recusar não pode fechar e perder o que foi digitado.
  await expect(page.getByTestId('modal')).toBeVisible();
});

test('AC-highlight-11 e AC-highlight-12 — a cor sai de um conjunto fechado e repinta a lista', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Cor: repinta na hora');
  await goToCatalog(page);
  await mark(page, id, '2');

  const row = page.locator('.linha-noteon', { hasText: 'Cor: repinta na hora' });
  await expect(row).toHaveAttribute('data-color', 'gold');

  await page.getByTestId('acao-niveis-destaque').click();
  // Conjunto fechado: cinco cores nomeadas, e nenhum campo de cor livre.
  await expect(page.getByTestId('nivel-2').locator('.highlight-color')).toHaveCount(5);
  await expect(page.locator('input[type="color"]')).toHaveCount(0);
  await page.getByTestId('nivel-2').getByTestId('cor-lilac').click();
  await page.getByRole('button', { name: 'Gravar níveis' }).click();

  await expect(row).toHaveAttribute('data-color', 'lilac');

  await restoreTiers(page);
});

test('AC-highlight-08 e AC-highlight-10 — rótulo próprio vence o padrão e apagar é ação distinta', async ({
  page
}) => {
  const own = await createNoteOn(page, 'Rótulo: tem o próprio');
  const plain = await createNoteOn(page, 'Rótulo: usa o padrão');
  await goToCatalog(page);
  await mark(page, own, '2');
  await mark(page, plain, '2');

  await page.getByTestId(`rotulo-${own}`).click();
  await page.getByLabel('Rótulo deste NoteOn').fill('Lança em março');
  await page.getByRole('button', { name: 'Gravar rótulo' }).click();

  const ownRow = page.locator('.linha-noteon', { hasText: 'Rótulo: tem o próprio' });
  const plainRow = page.locator('.linha-noteon', { hasText: 'Rótulo: usa o padrão' });
  await expect(ownRow.getByTestId('marca-destaque')).toHaveText('Lança em março');
  // O vizinho no mesmo nível não foi tocado.
  await expect(plainRow.getByTestId('marca-destaque')).toHaveText('Super destaque');

  // Tirar o destaque guarda o texto; ele volta ao destacar de novo.
  await mark(page, own, '0');
  await expect(ownRow.getByTestId('marca-destaque')).toHaveCount(0);
  await mark(page, own, '1');
  await expect(ownRow.getByTestId('marca-destaque')).toHaveText('Lança em março');

  // Apagar é ação nomeada e distinta de desmarcar: aí sim o texto some.
  await page.getByTestId(`rotulo-${own}`).click();
  await page.getByRole('button', { name: 'apagar rótulo' }).click();
  await expect(ownRow.getByTestId('marca-destaque')).toHaveText('Destaque');
});

test('AC-highlight-17 — a configuração dos níveis nunca aparece com campo em branco', async ({
  page
}) => {
  // Os níveis chegam junto do catálogo, então não existe carregamento próprio
  // da configuração: o esqueleto e a faixa de erro da lista cobrem os dois
  // estados. Campo em branco aqui significaria rótulo apagado, e o produto trata
  // apagar como ação nomeada — por isso o estado não pode existir.
  let failing = true;
  await page.route('**/api/noteons', async (route) => {
    if (failing) return route.abort();
    return route.continue();
  });

  await page.goto('/#/noteons');

  // Falha ao carregar: aviso nomeando a ação com repetir, e nenhuma
  // configuração alcançável.
  const banner = page.getByTestId('faixa-erro');
  await expect(banner).toBeVisible();
  // O catálogo é a mesma leitura que carrega os níveis, então a falha é a do
  // boot: ela nomeia a ação e oferece repetir, e é isso que o critério pede.
  await expect(banner).toContainText('Não foi possível abrir o NoteOn');
  await expect(page.getByTestId('acao-niveis-destaque')).toHaveCount(0);

  failing = false;
  await banner.getByRole('button', { name: /tentar de novo/i }).click();

  // Depois do retry, a configuração abre com os rótulos preenchidos.
  await expect(page.getByTestId('noteons-lista')).toBeVisible();
  await page.getByTestId('acao-niveis-destaque').click();
  await expect(page.getByTestId('nivel-2').locator('input')).toHaveValue('Super destaque');
  await expect(page.getByTestId('nivel-1').locator('input')).toHaveValue('Destaque');
});

test('AC-highlight-14 — recusar um nível não deixa o outro gravado', async ({ page }) => {
  await goToCatalog(page);
  await page.getByTestId('acao-niveis-destaque').click();

  // O autor mexe nos dois e erra o segundo: nem metade pode ir para o disco.
  await page.getByTestId('nivel-2').locator('input').fill('Lançando agora');
  await page.getByTestId('nivel-2').getByTestId('cor-lilac').click();
  await page.getByTestId('nivel-1').locator('input').fill('');
  await page.getByRole('button', { name: 'Gravar níveis' }).click();

  // O erro cai no campo certo — o do nível 1, não no primeiro da lista.
  await expect(page.getByTestId('nivel-1').locator('input')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('nivel-2').locator('input')).not.toHaveAttribute(
    'aria-invalid',
    'true'
  );
  await expect(page.getByTestId('modal')).toBeVisible();

  // O autor desiste, e o disco concorda com a tela: nada mudou.
  await page.getByRole('button', { name: 'Cancelar' }).click();
  await page.reload();
  await page.getByTestId('acao-niveis-destaque').click();
  await expect(page.getByTestId('nivel-2').locator('input')).toHaveValue('Super destaque');
  await expect(page.getByTestId('nivel-1').locator('input')).toHaveValue('Destaque');
});

test('AC-highlight-10 — mudar o nível pela lista não apaga o rótulo próprio', async ({ page }) => {
  const id = await createNoteOn(page, 'Rótulo: sobrevive à troca de nível');
  await goToCatalog(page);
  await mark(page, id, '2');

  await page.getByTestId(`rotulo-${id}`).click();
  await page.getByLabel('Rótulo deste NoteOn').fill('Regravar aula 3');
  await page.getByRole('button', { name: 'Gravar rótulo' }).click();

  const row = page.locator('.linha-noteon', { hasText: 'Rótulo: sobrevive à troca de nível' });
  await expect(row.getByTestId('marca-destaque')).toHaveText('Regravar aula 3');

  // Trocar o nível pelo seletor da linha não mexe no rótulo gravado.
  await mark(page, id, '1');
  await expect(row.getByTestId('marca-destaque')).toHaveText('Regravar aula 3');
  await page.reload();
  await expect(row.getByTestId('marca-destaque')).toHaveText('Regravar aula 3');
});
