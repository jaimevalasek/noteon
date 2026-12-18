import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { goToCatalog } from './helpers';

/**
 * Workspaces no app real: dividir o catálogo, escrever o que cada espaço guarda,
 * criar cursos dentro dele e mover um de gaveta — sem nenhum NoteOn morrer no
 * caminho.
 *
 * A suíte compartilha um banco só, como as outras: cada teste usa nomes próprios
 * e afirma sobre o que ele mesmo criou, nunca sobre a lista inteira. A única
 * exceção é o primeiro teste, que roda com o banco recém-migrado e por isso é o
 * único que pode falar do workspace padrão sozinho.
 */

const HOME = 'Meus cursos';

/** A aba de um workspace na barra. */
const tab = (page: Page, title: string) =>
  page.locator('[data-testid="barra-workspaces"] button', { hasText: title });

/** Abre um workspace pela barra e espera o catálogo assumir. */
async function openWorkspace(page: Page, title: string) {
  await tab(page, title).click();
  await expect(tab(page, title)).toHaveAttribute('aria-pressed', 'true');
}

/** Cria um workspace pelo formulário real e devolve o id da rota que ele abriu. */
async function createWorkspace(page: Page, title: string, description = ''): Promise<string> {
  await page.getByTestId('acao-criar-workspace').click();
  await page.getByLabel('Nome do workspace').fill(title);
  if (description) await page.getByLabel(/O que este workspace guarda/).fill(description);
  await page.getByRole('button', { name: 'Criar workspace', exact: true }).click();

  // O catálogo abre dentro do workspace novo: esperar a aba pressionada é o que
  // garante que a barra já pintou antes de qualquer leitura.
  await expect(tab(page, title)).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/workspace=/);
  return (page.url().split('workspace=')[1] ?? '').split('&')[0];
}

/**
 * Cria um NoteOn **sem sair do workspace aberto**. O helper comum de `helpers.ts`
 * volta ao catálogo sem query antes de criar, o que colocaria o NoteOn na casa
 * padrão em vez do espaço em que o teste está.
 */
async function createNoteOnHere(page: Page, title: string): Promise<string> {
  await page.getByTestId('acao-criar-noteon').click();
  await page.getByLabel('Nome do NoteOn').fill(title);
  await page.getByRole('button', { name: 'Criar', exact: true }).click();
  await expect(page).toHaveURL(/#\/noteon\//);
  return (page.url().split('#/noteon/')[1] ?? '').split('?')[0];
}

test('o catálogo abre num workspace padrão que já diz o que guarda', async ({ page }) => {
  await goToCatalog(page);

  await expect(page.getByTestId('barra-workspaces')).toBeVisible();
  await expect(tab(page, HOME)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('descricao-workspace')).not.toBeEmpty();

  // As ações do workspace ficam ao lado da descrição, não na fileira do
  // catálogo: elas agem sobre este espaço, não sobre a lista.
  await expect(page.getByTestId('acao-editar-workspace')).toBeVisible();

  // O botão de apagar nasce bloqueado e diz o motivo — sozinho no catálogo, ou
  // com curso dentro. O caso "único workspace" contra um banco recém-migrado é
  // provado em `tests/api/workspaces.test.ts`; aqui a suíte compartilha banco.
  const removeButton = page.getByTestId('acao-apagar-workspace');
  await expect(removeButton).toBeDisabled();
  await expect(removeButton).toHaveAttribute('title', /único workspace|Mova ou apague/);
});

test('criar um workspace com título e descrição abre o catálogo dentro dele', async ({ page }) => {
  await goToCatalog(page);
  await createWorkspace(page, 'Cursos de IA', 'Tudo o que eu gravo sobre IA aplicada');

  await expect(page.getByTestId('descricao-workspace')).toHaveText(
    'Tudo o que eu gravo sobre IA aplicada'
  );
  await expect(tab(page, HOME)).toHaveAttribute('aria-pressed', 'false');

  // O workspace novo nasce vazio, e o vazio diz que é do espaço, não do app.
  await expect(page.getByTestId('estado-vazio-noteons')).toContainText(
    'Nenhum NoteOn neste workspace'
  );
});

test('workspace sem descrição convida a escrever uma, em vez de ficar em branco', async ({
  page
}) => {
  await goToCatalog(page);
  await createWorkspace(page, 'Sem descricao ainda');
  await expect(page.getByTestId('descricao-workspace')).toContainText(
    'ainda não diz o que guarda'
  );
});

test('nome vazio é recusado no próprio campo, sem gravar', async ({ page }) => {
  await goToCatalog(page);
  await page.getByTestId('acao-criar-workspace').click();
  await page.getByRole('button', { name: 'Criar workspace', exact: true }).click();

  await expect(page.getByLabel('Nome do workspace')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('modal')).toContainText('Dê um nome ao workspace.');

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('modal')).toHaveCount(0);
  await expect(tab(page, HOME)).toBeVisible();
});

