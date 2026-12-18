import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createNoteOn, seedOutline } from './helpers';

/**
 * A descrição da linha na tela real: só existe onde foi pedida, começa
 * escondida quando já está gravada, e esconder nunca é apagar.
 *
 * Revelada, ela é texto lido num card. O campo aparece quando o autor diz que
 * vai escrever — duplo clique no card, ou o botão nomeado ao lado — e some
 * quando ele clica fora.
 */

async function waitSaved(page: Page) {
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado');
}

test('AC-noteon-19 — linha sem descrição não mostra campo nenhum até ser pedida', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Descrição: só onde foi pedida');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0 },
    { title: 'Aula 1', depth: 1 }
  ]);
  await page.reload();

  // Nenhuma das duas linhas tem campo, controle ou painel de descrição.
  await expect(page.getByTestId('descricao-linha-1')).toHaveCount(0);
  await expect(page.getByTestId('descricao-linha-2')).toHaveCount(0);
  await expect(page.locator('.campo-descricao')).toHaveCount(0);

  // Pedir a descrição da linha 2 abre o campo só nela.
  await page.getByTestId('pedir-descricao-2').click();
  await expect(page.getByTestId('descricao-linha-2').locator('.campo-descricao')).toBeVisible();
  await expect(page.getByTestId('descricao-linha-1')).toHaveCount(0);

  // O campo é nomeado pelo nível e pelo número de leitura da linha, e o cursor
  // já está nele.
  await expect(page.getByLabel('Descrição do Item 1', { exact: true })).toBeVisible();
  await expect(page.locator('.campo-descricao')).toBeFocused();
});

test('AC-noteon-20 — descrição gravada mostra o controle nomeado e começa escondida', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Descrição: começa escondida');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0, description: 'O que o aluno precisa saber antes' }
  ]);
  await page.reload();

  const toggle = page.getByTestId('alternar-descricao-1');
  await expect(toggle).toBeVisible();
  // A ação é nomeada em texto, não só por ícone.
  await expect(toggle).toHaveText('mostrar descrição');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  // Começa escondida: nem o card nem o campo estão na tela.
  await expect(page.locator('.cartao-descricao')).toHaveCount(0);
  await expect(page.locator('.campo-descricao')).toHaveCount(0);

  await toggle.click();
  await expect(toggle).toHaveText('esconder descrição');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');

  // Revelar mostra o texto lido, não um formulário aberto no meio da estrutura.
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText(
    'O que o aluno precisa saber antes'
  );
  await expect(page.locator('.campo-descricao')).toHaveCount(0);
});

test('a descrição revelada abre para edição no duplo clique e fecha ao clicar fora', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Descrição: card e campo');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0, description: 'Texto que se lê antes de editar' },
    { title: 'Aula 1', depth: 1 }
  ]);
  await page.reload();

  await page.getByTestId('alternar-descricao-1').click();
  const card = page.getByTestId('cartao-descricao-1');
  await expect(card).toBeVisible();

  // Duplo clique troca o card pelo campo, já com o cursor dentro e o texto lá.
  await card.dblclick();
  const field = page.locator('.campo-descricao');
  await expect(field).toHaveText('Texto que se lê antes de editar');
  await expect(field).toBeFocused();
  await expect(card).toHaveCount(0);

  // O que foi digitado grava, e clicar fora devolve o card com o texto novo.
  await field.fill('Texto reescrito no campo');
  await waitSaved(page);
  await page.getByTestId('linha-2').locator('.titulo-linha').click();
  await expect(page.locator('.campo-descricao')).toHaveCount(0);
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText('Texto reescrito no campo');

  // E sobrevive a recarregar, começando escondida de novo.
  await page.reload();
  await page.getByTestId('alternar-descricao-1').click();
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText('Texto reescrito no campo');
});

