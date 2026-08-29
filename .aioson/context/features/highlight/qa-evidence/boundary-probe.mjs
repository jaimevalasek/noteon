/**
 * Sondagem QA das fronteiras do destaque no servidor real. Cria descartaveis,
 * exercita as recusas e as hipoteses que a suite nao cobria, e limpa no fim.
 *
 * As tres ultimas secoes sao as reproducoes dos achados do ciclo 1: elas
 * falhavam antes da correcao e existem para nao deixarem de falhar em silencio.
 */
const API = 'http://127.0.0.1:3412/api';

async function call(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await response.text();
  let parsed = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    /* deixa como texto */
  }
  return { status: response.status, body: parsed };
}

function report(label, ok, detail) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ` -> ${detail}` : ''}`);
}

const created = [];
async function make(title) {
  const result = await call('POST', '/noteons', { title });
  created.push(result.body.noteon.id);
  return result.body.noteon;
}

const field = (result) => result.body?.fields?.[0]?.field ?? '';
const find = (result, id) => result.body?.noteons?.find((entry) => entry.id === id);
const tier = (level, label, color) => ({ level, label, color });
const DEFAULT_TIERS = [tier(2, 'Super destaque', 'gold'), tier(1, 'Destaque', 'sky')];
const saveTiers = (tiers) => call('PUT', '/highlight-tiers', { tiers });

// --- AC-highlight-03: o conjunto de niveis ---
const target = await make('QA probe — niveis');
for (const level of [3, -1, 1.5, 'dois', '2', null]) {
  const result = await call('PATCH', `/noteons/${target.id}/highlight`, { highlight: level });
  report(
    `AC-03 nivel ${JSON.stringify(level)} recusado`,
    result.status === 422 && field(result) === 'highlight',
    `HTTP ${result.status} ${field(result)}`
  );
}
const noLevel = await call('PATCH', `/noteons/${target.id}/highlight`, {});
report(
  'AC-03 corpo sem nivel recusado',
  noLevel.status === 422 && field(noLevel) === 'highlight',
  `HTTP ${noLevel.status} ${field(noLevel)}`
);

// --- Q-02 do ciclo 1: o corpo sem `highlightLabel` preserva o rotulo? ---
await call('PATCH', `/noteons/${target.id}/highlight`, {
  highlight: 2,
  highlightLabel: 'Regravar aula 3'
});
const omitted = await call('PATCH', `/noteons/${target.id}/highlight`, { highlight: 1 });
report(
  'Q-02 corpo sem highlightLabel preserva o rotulo gravado',
  find(omitted, target.id)?.highlightLabel === 'Regravar aula 3',
  `rotulo agora = ${JSON.stringify(find(omitted, target.id)?.highlightLabel)}`
);
const cleared = await call('PATCH', `/noteons/${target.id}/highlight`, {
  highlight: 1,
  highlightLabel: ''
});
report(
  'Q-02 rotulo vazio continua voltando ao padrao do nivel',
  find(cleared, target.id)?.highlightLabel === '',
  `rotulo agora = ${JSON.stringify(find(cleared, target.id)?.highlightLabel)}`
);

// --- AC-highlight-04: updated_at intocado ao marcar ---
const dated = await make('QA probe — data intocada');
const before = dated.updatedAt;
const marked = await call('PATCH', `/noteons/${dated.id}/highlight`, { highlight: 2 });
report(
  'AC-04 marcar nao mexe em updated_at',
  find(marked, dated.id)?.updatedAt === before,
  `${before} -> ${find(marked, dated.id)?.updatedAt}`
);

// --- AC-highlight-11: cor fora do conjunto, recusada pelo servidor ---
for (const color of ['danger', 'perigo', '#e25d5d', 'GOLD', '']) {
  const result = await saveTiers([DEFAULT_TIERS[0], tier(1, 'Destaque', color)]);
  report(
    `AC-11 cor ${JSON.stringify(color)} recusada`,
    result.status === 422 && field(result) === 'tiers.1.color',
    `HTTP ${result.status} ${field(result)}`
  );
}

// --- AC-highlight-07: rotulo do nivel obrigatorio ---
const empty = await saveTiers([DEFAULT_TIERS[0], tier(1, '  ', 'sky')]);
report(
  'AC-07 rotulo de nivel vazio recusado',
  empty.status === 422 && field(empty) === 'tiers.1.label',
  `HTTP ${empty.status} ${field(empty)}`
);
const long = await saveTiers([DEFAULT_TIERS[0], tier(1, 'a'.repeat(25), 'sky')]);
report(
  'AC-07 rotulo de nivel acima de 24 recusado',
  long.status === 422 && field(long) === 'tiers.1.label',
  `HTTP ${long.status} ${field(long)}`
);

// --- Q-01 do ciclo 1: recusar um nivel nao deixa o outro gravado ---
const beforeTiers = (await call('GET', '/noteons')).body.tiers;
const refused = await saveTiers([tier(2, 'Mudou', 'lilac'), tier(1, '', 'sky')]);
const afterTiers = (await call('GET', '/noteons')).body.tiers;
report(
  'Q-01 nivel recusado nao deixa o outro gravado',
  refused.status === 422 && JSON.stringify(beforeTiers) === JSON.stringify(afterTiers),
  `HTTP ${refused.status}; niveis no disco = ${JSON.stringify(afterTiers)}`
);

// --- AC-highlight-06: renomear o nivel nao toca em linha de noteons ---
const plain = await make('QA probe — usa o padrao');
const own = await make('QA probe — tem o proprio');
await call('PATCH', `/noteons/${plain.id}/highlight`, { highlight: 2, highlightLabel: '' });
await call('PATCH', `/noteons/${own.id}/highlight`, { highlight: 2, highlightLabel: 'So meu' });
const renamed = await saveTiers([tier(2, 'Prioridade maxima', 'green'), DEFAULT_TIERS[1]]);
report(
  'AC-06 renomear o nivel nao copia rotulo para dentro do NoteOn',
  find(renamed, plain.id)?.highlightLabel === '' &&
    find(renamed, own.id)?.highlightLabel === 'So meu',
  `padrao=${JSON.stringify(find(renamed, plain.id)?.highlightLabel)} proprio=${JSON.stringify(find(renamed, own.id)?.highlightLabel)}`
);

// --- AC-highlight-04/05: a ordem que o servidor devolve ---
await call('PATCH', `/noteons/${own.id}/highlight`, { highlight: 1 });
const catalog = await call('GET', '/noteons');
const levels = catalog.body.noteons.map((entry) => entry.highlight);
report(
  'AC-04 faixas em ordem decrescente',
  levels.every((level, index) => index === 0 || levels[index - 1] >= level),
  JSON.stringify(levels)
);
const dates = catalog.body.noteons.filter((e) => e.highlight === 0).map((e) => e.updatedAt);
report(
  'AC-05 dentro da faixa normal, o mais recente vem antes',
  JSON.stringify(dates) === JSON.stringify([...dates].sort().reverse())
);

// --- Ownership e forma da lista ---
const ghost = await saveTiers([DEFAULT_TIERS[0], tier(0, 'Normal', 'smoke')]);
report(
  'nivel 0 nao e configuravel',
  ghost.status === 422 && field(ghost) === 'tiers.1.level',
  `HTTP ${ghost.status} ${field(ghost)}`
);
const half = await saveTiers([DEFAULT_TIERS[0]]);
report(
  'lista de niveis incompleta recusada',
  half.status === 422 && field(half) === 'tiers',
  `HTTP ${half.status} ${field(half)}`
);
const missing = await call('PATCH', '/noteons/nao-existe/highlight', { highlight: 2 });
report('NoteOn inexistente recusado', missing.status === 404, `HTTP ${missing.status}`);

// Limpeza: niveis ao padrao e descartaveis fora.
await saveTiers(DEFAULT_TIERS);
for (const id of created) await call('DELETE', `/noteons/${id}`);
console.log(
  `[limpeza] niveis devolvidos: ${JSON.stringify((await call('GET', '/noteons')).body.tiers)}`
);