test('o NoteOn criado nasce no workspace aberto e não aparece no outro', async ({ page }) => {
  await goToCatalog(page);
  await createWorkspace(page, 'Clientes de fora', 'Cursos que eu gravo para terceiros');
  const noteonId = await createNoteOnHere(page, 'Curso do cliente');

  await page.goBack();
  await expect(page.getByTestId('noteons-lista')).toBeVisible();
  await expect(tab(page, 'Clientes de fora')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId(`noteon-${noteonId}`)).toBeVisible();

  await openWorkspace(page, HOME);
  await expect(page.getByTestId(`noteon-${noteonId}`)).toHaveCount(0);
});

test('recarregar reabre no mesmo workspace: o lugar mora na rota', async ({ page }) => {
  await goToCatalog(page);
  await createWorkspace(page, 'Rascunhos meus', 'O que ainda não tem forma');

  await page.reload();
  await expect(page.getByTestId('noteons-lista')).toBeVisible();
  await expect(tab(page, 'Rascunhos meus')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('descricao-workspace')).toHaveText('O que ainda não tem forma');
});

test('"Voltar" restores the previous workspace from a NoteOn after reload', async ({ page }) => {
  await goToCatalog(page);
  await createWorkspace(page, 'Workspace de retorno');
  const workspaceUrl = page.url();
  const noteonId = await createNoteOnHere(page, 'NoteOn de retorno');
  await page.goBack();
  await page.getByTestId(`abrir-${noteonId}`).click();
  const noteonUrl = page.url();
  await page.reload();

  await page.getByRole('button', { name: '← Voltar', exact: true }).click();
  await expect(page).toHaveURL(workspaceUrl);
  await expect(tab(page, 'Workspace de retorno')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId(`noteon-${noteonId}`)).toBeVisible();

  await page.goForward();
  await expect(page).toHaveURL(noteonUrl);
  await page.getByRole('button', { name: '← Todos os NoteOns', exact: true }).click();
  await expect(tab(page, HOME)).toHaveAttribute('aria-pressed', 'true');
});

test('"Voltar" opens the NoteOn workspace when the note was opened from a direct link', async ({ page }) => {
  await goToCatalog(page);
  await createWorkspace(page, 'Workspace do link direto');
  const noteonId = await createNoteOnHere(page, 'NoteOn do link direto');

  const directPage = await page.context().newPage();
  await directPage.goto('/#/noteons');
  await directPage.goto(`/#/noteon/${noteonId}`);
  await directPage.getByRole('button', { name: '← Voltar', exact: true }).click();
  await expect(tab(directPage, 'Workspace do link direto')).toHaveAttribute('aria-pressed', 'true');
  await expect(directPage.getByTestId(`noteon-${noteonId}`)).toBeVisible();
});

test('editar troca nome e descrição na barra e no cabeçalho, sem recarregar', async ({ page }) => {
  await goToCatalog(page);
  await createWorkspace(page, 'Nome velho', 'Descrição velha');

  let reloaded = false;
  page.on('load', () => {
    reloaded = true;
  });

  await page.getByTestId('acao-editar-workspace').click();
  await page.getByLabel('Nome do workspace').fill('Nome novo');
  await page.getByLabel(/O que este workspace guarda/).fill('Descrição nova');
  await page.getByRole('button', { name: 'Gravar workspace', exact: true }).click();

  await expect(page.getByTestId('descricao-workspace')).toHaveText('Descrição nova');
  await expect(tab(page, 'Nome novo')).toHaveAttribute('aria-pressed', 'true');
  await expect(tab(page, 'Nome velho')).toHaveCount(0);
  expect(reloaded).toBe(false);
});