test('o duplo clique é atalho: o botão nomeado abre o mesmo campo, e Esc fecha', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Descrição: editar é ação nomeada');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0, description: 'Texto gravado' }]);
  await page.reload();

  await page.getByTestId('alternar-descricao-1').click();

  // A ação é nomeada em texto, não só no gesto do mouse (AC-noteon-20).
  const edit = page.getByTestId('editar-descricao-1');
  await expect(edit).toHaveText('editar descrição');
  await edit.click();
  await expect(page.locator('.campo-descricao')).toBeFocused();
  // Com o campo aberto, o botão de editar sai: não há o que abrir duas vezes.
  await expect(page.getByTestId('editar-descricao-1')).toHaveCount(0);

  // `Esc` fecha o campo e devolve o card, sem tocar no que está gravado.
  await page.keyboard.press('Escape');
  await expect(page.locator('.campo-descricao')).toHaveCount(0);
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText('Texto gravado');
});

test('AC-noteon-21 — esconder e mostrar não alteram o que está gravado', async ({ page }) => {
  const id = await createNoteOn(page, 'Descrição: esconder não apaga');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0 }]);
  await page.reload();

  await page.getByTestId('pedir-descricao-1').click();
  await page.locator('.campo-descricao').fill('Texto que precisa sobreviver a esconder');
  await waitSaved(page);

  // Esconder, mostrar de novo: o texto continua igual, agora lido no card.
  await page.getByTestId('alternar-descricao-1').click();
  await expect(page.locator('.cartao-descricao')).toHaveCount(0);
  await expect(page.locator('.campo-descricao')).toHaveCount(0);
  await page.getByTestId('alternar-descricao-1').click();
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText(
    'Texto que precisa sobreviver a esconder'
  );

  // E sobrevive a fechar e reabrir o app, começando escondida de novo.
  await page.reload();
  await expect(page.getByTestId('alternar-descricao-1')).toHaveText('mostrar descrição');
  await page.getByTestId('alternar-descricao-1').click();
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText(
    'Texto que precisa sobreviver a esconder'
  );
});

test('AC-noteon-21 — apagar é ação nomeada, distinta de esconder, e passa pelo modal', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Descrição: apagar é outra coisa');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0, description: 'Texto a apagar' }]);
  await page.reload();

  await page.getByTestId('alternar-descricao-1').click();

  // Os dois controles existem, com rótulos distintos.
  await expect(page.getByTestId('alternar-descricao-1')).toHaveText('esconder descrição');
  await expect(page.getByTestId('apagar-descricao-1')).toHaveText('apagar descrição');

  // Apagar perde conteúdo, então confirma pelo modal do design system.
  await page.getByTestId('apagar-descricao-1').click();
  const modal = page.getByTestId('modal');
  await expect(modal).toBeVisible();
  await expect(modal).toContainText('Esconder a descrição guarda o texto');

  // Esc cancela e o texto continua lá.
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(page.getByTestId('cartao-descricao-1')).toHaveText('Texto a apagar');

  await page.getByTestId('apagar-descricao-1').click();
  await page.getByTestId('modal').getByRole('button', { name: 'Apagar descrição' }).click();
  await waitSaved(page);

  // Sem descrição, a linha volta a não mostrar campo nem controle.
  await expect(page.getByTestId('descricao-linha-1')).toHaveCount(0);
  await expect(page.getByTestId('pedir-descricao-1')).toBeVisible();

  await page.reload();
  await expect(page.getByTestId('descricao-linha-1')).toHaveCount(0);
});

test('a revelação é indexada pela linha, não pela posição dela na lista', async ({ page }) => {
  const id = await createNoteOn(page, 'Descrição: revelação segue a linha');
  await seedOutline(page, id, [
    { title: 'Primeira', depth: 0, description: 'Descrição da primeira' },
    { title: 'Segunda', depth: 0, description: 'Descrição da segunda' }
  ]);
  await page.reload();

  // Revela só a primeira.
  await page.getByTestId('alternar-descricao-1').click();
  await expect(page.getByTestId('alternar-descricao-1')).toHaveText('esconder descrição');
  await expect(page.getByTestId('alternar-descricao-2')).toHaveText('mostrar descrição');

  // Descer a primeira: a revelação vai junto com ela, não fica na posição 1.
  await page.getByTestId('descer-1').click();
  await waitSaved(page);

  await expect(page.getByTestId('linha-2').locator('.titulo-linha')).toHaveValue('Primeira');
  await expect(page.getByTestId('alternar-descricao-2')).toHaveText('esconder descrição');
  await expect(page.getByTestId('alternar-descricao-1')).toHaveText('mostrar descrição');
});

