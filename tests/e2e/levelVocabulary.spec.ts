import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { movePointerAway, seedOutline } from './helpers';

/**
 * O vocabulário dos níveis na tela real: a etiqueta dourada do nível 0 é o
 * controle que troca como este NoteOn chama os três níveis, e o popover dela
 * leva à área onde os nomes se gerenciam.
 *
 * Cada caso monta os NoteOns dele num **workspace próprio**. O NoteOn novo herda
 * o vocabulário do último mexido no workspace, então dois casos no mesmo espaço
 * se contaminariam — e as suítes que rodam depois desta, que leem `Módulo`,
 * `Item` e `Subitem` nos `aria-label`, herdariam o que esta deixou para trás.
 */

async function waitSaved(page: Page) {
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado');
}

/** Um workspace só deste caso, criado pela mesma rota que a tela usa. */
async function freshWorkspace(page: Page, title: string): Promise<string> {
  const response = await page.request.post('/api/workspaces', { data: { title } });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()).workspaceId as string;
}

/**
 * Abre um NoteOn com uma estrutura de três níveis pronta, dentro do workspace
 * indicado. Workspace vazio não tem de quem herdar, então o NoteOn nasce sempre
 * no primeiro vocabulário do app — `Módulo · Item · Subitem`.
 */
async function noteOnWithLevels(
  page: Page,
  title: string,
  workspaceId: string
): Promise<string> {
  const response = await page.request.post('/api/noteons', { data: { title, workspaceId } });
  expect(response.status(), await response.text()).toBe(201);
  const id = (await response.json()).noteon.id as string;

  await seedOutline(page, id, [
    { title: 'Configurações iniciais', depth: 0 },
    { title: 'Instalando o app', depth: 1 },
    { title: 'Detalhe da instalação', depth: 2 }
  ]);
  await page.goto(`/#/noteon/${id}`);
  await expect(page.getByTestId('linha-1')).toBeVisible();
  return id;
}

/** Abre o popover da etiqueta da linha indicada. */
async function openPicker(page: Page, line: number) {
  await page.getByTestId(`vocabulario-${line}`).click();
  await expect(page.getByTestId('popover-vocabulario')).toBeVisible();
}

/** Escolhe um vocabulário pelo texto dele no popover. */
async function pickVocabulary(page: Page, option: string, expected: string) {
  await openPicker(page, 1);
  await page.getByTestId('popover-vocabulario').getByText(option).click();
  await expect(page.getByTestId('popover-vocabulario')).toHaveCount(0);
  await waitSaved(page);
  await expect(page.getByTestId('vocabulario-1')).toHaveText(expected);
}

/** Abre a área de gerenciamento pelo popover, que é a porta dela. */
async function openManager(page: Page) {
  await openPicker(page, 1);
  await page.getByTestId('gerenciar-vocabularios').click();
  await expect(page.getByTestId('modal')).toContainText('Vocabulários dos níveis');
}

/**
 * O `data-testid` da linha cujo campo mostra este nome, ou `null`.
 *
 * O valor é lido do campo vivo, e não de um seletor por atributo: o `value` de
 * um campo controlado pelo React muda na propriedade, e o atributo do HTML
 * continua com o que foi renderizado da primeira vez.
 */
function schemeRowId(page: Page, name: string): Promise<string | null> {
  return page.evaluate((wanted) => {
    const rows = Array.from(document.querySelectorAll('[data-testid^="vocabulario-linha-"]'));
    const found = rows.find((row) =>
      Array.from(row.querySelectorAll('input')).some((field) => field.value === wanted)
    );
    return found?.getAttribute('data-testid') ?? null;
  }, name);
}

/**
 * A linha do formulário fixada pelo `data-testid`, que carrega o id do
 * vocabulário. Fixá-la importa: procurar pelo valor do campo funciona só até o
 * primeiro caractere digitado — a partir dali o valor é outro, e o seletor não
 * acha mais a linha que ele mesmo está editando.
 */
async function schemeRow(page: Page, currentName: string) {
  await expect.poll(() => schemeRowId(page, currentName)).not.toBeNull();
  return page.locator(`[data-testid="${await schemeRowId(page, currentName)}"]`);
}

/** Nenhuma linha do formulário mostra este nome. */
async function expectNoSchemeRow(page: Page, name: string) {
  await expect.poll(() => schemeRowId(page, name)).toBeNull();
}