test('o seletor da linha move o NoteOn para outro workspace, sem modal', async ({ page }) => {
  await goToCatalog(page);
  await createWorkspace(page, 'Origem da mudanca');
  const noteonId = await createNoteOnHere(page, 'Curso que muda de casa');
  await page.goBack();
  await expect(page.getByTestId(`noteon-${noteonId}`)).toBeVisible();

  // Mover é escolha de um clique: edição reversível não passa por confirmação.
  await page.getByTestId(`workspace-de-${noteonId}`).selectOption({ label: HOME });
  await expect(page.getByTestId('modal')).toHaveCount(0);
  await expect(page.getByTestId(`noteon-${noteonId}`)).toHaveCount(0);

  await openWorkspace(page, HOME);
  await expect(page.getByTestId(`noteon-${noteonId}`)).toBeVisible();
});

test('mover leva a estrutura junto e não reordena o catálogo', async ({ page }) => {
  await goToCatalog(page);
  await createWorkspace(page, 'Casa com estrutura');
  const noteonId = await createNoteOnHere(page, 'Curso com estrutura');

  await page.getByTestId('escrever-primeiro-modulo').click();
  await page.locator('[data-testid="linha-1"] input.titulo-linha').fill('Fundamentos');
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado');

  await page.goBack();
  const beforeMove = await page.getByTestId(`noteon-${noteonId}`).innerText();
  await page.getByTestId(`workspace-de-${noteonId}`).selectOption({ label: HOME });

  await openWorkspace(page, HOME);
  const card = page.getByTestId(`noteon-${noteonId}`);
  await expect(card).toContainText('1 linha');
  // O card chega igual do outro lado: mover não edita o curso.
  expect(await card.innerText()).toBe(beforeMove);

  await page.getByTestId(`abrir-${noteonId}`).click();
  await expect(page.locator('[data-testid="linha-1"] input.titulo-linha')).toHaveValue(
    'Fundamentos'
  );
});

test('workspace com NoteOn dentro não pode ser apagado, e o botão diz por quê', async ({
  page
}) => {
  await goToCatalog(page);
  await createWorkspace(page, 'Cheio de curso', 'Este tem curso dentro');
  await createNoteOnHere(page, 'Curso que segura o workspace');
  await page.goBack();

  const removeButton = page.getByTestId('acao-apagar-workspace');
  await expect(removeButton).toBeDisabled();
  await expect(removeButton).toHaveAttribute('title', /Mova ou apague o NoteOn/);
});

test('esvaziar o workspace libera apagá-lo, e a exclusão passa pelo modal', async ({ page }) => {
  await goToCatalog(page);
  await createWorkspace(page, 'Para apagar depois', 'Some quando esvaziar');
  const noteonId = await createNoteOnHere(page, 'Curso de passagem');
  await page.goBack();

  await page.getByTestId(`workspace-de-${noteonId}`).selectOption({ label: HOME });
  await expect(page.getByTestId('acao-apagar-workspace')).toBeEnabled();

  // Cancelar não apaga.
  await page.getByTestId('acao-apagar-workspace').click();
  await expect(page.getByTestId('modal')).toContainText(
    'Apagar o workspace "Para apagar depois"?'
  );
  await expect(page.getByTestId('modal')).toContainText('nenhum NoteOn vai junto');
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  await expect(tab(page, 'Para apagar depois')).toHaveAttribute('aria-pressed', 'true');

  // Confirmar apaga, e o catálogo volta para a casa que sobrou — com o curso.
  await page.getByTestId('acao-apagar-workspace').click();
  // O rótulo se repete na barra e no modal: o alvo é o do modal.
  await page.getByTestId('modal').getByRole('button', { name: 'Apagar workspace' }).click();
  await expect(tab(page, 'Para apagar depois')).toHaveCount(0);
  await expect(tab(page, HOME)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId(`noteon-${noteonId}`)).toBeVisible();
});

test('nenhum diálogo nativo do browser participa da exclusão do workspace', async ({ page }) => {
  const nativeDialogs: string[] = [];
  page.on('dialog', (dialog) => {
    nativeDialogs.push(dialog.type());
    void dialog.dismiss();
  });

  await goToCatalog(page);
  await createWorkspace(page, 'Sem dialogo nativo');
  await page.getByTestId('acao-apagar-workspace').click();
  await expect(page.getByTestId('modal')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(nativeDialogs).toEqual([]);
});

test('a 900px a barra continua acionável, sem rolagem lateral', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 720 });
  await goToCatalog(page);
  await createWorkspace(page, 'Espaco estreito um', 'Um nome comprido para apertar a barra');

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );
  expect(overflow).toBe(0);

  await openWorkspace(page, HOME);
  await expect(page.getByTestId('descricao-workspace')).toBeVisible();
});