test('AC-noteon-31 — a revelação não anima com prefers-reduced-motion', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();

  const id = await createNoteOn(page, 'Descrição: sem animação');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0, description: 'Texto revelado' }]);
  await page.reload();

  await page.getByTestId('alternar-descricao-1').click();
  const field = page.getByTestId('cartao-descricao-1');
  await expect(field).toBeVisible();

  // Nenhuma transição nem animação sobrevive ao bloco de reduced-motion.
  const motion = await field.evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      transition: computed.transitionDuration,
      animation: computed.animationDuration
    };
  });
  expect(Number.parseFloat(motion.transition)).toBeLessThanOrEqual(0.001);
  expect(Number.parseFloat(motion.animation)).toBeLessThanOrEqual(0.001);

  await context.close();
});

/** O texto gravado da linha, lido pela mesma rota que a tela usa. */
async function savedDescription(page: Page, noteonId: string): Promise<string> {
  const response = await page.request.get(`/api/noteons/${noteonId}`);
  return (await response.json()).nodes[0].description;
}

test('the field formats Markdown while the author types and saves the plain source', async ({
  page
}) => {
  const id = await createNoteOn(page, 'Markdown: formata ao digitar');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0 }]);
  await page.reload();
  await page.getByTestId('pedir-descricao-1').click();
  const field = page.locator('.campo-descricao');

  // O título é reconhecido na primeira letra, com o cursor ainda na linha.
  await page.keyboard.type('## O');
  await expect(field.locator('.md-heading-2')).toBeVisible();
  await expect(field.locator('.md-sign')).toHaveText('## ');
  await page.keyboard.type(' que muda');
  await page.keyboard.press('Enter');
  // Saindo da linha, o sinal some e o título fica.
  await expect(field.locator('.md-heading-2')).toHaveText('O que muda');

  // O negrito vale ao fechar os asteriscos, e eles somem no passo seguinte.
  await page.keyboard.type('Texto **forte**');
  await expect(field.locator('.md-strong')).toHaveText('**forte**');
  await page.keyboard.type(' aqui');
  await expect(field.locator('.md-strong')).toHaveText('forte');
  // Voltar para dentro do trecho devolve os sinais, para dar para desfazê-lo.
  for (let step = 0; step < 6; step += 1) await page.keyboard.press('ArrowLeft');
  await expect(field.locator('.md-strong')).toContainText('**');
  await page.keyboard.press('End');

  // A lista vira lista no espaço, e o Enter a continua.
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type('- ');
  await expect(field.locator('.md-bullet')).toHaveCount(1);
  await page.keyboard.type('um');
  await page.keyboard.press('Enter');
  await page.keyboard.type('dois');
  await expect(field.locator('.md-bullet')).toHaveCount(2);

  // O que se grava é o Markdown escrito, sem conversão nenhuma.
  await waitSaved(page);
  expect(await savedDescription(page, id)).toBe(
    '## O que muda\nTexto **forte** aqui\n\n- um\n- dois'
  );

  // E o card lê o mesmo formato, depois do Esc.
  await page.keyboard.press('Escape');
  const card = page.getByTestId('cartao-descricao-1');
  await expect(card.getByRole('heading', { name: 'O que muda' })).toBeVisible();
  await expect(card.locator('strong')).toHaveText('forte');
  await expect(card.getByRole('listitem')).toHaveText(['um', 'dois']);
});

