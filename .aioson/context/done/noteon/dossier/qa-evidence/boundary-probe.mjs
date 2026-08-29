/**
 * Sondagem QA das fronteiras do servidor real (o `pnpm dev` que ja esta no ar).
 * Cria um NoteOn descartavel, exercita as recusas e apaga no fim.
 */
const API = 'http://127.0.0.1:3362/api';

async function call(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined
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

function report(label, result, expectedStatus) {
  const mark = result.status === expectedStatus ? 'PASS' : 'FAIL';
  const detail =
    typeof result.body === 'object' && result.body?.fields?.length
      ? `${result.body.fields[0].field} — ${result.body.fields[0].message}`
      : typeof result.body === 'object'
        ? (result.body.message ?? '')
        : String(result.body).slice(0, 120);
  console.log(`${mark} ${label} -> HTTP ${result.status} (esperado ${expectedStatus}) ${detail}`);
}

const line = (title, depth) => ({
  id: '',
  title,
  depth,
  style: 'text',
  styleLocked: false,
  description: '',
  mediaUrl: ''
});

const created = await call('POST', '/noteons', { title: 'QA probe — fronteiras' });
const id = created.body.noteon.id;
console.log(`[probe] noteon descartavel: ${id}`);

// AC-noteon-10 — primeira linha fora do nivel 1
report(
  'AC-10 primeira linha fora do nivel Modulo',
  await call('PUT', `/noteons/${id}/outline`, { nodes: [line('Item solto', 1)] }),
  422
);

// AC-noteon-10 — salto de mais de um nivel
report(
  'AC-10 salto de dois niveis',
  await call('PUT', `/noteons/${id}/outline`, { nodes: [line('Modulo', 0), line('Salto', 2)] }),
  422
);

// AC-noteon-10 — quarto nivel
report(
  'AC-10 quarto nivel',
  await call('PUT', `/noteons/${id}/outline`, {
    nodes: [line('Modulo', 0), line('Item', 1), line('Subitem', 2), line('Quarto', 3)]
  }),
  422
);

// AC-noteon-14 — teto de 300 linhas
const over = [line('Modulo', 0)];
for (let index = 1; index < 301; index += 1) over.push(line(`Item ${index}`, 1));
report('AC-14 301 linhas recusadas', await call('PUT', `/noteons/${id}/outline`, { nodes: over }), 422);

const exactly = [line('Modulo', 0)];
for (let index = 1; index < 300; index += 1) exactly.push(line(`Item ${index}`, 1));
const at300 = await call('PUT', `/noteons/${id}/outline`, { nodes: exactly });
report('AC-14 exatamente 300 linhas aceitas', at300, 200);
console.log(`      linhas persistidas: ${at300.body?.nodes?.length}`);

// Volta a uma estrutura pequena para as sondagens de conteudo.
const small = await call('PUT', `/noteons/${id}/outline`, {
  nodes: [line('Modulo', 0), line('Item', 1)]
});
const nodeId = small.body.nodes[1].id;

// AC-noteon-34 — titulo acima de 200 e descricao acima de 2000
report(
  'AC-34 titulo com 201 caracteres',
  await call('PATCH', `/noteons/${id}/nodes/${nodeId}`, { title: 'a'.repeat(201) }),
  422
);
report(
  'AC-34 descricao com 2001 caracteres',
  await call('PATCH', `/noteons/${id}/nodes/${nodeId}`, { description: 'a'.repeat(2001) }),
  422
);
report(
  'AC-34 titulo com 200 caracteres aceito',
  await call('PATCH', `/noteons/${id}/nodes/${nodeId}`, { title: 'a'.repeat(200) }),
  200
);

// AC-noteon-25 — link de midia invalido
report(
  'AC-25 link absoluto de maquina recusado',
  await call('PATCH', `/noteons/${id}/nodes/${nodeId}`, { mediaUrl: '/home/alguem/video.mp4' }),
  422
);
report(
  'AC-25 esquema javascript: recusado',
  await call('PATCH', `/noteons/${id}/nodes/${nodeId}`, { mediaUrl: 'javascript:alert(1)' }),
  422
);
report(
  'AC-25 link https aceito',
  await call('PATCH', `/noteons/${id}/nodes/${nodeId}`, {
    mediaUrl: 'https://youtu.be/dQw4w9WgXcQ'
  }),
  200
);

// AC-noteon-22 — um link por linha: gravar de novo troca o que havia
const swapped = await call('PATCH', `/noteons/${id}/nodes/${nodeId}`, {
  mediaUrl: 'https://www.youtube.com/shorts/abc12345678'
});
const stored = swapped.body?.nodes?.find((node) => node.id === nodeId)?.mediaUrl;
console.log(
  `${stored === 'https://www.youtube.com/shorts/abc12345678' ? 'PASS' : 'FAIL'} AC-22 um link por linha -> ${stored}`
);

// Idempotencia do PUT estrutural (controle de concorrencia do plano)
const firstPut = await call('PUT', `/noteons/${id}/outline`, {
  nodes: small.body.nodes.map((node) => ({ ...node }))
});
const secondPut = await call('PUT', `/noteons/${id}/outline`, {
  nodes: firstPut.body.nodes.map((node) => ({ ...node }))
});
const sameIds =
  JSON.stringify(firstPut.body.nodes.map((n) => n.id)) ===
  JSON.stringify(secondPut.body.nodes.map((n) => n.id));
console.log(`${sameIds ? 'PASS' : 'FAIL'} PUT idempotente -> mesmos ids nas duas escritas`);

// Ownership: PATCH numa linha de outro NoteOn
const other = await call('POST', '/noteons', { title: 'QA probe — outro dono' });
report(
  'linha de outro NoteOn recusada',
  await call('PATCH', `/noteons/${other.body.noteon.id}/nodes/${nodeId}`, { title: 'invasao' }),
  404
);

// Limpeza: os dois descartaveis saem pelo caminho real.
await call('DELETE', `/noteons/${id}`);
await call('DELETE', `/noteons/${other.body.noteon.id}`);
const gone = await call('GET', `/noteons/${id}`);
console.log(`${gone.status === 404 ? 'PASS' : 'FAIL'} limpeza -> GET do apagado devolve ${gone.status}`);
