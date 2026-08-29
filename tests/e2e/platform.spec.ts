import { expect, test } from '@playwright/test';

/**
 * O contrato com o AIOSON Play conferido no app rodando: o catálogo só anuncia
 * rota que existe, e a primeira tela é o produto — sem login e sem configuração.
 */

test('AC-noteon-29 — GET /api/aioson-play anuncia só rotas que respondem de verdade', async ({
  request
}) => {
  const response = await request.get('/api/aioson-play');
  expect(response.status()).toBe(200);

  const catalog = (await response.json()) as {
    slug: string;
    name: string;
    version: string;
    api_base_url: string;
    endpoints: { path: string; method: string; description: string }[];
    events: string[];
  };

  expect(catalog.slug).toBe('noteon');
  expect(catalog.name).toBe('NoteOn');
  expect(catalog.api_base_url).toMatch(/^http:\/\/localhost:\d+$/);
  expect(catalog.endpoints.length).toBeGreaterThan(5);

  const parameterized = /[:{*]/;
  for (const endpoint of catalog.endpoints) {
    expect(endpoint.description.length, endpoint.path).toBeGreaterThan(10);
    if (endpoint.method !== 'GET' || parameterized.test(endpoint.path)) continue;
    const probe = await request.get(endpoint.path);
    expect(probe.status(), `rota anunciada ${endpoint.path}`).toBe(200);
  }

  // Nada de rota inventada: uma que não existe devolve o erro tipado do app.
  const missing = await request.get('/api/rota-que-nao-existe');
  expect(missing.status()).toBe(404);
  expect((await missing.json()).code).toBe('not_found');
});

test('AC-noteon-26 — o app abre direto no produto, sem login e sem tela de configuração', async ({
  page
}) => {
  await page.goto('/');
  await expect(page.locator('#topbar')).toBeVisible();

  // A primeira tela é o produto: o catálogo de NoteOns.
  await expect(page).toHaveURL(/#\/noteons/);
  await expect(page.getByTestId('noteons-lista')).toBeVisible();

  // Nenhum campo de senha, nenhum formulário de login.
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  const body = (await page.locator('body').innerText()).toLowerCase();
  for (const term of ['entrar com', 'fazer login', 'senha', 'auth url', 'binding id']) {
    expect(body, `a primeira tela pede "${term}"`).not.toContain(term);
  }

  // O produto não guarda token nenhum: não há sessão para configurar.
  const storage = await page.evaluate(() => Object.keys(window.localStorage));
  expect(storage).toEqual([]);
});

test('AC-noteon-26 — as rotas do app anterior não abrem tela nenhuma', async ({ page }) => {
  for (const hash of ['#/rundowns', '#/board', '#/stage', '#/library', '#/report']) {
    await page.goto(`/${hash}`);
    // Hash desconhecido cai no catálogo: nenhuma tela do domínio antigo responde.
    await expect(page.getByTestId('noteons-lista')).toBeVisible();
    const body = await page.locator('body').innerText();
    expect(body, hash).not.toMatch(/\bpauta\b/i);
    expect(body, hash).not.toMatch(/\bbancada\b/i);
    expect(body, hash).not.toMatch(/\bpalco\b/i);
    expect(body, hash).not.toMatch(/\bacervo\b/i);
  }
});

test('AC-noteon-26 — nenhuma rota do app anterior responde na API', async ({ request }) => {
  for (const path of [
    '/api/rundowns',
    '/api/blocks',
    '/api/runs',
    '/api/library',
    '/api/preferences',
    '/api/attachments'
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect((await response.json()).code, path).toBe('not_found');
  }
});