test('the card and the Check mode read the same formatted description', async ({ page }) => {
  const id = await createNoteOn(page, 'Markdown: leitura');
  const description = [
    'Primeira linha',
    'segunda linha',
    '---',
    '1. [guia](https://example.com/guia)',
    '2. [perigo](javascript:alert(1))',
    '3. ![capa](https://example.com/capa.png)',
    '',
    '> citado',
    '',
    '- [x] feito',
    '- [ ] por fazer',
    '',
    '| a | b | c |',
    '|---|---|--:|',
    '| 1 |   | 3 |',
    '',
    '```',
    'const x = 1;',
    '```',
    '',
    '<img src=x onerror=alert(1)> e [colchetes]'
  ].join('\n');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0, description }]);
  await page.reload();
  await page.getByTestId('alternar-descricao-1').click();

  const expectFormatted = async (reader: ReturnType<Page['locator']>) => {
    // A quebra simples continua quebra, e `---` é divisória, nunca título.
    await expect(reader).toBeVisible();
    expect(await reader.locator('p').first().innerText()).toBe('Primeira linha\nsegunda linha');
    await expect(reader.locator('hr')).toHaveCount(1);
    await expect(reader.getByRole('heading')).toHaveCount(0);
    // Só endereço de web vira link; o resto segue como foi escrito.
    await expect(reader.getByRole('link')).toHaveText(['guia', 'capa']);
    await expect(reader.getByRole('link', { name: 'guia' })).toHaveAttribute(
      'href',
      'https://example.com/guia'
    );
    await expect(reader).toContainText('[perigo](javascript:alert(1))');
    await expect(reader.locator('blockquote')).toHaveText('citado');
    await expect(reader.getByRole('checkbox', { name: 'por fazer' })).not.toBeChecked();
    await expect(reader.getByRole('checkbox', { name: 'feito', exact: true })).toBeChecked();
    // A célula vazia não empurra a vizinha para a coluna errada.
    await expect(reader.locator('td')).toHaveText(['1', '', '3']);
    await expect(reader.locator('pre')).toHaveText('const x = 1;');
    // HTML digitado é texto, e a imagem é link: nada é buscado fora sozinho.
    await expect(reader.locator('img')).toHaveCount(0);
    await expect(reader).toContainText('<img src=x onerror=alert(1)> e [colchetes]');
  };

  await expectFormatted(page.getByTestId('cartao-descricao-1'));
  await page.getByTestId('modo-check').click();
  await expectFormatted(page.getByTestId('check-linha-1').locator('.descricao-check'));
});

test('a task is checked in the field, and the length limit keeps what fits', async ({ page }) => {
  const id = await createNoteOn(page, 'Markdown: tarefa e teto');
  await seedOutline(page, id, [
    { title: 'Fundamentos', depth: 0, description: '- [ ] gravar a aula\n\nfim' }
  ]);
  await page.reload();
  await page.getByTestId('alternar-descricao-1').click();
  await page.getByTestId('cartao-descricao-1').dblclick();

  await page.locator('.campo-descricao .md-task').click();
  await expect(page.locator('.campo-descricao .md-task')).toHaveAttribute('aria-checked', 'true');
  await waitSaved(page);
  expect(await savedDescription(page, id)).toBe('- [x] gravar a aula\n\nfim');

  // Colar além do teto grava o que coube, como o campo nativo fazia.
  await page.evaluate(() => navigator.clipboard.writeText('a'.repeat(3000)));
  await page.keyboard.press('ControlOrMeta+v');
  await waitSaved(page);
  const saved = await savedDescription(page, id);
  expect(saved).toHaveLength(2000);
  expect(saved.startsWith('- [x] gravar a aula\n\nfimaaa')).toBe(true);
});

test('pressing Enter on an empty item leaves the list', async ({ page }) => {
  const id = await createNoteOn(page, 'Markdown: sair da lista');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0 }]);
  await page.reload();
  await page.getByTestId('pedir-descricao-1').click();

  await page.keyboard.type('- um');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type('fora da lista');
  await expect(page.locator('.campo-descricao .md-bullet')).toHaveCount(1);
  await waitSaved(page);
  expect(await savedDescription(page, id)).toBe('- um\n\nfora da lista');
});

test('closing the field shows the text just typed, before it is saved', async ({ page }) => {
  const id = await createNoteOn(page, 'Markdown: fechar logo depois');
  await seedOutline(page, id, [{ title: 'Fundamentos', depth: 0, description: 'Texto antigo' }]);
  await page.reload();
  await page.getByTestId('alternar-descricao-1').click();
  await page.getByTestId('cartao-descricao-1').dblclick();

  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('Texto **novo**');
  await page.keyboard.press('Escape');
  expect(await page.getByTestId('cartao-descricao-1').innerText()).toBe('Texto novo');
});