test('a etiqueta do nível 0 abre o popover e troca o vocabulário do NoteOn', async ({ page }) => {
  const workspace = await freshWorkspace(page, 'Vocabulário: etiqueta');
  await noteOnWithLevels(page, 'Trocar na etiqueta', workspace);

  // A etiqueta é o que já estava ali: o nome do nível, e não uma caixa nova.
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Módulo');

  await openPicker(page, 1);
  const popover = page.getByTestId('popover-vocabulario');

  // Os cinco vocabulários semeados, com o que está em uso marcado.
  await expect(popover.locator('.opcao-vocabulario[data-current="true"]')).toHaveText(
    /Módulo · Item · Subitem/
  );
  await expect(popover.getByText('Capítulo · Seção · Tópico')).toBeVisible();
  await expect(popover.getByText('Fase · Tarefa · Subtarefa')).toBeVisible();

  await popover.getByText('Capítulo · Seção · Tópico').click();
  await expect(popover).toHaveCount(0);
  await waitSaved(page);

  // A etiqueta muda, e a estrutura inteira passa a falar o vocabulário novo.
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Capítulo');
  await expect(page.getByTestId('linha-2').locator('.titulo-linha')).toHaveAttribute(
    'aria-label',
    'Seção 1'
  );
  await expect(page.getByTestId('linha-3').locator('.titulo-linha')).toHaveAttribute(
    'aria-label',
    'Tópico 1.1'
  );

  // E sobrevive a fechar e reabrir o NoteOn.
  await page.reload();
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Capítulo');
});

test('a escolha é deste NoteOn: o vizinho continua no vocabulário dele', async ({ page }) => {
  const workspace = await freshWorkspace(page, 'Vocabulário: dois NoteOns');
  const course = await noteOnWithLevels(page, 'Curso', workspace);
  await pickVocabulary(page, 'Fase · Tarefa · Subtarefa', 'Fase');

  const book = await noteOnWithLevels(page, 'Livro', workspace);
  // Ele nasceu herdando `Fase` do vizinho; agora vira outra coisa.
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Fase');
  await pickVocabulary(page, 'Capítulo · Seção · Tópico', 'Capítulo');

  // Trocar um não mexe no outro: a escolha é propriedade do NoteOn.
  await page.goto(`/#/noteon/${course}`);
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Fase');

  await page.goto(`/#/noteon/${book}`);
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Capítulo');
});

test('o NoteOn novo herda o vocabulário do último mexido no workspace', async ({ page }) => {
  const workspace = await freshWorkspace(page, 'Vocabulário: herança');
  await noteOnWithLevels(page, 'Primeiro do workspace', workspace);
  await pickVocabulary(page, 'Tema · Pergunta · Nota', 'Tema');

  // O seguinte não volta ao padrão do app: quem monta o quinto material do
  // mesmo tipo não devia reescolher o vocabulário cinco vezes.
  await noteOnWithLevels(page, 'Segundo do workspace', workspace);
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Tema');
});

test('o popover fecha ao clicar fora e ao apertar Esc, sem trocar nada', async ({ page }) => {
  const workspace = await freshWorkspace(page, 'Vocabulário: fechar');
  await noteOnWithLevels(page, 'Fechar sem escolher', workspace);

  await openPicker(page, 1);
  await page.getByTestId('linha-2').locator('.titulo-linha').click();
  await expect(page.getByTestId('popover-vocabulario')).toHaveCount(0);
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Módulo');

  await openPicker(page, 1);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('popover-vocabulario')).toHaveCount(0);
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Módulo');
});

