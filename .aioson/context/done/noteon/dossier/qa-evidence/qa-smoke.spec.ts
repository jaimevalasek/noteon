import { expect, test } from '@playwright/test';

/**
 * Smoke de producao do QA: dirige o app que `pnpm dev` ja subiu, com
 * AIOSON_APP_DIR na raiz do repositorio — o mesmo caminho que o AIOSON Play usa
 * no dev-link. Nenhuma fixture, nenhum servidor paralelo.
 */

const NAME = 'QA smoke — Curso de verificacao';

test('production smoke — catalogo, estrutura, estilo, descricao, midia, persistencia e exclusao', async ({
  page
}) => {
  // 1. Entrada normal: abrir a raiz, sem hash.
  await page.goto('/');
  await expect(page.getByTestId('noteons-lista')).toBeVisible();
  await expect(page.locator('h1')).toHaveText('NoteOns');

  // 2. Criar um NoteOn pelo formulario real.
  await page.getByTestId('acao-criar-noteon').click();
  await page.getByLabel('Nome do NoteOn').fill(NAME);
  await page.getByRole('button', { name: 'Criar', exact: true }).click();
  await expect(page).toHaveURL(/#\/noteon\//);
  const noteonId = (page.url().split('#/noteon/')[1] ?? '').split('?')[0];
  expect(noteonId).not.toBe('');
  console.log(`[smoke] noteon criado: ${noteonId}`);

  // 3. Convite do NoteOn vazio, e primeira linha nasce Modulo.
  await expect(page.getByTestId('estado-vazio-estrutura')).toBeVisible();
  await page.getByTestId('escrever-primeiro-modulo').click();
  await expect(page.getByTestId('linha-1')).toBeVisible();
  await expect(page.getByTestId('linha-1')).toHaveAttribute('data-level', '0');
  await expect(page.getByTestId('linha-1')).toHaveAttribute('data-style', 'h2');

  const title1 = page.locator('[data-testid="linha-1"] input.titulo-linha');
  await title1.fill('Fundamentos');
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravando…');
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado', { timeout: 10_000 });

  // 4. Linha 2 nasce irma; avancar leva ao nivel Item e o estilo nasce h3.
  await page.getByTestId('adicionar-abaixo-1').click();
  await expect(page.getByTestId('linha-2')).toBeVisible();
  await page.locator('[data-testid="linha-2"] input.titulo-linha').fill('Aula inaugural');
  await page.getByTestId('avancar-2').click();
  await expect(page.getByTestId('linha-2')).toHaveAttribute('data-level', '1');
  await expect(page.getByTestId('linha-2')).toHaveAttribute('data-style', 'h3');

  // 5. Linha 3: Subitem, com o teto de tres niveis fechando o avanco.
  await page.getByTestId('adicionar-abaixo-2').click();
  await page.locator('[data-testid="linha-3"] input.titulo-linha').fill('Detalhe da aula');
  await page.getByTestId('avancar-3').click();
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-level', '2');
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-style', 'text');
  await expect(page.getByTestId('avancar-3')).toBeDisabled();

  // 6. Estilo escolhido a mao sobrevive a troca de nivel (RULE-noteon-05).
  await page.getByTestId('estilo-3').selectOption('bold');
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-style', 'bold');
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado', { timeout: 10_000 });
  await page.getByTestId('recuar-3').click();
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-level', '1');
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-style', 'bold');
  await page.getByTestId('avancar-3').click();
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-level', '2');

  // 7. Descricao: so existe onde foi pedida, comeca escondida, esconder nao apaga.
  await expect(page.getByTestId('descricao-linha-2')).toHaveCount(0);
  await page.getByTestId('pedir-descricao-2').click();
  const note = page.locator('[data-testid="descricao-linha-2"] textarea');
  await note.fill('Abertura do curso, com o mapa dos modulos.');
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado', { timeout: 10_000 });
  await page.getByTestId('alternar-descricao-2').click();
  await expect(page.locator('[data-testid="descricao-linha-2"] textarea')).toHaveCount(0);
  await expect(page.getByTestId('alternar-descricao-2')).toHaveText('mostrar descrição');
  await page.getByTestId('alternar-descricao-2').click();
  await expect(page.locator('[data-testid="descricao-linha-2"] textarea')).toHaveValue(
    'Abertura do curso, com o mapa dos modulos.'
  );

  // 8. Midia: um link por linha, tocando em embed sem cookie de rastreio.
  await page.getByTestId('pedir-midia-2').click();
  await page
    .locator('[data-testid="midia-linha-2"] input')
    .fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await expect(page.getByTestId('estado-gravacao')).toHaveText('gravado', { timeout: 10_000 });
  await expect(page.getByTestId('abrir-midia-2')).toBeVisible();
  await page.getByTestId('abrir-midia-2').click();
  await expect(page.getByTestId('modal')).toBeVisible();
  await expect(page.getByTestId('midia-iframe')).toHaveAttribute(
    'src',
    /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/
  );
  await expect(page.getByTestId('abrir-em-nova-janela')).toBeVisible();
  await page.screenshot({ path: '.aioson/context/features/noteon/qa-evidence/shots/modal-midia.png', fullPage: true });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('modal')).toHaveCount(0);

  // 9. Link invalido e recusado na propria linha (AC-noteon-25).
  await page.getByTestId('pedir-midia-1').click();
  await page.locator('[data-testid="midia-linha-1"] input').fill('C:/Users/alguem/video.mp4');
  await expect(page.locator('[data-testid="midia-linha-1"] .erro-campo')).toBeVisible();
  await expect(page.locator('[data-testid="midia-linha-1"] input')).toHaveAttribute(
    'aria-invalid',
    'true'
  );
  await page.getByTestId('fechar-midia-1').click();

  // 10. Persistencia real: recarregar traz tudo como foi deixado.
  await page.reload();
  await expect(page.getByTestId('linha-3')).toBeVisible();
  await expect(page.locator('[data-testid="linha-1"] input.titulo-linha')).toHaveValue(
    'Fundamentos'
  );
  await expect(page.locator('[data-testid="linha-2"] input.titulo-linha')).toHaveValue(
    'Aula inaugural'
  );
  await expect(page.getByTestId('linha-2')).toHaveAttribute('data-level', '1');
  await expect(page.getByTestId('linha-3')).toHaveAttribute('data-style', 'bold');
  await expect(page.getByTestId('abrir-midia-2')).toBeVisible();
  // Descricao gravada volta escondida, com o controle nomeado em texto.
  await expect(page.getByTestId('alternar-descricao-2')).toHaveText('mostrar descrição');
  await expect(page.locator('[data-testid="descricao-linha-2"] textarea')).toHaveCount(0);
  await page.screenshot({ path: '.aioson/context/features/noteon/qa-evidence/shots/estrutura.png', fullPage: true });

  // 11. Rotas do dominio anterior nao abrem tela nenhuma.
  for (const hash of ['#/rundowns', '#/board', '#/stage', '#/library', '#/report']) {
    await page.goto(`/${hash}`);
    await expect(page.getByTestId('noteons-lista')).toBeVisible();
  }
  const body = ((await page.locator('body').innerText()) ?? '').toLowerCase();
  for (const term of ['clave', 'pauta', 'bloco', 'resgate', 'palco', 'bancada', 'acervo', 'ao ar']) {
    expect(body, `termo proibido na tela: ${term}`).not.toContain(term);
  }
  await page.screenshot({ path: '.aioson/context/features/noteon/qa-evidence/shots/catalogo.png', fullPage: true });

  // 12. Excluir passa pelo modal, Esc cancela, e confirmar apaga de verdade.
  const row = page.getByTestId(`noteon-${noteonId}`);
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Apagar' }).click();
  await expect(page.getByTestId('modal')).toContainText(NAME);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('modal')).toHaveCount(0);
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: 'Apagar' }).click();
  await page.getByRole('button', { name: 'Apagar NoteOn' }).click();
  await expect(page.getByTestId(`noteon-${noteonId}`)).toHaveCount(0);

  // Boundary real: o servidor deixou de conhecer o NoteOn.
  const gone = await page.request.get(`/api/noteons/${noteonId}`);
  expect(gone.status()).toBe(404);
  console.log(`[smoke] noteon ${noteonId} apagado; GET devolve 404`);
});
