/**
 * O modal grava um nivel por vez, num laco. Se o segundo for recusado, o
 * primeiro ja foi para o disco: a tela mostra erro e metade da mudanca ficou.
 */
const API = 'http://127.0.0.1:3412/api';

async function call(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

const tiersOf = (result) => result.body?.tiers ?? [];
const start = tiersOf(await call('GET', '/noteons'));
console.log(`[antes] ${JSON.stringify(start)}`);

// Reproduz a ordem do modal: nivel 2 primeiro (listTiers ordena por level DESC),
// depois nivel 1. O primeiro e valido; o segundo tem rotulo vazio.
const first = await call('PATCH', '/highlight-tiers/2', { label: 'Mudou', color: 'lilac' });
const second = await call('PATCH', '/highlight-tiers/1', { label: '', color: 'sky' });
console.log(`[nivel 2] HTTP ${first.status}`);
console.log(`[nivel 1] HTTP ${second.status} ${second.body?.fields?.[0]?.field ?? ''}`);

const after = tiersOf(await call('GET', '/noteons'));
console.log(`[depois] ${JSON.stringify(after)}`);

const level2 = after.find((tier) => tier.level === 2);
const partial = level2?.label === 'Mudou' && second.status === 422;
console.log(
  `${partial ? 'ACHADO' : 'ok'} escrita parcial: o nivel 2 ficou gravado enquanto o 1 foi recusado`
);

// Limpeza.
await call('PATCH', '/highlight-tiers/2', { label: 'Super destaque', color: 'gold' });
await call('PATCH', '/highlight-tiers/1', { label: 'Destaque', color: 'sky' });
console.log(`[limpeza] ${JSON.stringify(tiersOf(await call('GET', '/noteons')))}`);