test('a etiqueta continua sendo etiqueta: a seta só aparece perto do ponteiro', async ({
  page
}) => {
  const workspace = await freshWorkspace(page, 'Vocabulário: discrição');
  await noteOnWithLevels(page, 'Discrição da etiqueta', workspace);
  await movePointerAway(page);

  // Em repouso a etiqueta é tipografia de sumário, sem convite visual.
  const chevron = page.getByTestId('vocabulario-1').locator('.seta-vocabulario');
  expect(await chevron.evaluate((el) => getComputedStyle(el).opacity)).toBe('0');

  await page.getByTestId('vocabulario-1').hover();
  await expect.poll(async () => chevron.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
});

test('o modo Check mostra o vocabulário escolhido, e ali ele não é editável', async ({ page }) => {
  const workspace = await freshWorkspace(page, 'Vocabulário: Check');
  await noteOnWithLevels(page, 'Check só lê', workspace);
  await pickVocabulary(page, 'Tema · Pergunta · Nota', 'Tema');

  await page.getByTestId('modo-check').click();
  await expect(page.getByTestId('lista-check')).toBeVisible();

  // O nome vem do vocabulário do NoteOn, e não há controle para trocá-lo aqui.
  await expect(page.getByTestId('check-linha-1').locator('.rotulo-nivel')).toHaveText('Tema');
  await expect(page.getByTestId('vocabulario-1')).toHaveCount(0);
});

test('a área de gerenciamento cria e renomeia vocabulários', async ({ page }) => {
  const workspace = await freshWorkspace(page, 'Vocabulário: gerenciar');
  await noteOnWithLevels(page, 'Gerenciar nomes', workspace);

  await openManager(page);
  const modal = page.getByTestId('modal');

  // Criar: a linha nova nasce com nomes neutros, para o autor sobrescrever.
  await page.getByTestId('criar-vocabulario').click();
  await page.getByTestId('nome-nivel-novo-0').fill('Receita');
  await page.getByTestId('nome-nivel-novo-1').fill('Etapa');
  await page.getByTestId('nome-nivel-novo-2').fill('Passo');
  await page.getByTestId('gravar-vocabulario-novo').click();
  // Gravada, a linha ganha id e o botão de gravar some: não há o que gravar.
  await expect(page.getByTestId('gravar-vocabulario-novo')).toHaveCount(0);
  await schemeRow(page, 'Receita');

  // O vocabulário novo já aparece no popover da etiqueta.
  await modal.getByRole('button', { name: 'Fechar' }).click();
  await pickVocabulary(page, 'Receita · Etapa · Passo', 'Receita');

  // Renomear alcança o NoteOn que o usa: ele guarda o vocabulário, não o texto.
  await openManager(page);
  const row = await schemeRow(page, 'Receita');
  await row.locator('input').first().fill('Preparo');
  await row.getByRole('button', { name: /^Gravar o vocabulário/ }).click();
  await expect(row.getByRole('button', { name: /^Gravar o vocabulário/ })).toHaveCount(0);

  await page.getByTestId('modal').getByRole('button', { name: 'Fechar' }).click();
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Preparo');

  // E continua valendo depois de recarregar: a renomeação foi para o disco.
  await page.reload();
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Preparo');
});

test('apagar vocabulário em uso é bloqueado, e apagar um livre passa pelo modal', async ({
  page
}) => {
  const workspace = await freshWorkspace(page, 'Vocabulário: apagar');
  await noteOnWithLevels(page, 'Apagar com cuidado', workspace);
  await expect(page.getByTestId('vocabulario-1')).toHaveText('Módulo');

  await openManager(page);

  // O vocabulário que este NoteOn usa não é apagável, e o botão diz o motivo.
  const inUse = await schemeRow(page, 'Módulo');
  const blocked = inUse.getByRole('button', { name: /^Apagar o vocabulário/ });
  await expect(blocked).toBeDisabled();
  await expect(blocked).toHaveAttribute('title', /usa[m]? este vocabulário/i);

  // Um vocabulário só deste caso, para a exclusão não depender de quem mais
  // rodou antes: criado aqui, usado por ninguém.
  await page.getByTestId('criar-vocabulario').click();
  await page.getByTestId('nome-nivel-novo-0').fill('Descarte');
  await page.getByTestId('nome-nivel-novo-1').fill('Trecho');
  await page.getByTestId('nome-nivel-novo-2').fill('Marca');
  await page.getByTestId('gravar-vocabulario-novo').click();
  // Esperar a gravação voltar antes de procurar a linha: até ela chegar, quem
  // está na tela é o rascunho, e rascunho ainda não tem id para apagar.
  await expect(page.getByTestId('vocabulario-linha-novo')).toHaveCount(0);

  const free = await schemeRow(page, 'Descarte');
  await free.getByRole('button', { name: /^Apagar o vocabulário/ }).click();

  // Apagar perde os três nomes, então passa pelo modal do produto.
  const confirm = page.getByTestId('modal');
  await expect(confirm).toContainText('Apagar o vocabulário "Descarte · Trecho · Marca"?');
  await expect(confirm).toContainText('Nenhum NoteOn o usa');
  await confirm.getByRole('button', { name: 'Apagar vocabulário' }).click();

  // Volta para a área de gerenciamento, já sem a linha apagada.
  await expect(page.getByTestId('modal')).toContainText('Vocabulários dos níveis');
  await expectNoSchemeRow(page, 'Descarte');
  await page.getByTestId('modal').getByRole('button', { name: 'Fechar' }).click();

  await openPicker(page, 1);
  await expect(
    page.getByTestId('popover-vocabulario').getByText('Descarte · Trecho · Marca')
  ).toHaveCount(0);
});

test('a estrutura em branco convida pelo vocabulário escolhido', async ({ page }) => {
  const workspace = await freshWorkspace(page, 'Vocabulário: tela vazia');
  await noteOnWithLevels(page, 'Tela vazia', workspace);
  await pickVocabulary(page, 'Capítulo · Seção · Tópico', 'Capítulo');

  // Esvaziar a estrutura: remover a raiz leva os dois filhos, então confirma.
  await page.getByTestId('remover-1').click();
  await page.getByTestId('modal').getByRole('button', { name: 'Remover' }).click();
  await waitSaved(page);

  // O convite da tela vazia fala o vocabulário deste NoteOn, não o do produto.
  await expect(page.getByTestId('estado-vazio-estrutura')).toBeVisible();
  await expect(page.getByTestId('escrever-primeiro-modulo')).toHaveText(
    'Escrever o primeiro Capítulo'
  );
  await expect(page.getByTestId('estado-vazio-estrutura')).toContainText(
    'cada Capítulo é uma parte do conteúdo'
  );
});
