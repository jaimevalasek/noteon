import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestServer } from '../helpers/testServer';
import type { TestServer } from '../helpers/testServer';
import type { HighlightTier, NoteOnSummary } from '../../shared/types';

let server: TestServer;

interface CatalogBody {
  noteons: NoteOnSummary[];
  tiers: HighlightTier[];
}
interface CreatedBody {
  noteon: NoteOnSummary;
}
interface ErrorBody {
  code: string;
  message: string;
  fields: { field: string; message: string }[];
}

async function createNoteOn(title: string): Promise<NoteOnSummary> {
  const { status, body } = await server.request<CreatedBody>('POST', '/api/noteons', { title });
  expect(status).toBe(201);
  return body.noteon;
}

async function setHighlight(id: string, highlight: number, highlightLabel = '') {
  return server.request<CatalogBody & ErrorBody>('PATCH', `/api/noteons/${id}/highlight`, {
    highlight,
    highlightLabel
  });
}

/** O corpo cru, para os casos de campo ausente que o helper acima não alcança. */
async function patchHighlight(id: string, body: unknown) {
  return server.request<CatalogBody & ErrorBody>('PATCH', `/api/noteons/${id}/highlight`, body);
}

async function saveTiers(tiers: unknown) {
  return server.request<CatalogBody & ErrorBody>('PUT', '/api/highlight-tiers', { tiers });
}

const DEFAULT_TIERS = [
  { level: 2, label: 'Super destaque', color: 'gold' },
  { level: 1, label: 'Destaque', color: 'sky' }
];

async function catalog(): Promise<CatalogBody> {
  const { status, body } = await server.request<CatalogBody>('GET', '/api/noteons');
  expect(status).toBe(200);
  return body;
}


beforeAll(async () => {
  server = await startTestServer();
});

afterAll(async () => {
  await server.close();
});

describe('AC-highlight-16 — os níveis nascem semeados', () => {
  it('AC-highlight-16 — o catálogo devolve os dois níveis com rótulo e cor padrão', async () => {
    const body = await catalog();
    expect(body.tiers).toEqual([
      { level: 2, label: 'Super destaque', color: 'gold' },
      { level: 1, label: 'Destaque', color: 'sky' }
    ]);
  });

  it('AC-highlight-16 — todo NoteOn nasce no nível normal e sem rótulo próprio', async () => {
    const noteon = await createNoteOn('Curso recém-criado');
    expect(noteon.highlight).toBe(0);
    expect(noteon.highlightLabel).toBe('');
  });
});

describe('AC-highlight-03 — o servidor guarda o conjunto de níveis', () => {
  it('AC-highlight-03 — recusa nível fora dos três, nomeando o campo', async () => {
    const noteon = await createNoteOn('Curso com nível inválido');
    for (const level of [3, -1, 99]) {
      const { status, body } = await setHighlight(noteon.id, level);
      expect(status, `nível ${level}`).toBe(422);
      expect(body.fields[0].field).toBe('highlight');
    }
  });

  it('AC-highlight-03 — recusa a marcação de um NoteOn que não existe', async () => {
    const { status, body } = await setHighlight('nao-existe', 2);
    expect(status).toBe(404);
    expect(body.code).toBe('not_found');
  });
});

describe('AC-highlight-04 — a ordem sai do destaque e depois da atualização', () => {
  it('AC-highlight-04 — super destaques primeiro, destaques depois, normais por último', async () => {
    const older = await createNoteOn('Ordem: normal antigo');
    const newer = await createNoteOn('Ordem: normal novo');
    const marked = await createNoteOn('Ordem: destaque');
    const top = await createNoteOn('Ordem: super destaque');

    await setHighlight(marked.id, 1);
    const body = (await setHighlight(top.id, 2)).body;

    const order = body.noteons.map((noteon) => noteon.title);
    expect(order.indexOf('Ordem: super destaque')).toBeLessThan(order.indexOf('Ordem: destaque'));
    expect(order.indexOf('Ordem: destaque')).toBeLessThan(order.indexOf('Ordem: normal novo'));
    // Dentro da faixa normal, o mais recente continua vindo antes.
    expect(order.indexOf('Ordem: normal novo')).toBeLessThan(order.indexOf('Ordem: normal antigo'));
    expect(older.id).not.toBe(newer.id);
  });

  it('AC-highlight-04 — marcar não mexe na data de atualização do NoteOn', async () => {
    const noteon = await createNoteOn('Curso que não é editado ao destacar');
    const before = noteon.updatedAt;

    const { body } = await setHighlight(noteon.id, 2);
    const after = body.noteons.find((entry) => entry.id === noteon.id);
    expect(after?.updatedAt).toBe(before);
  });
});

describe('AC-highlight-05 — sem destaque, a ordem é a de antes', () => {
  it('AC-highlight-05 — catálogo sem destaque mantém a ordem de antes', async () => {
    const body = await catalog();
    const normals = body.noteons.filter((noteon) => noteon.highlight === 0);
    const dates = normals.map((noteon) => noteon.updatedAt);
    const sorted = [...dates].sort().reverse();
    expect(dates).toEqual(sorted);
  });
});

describe('AC-highlight-09 — o rótulo próprio do NoteOn', () => {
  it('AC-highlight-09 — rótulo próprio aceita até 24 caracteres e recusa acima disso', async () => {
    const noteon = await createNoteOn('Curso com rótulo próprio');

    const exact = await setHighlight(noteon.id, 2, 'a'.repeat(24));
    expect(exact.status).toBe(200);

    const tooLong = await setHighlight(noteon.id, 2, 'a'.repeat(25));
    expect(tooLong.status).toBe(422);
    expect(tooLong.body.fields[0].field).toBe('highlightLabel');
  });

  it('AC-highlight-09 — rótulo próprio vazio significa usar o padrão do nível', async () => {
    const noteon = await createNoteOn('Curso que volta ao padrão');
    await setHighlight(noteon.id, 2, 'Lança em março');

    const { status, body } = await setHighlight(noteon.id, 2, '');
    expect(status).toBe(200);
    expect(body.noteons.find((entry) => entry.id === noteon.id)?.highlightLabel).toBe('');
  });
});

describe('AC-highlight-10 — desmarcar não apaga o rótulo próprio', () => {
  it('AC-highlight-10 — o rótulo volta quando o NoteOn é destacado de novo', async () => {
    const noteon = await createNoteOn('Curso que perde e recupera o destaque');
    await setHighlight(noteon.id, 2, 'Regravar aula 3');

    const cleared = await setHighlight(noteon.id, 0, 'Regravar aula 3');
    const normal = cleared.body.noteons.find((entry) => entry.id === noteon.id);
    expect(normal?.highlight).toBe(0);
    expect(normal?.highlightLabel).toBe('Regravar aula 3');

    const again = await setHighlight(noteon.id, 1, 'Regravar aula 3');
    const back = again.body.noteons.find((entry) => entry.id === noteon.id);
    expect(back?.highlight).toBe(1);
    expect(back?.highlightLabel).toBe('Regravar aula 3');
  });
});

describe('AC-highlight-08 — o rótulo próprio não vaza para os vizinhos', () => {
  it('AC-highlight-08 — marcar com rótulo próprio não toca em nenhum outro', async () => {
    const own = await createNoteOn('Curso com rótulo só dele');
    const neighbour = await createNoteOn('Curso vizinho no mesmo nível');

    await setHighlight(neighbour.id, 2);
    const { body } = await setHighlight(own.id, 2, 'Só meu');

    expect(body.noteons.find((entry) => entry.id === own.id)?.highlightLabel).toBe('Só meu');
    expect(body.noteons.find((entry) => entry.id === neighbour.id)?.highlightLabel).toBe('');
  });
});

describe('AC-highlight-06 — o rótulo do nível vale para todos que não sobrescrevem', () => {
  it('AC-highlight-06 — renomear o nível troca o texto para todos, sem tocar em linha nenhuma', async () => {
    const plain = await createNoteOn('Curso que usa o padrão');
    const own = await createNoteOn('Curso com rótulo só dele');
    await setHighlight(plain.id, 2);
    await setHighlight(own.id, 2, 'Lança em março');

    const { status, body } = await saveTiers([
      { level: 2, label: 'Prioridade máxima', color: 'green' },
      { level: 1, label: 'Destaque', color: 'sky' }
    ]);
    expect(status).toBe(200);
    expect(body.tiers.find((tier) => tier.level === 2)).toEqual({
      level: 2,
      label: 'Prioridade máxima',
      color: 'green'
    });

    // O rótulo do nível vale por referência: nenhuma linha de `noteons` mudou.
    expect(body.noteons.find((entry) => entry.id === plain.id)?.highlightLabel).toBe('');
    expect(body.noteons.find((entry) => entry.id === own.id)?.highlightLabel).toBe('Lança em março');

    // Volta ao padrão para não contaminar os testes seguintes.
    await saveTiers(DEFAULT_TIERS);
  });
});

describe('AC-highlight-07 e AC-highlight-11 — o servidor guarda rótulo e cor do nível', () => {
  it('AC-highlight-07 — recusa rótulo de nível vazio, nomeando o campo', async () => {
    const { status, body } = await saveTiers([
      { level: 2, label: 'Super destaque', color: 'gold' },
      { level: 1, label: '   ', color: 'sky' }
    ]);
    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('tiers.1.label');
  });

  it('AC-highlight-07 — recusa rótulo de nível acima de 24 caracteres', async () => {
    const { status, body } = await saveTiers([
      { level: 2, label: 'Super destaque', color: 'gold' },
      { level: 1, label: 'a'.repeat(25), color: 'sky' }
    ]);
    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('tiers.1.label');
  });

  it('AC-highlight-11 — recusa cor fora do conjunto fechado, inclusive a do perigo', async () => {
    for (const color of ['danger', 'perigo', '#e25d5d', 'rebeccapurple', '']) {
      const { status, body } = await saveTiers([
        { level: 2, label: 'Super destaque', color: 'gold' },
        { level: 1, label: 'Destaque', color }
      ]);
      expect(status, `cor ${color}`).toBe(422);
      expect(body.fields[0].field).toBe('tiers.1.color');
    }
  });

  it('AC-highlight-11 — recusa nível de destaque que não existe', async () => {
    const { status, body } = await saveTiers([
      { level: 2, label: 'Super destaque', color: 'gold' },
      { level: 0, label: 'Normal', color: 'smoke' }
    ]);
    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('tiers.1.level');
  });
});

/**
 * Os três defeitos que o QA achou passaram verdes porque nenhum caso cobria
 * campo ausente ou nulo: a suíte só testava valores errados, nunca a ausência.
 */
describe('regressão dos achados do QA — campo ausente e escrita parcial', () => {
  it('AC-highlight-03 — nível ausente ou nulo é recusado, não vira nível 0', async () => {
    const noteon = await createNoteOn('Curso que não pode ser desmarcado por engano');
    await setHighlight(noteon.id, 2, 'Regravar aula 3');

    for (const body of [{}, { highlight: null }, { highlight: undefined }, { highlightLabel: 'x' }]) {
      const result = await patchHighlight(noteon.id, body);
      expect(result.status, JSON.stringify(body)).toBe(422);
      expect(result.body.fields[0].field).toBe('highlight');
    }

    // E nada foi gravado: o destaque e o rótulo continuam onde estavam.
    const still = (await catalog()).noteons.find((entry) => entry.id === noteon.id);
    expect(still?.highlight).toBe(2);
    expect(still?.highlightLabel).toBe('Regravar aula 3');
  });

  it('AC-highlight-03 — nível como texto numérico também é recusado', async () => {
    const noteon = await createNoteOn('Curso com nível em texto');
    const result = await patchHighlight(noteon.id, { highlight: '2' });
    expect(result.status).toBe(422);
    expect(result.body.fields[0].field).toBe('highlight');
  });

  it('AC-highlight-10 — corpo sem highlightLabel mantém o rótulo gravado', async () => {
    const noteon = await createNoteOn('Curso que muda de nível sem perder o rótulo');
    await setHighlight(noteon.id, 2, 'Lança em março');

    // Só o nível: o rótulo não veio no envio, então fica como está.
    const moved = await patchHighlight(noteon.id, { highlight: 1 });
    expect(moved.status).toBe(200);
    const after = moved.body.noteons.find((entry) => entry.id === noteon.id);
    expect(after?.highlight).toBe(1);
    expect(after?.highlightLabel).toBe('Lança em março');

    // Vazio continua sendo o jeito explícito de voltar ao padrão do nível.
    const cleared = await setHighlight(noteon.id, 1, '');
    expect(cleared.body.noteons.find((entry) => entry.id === noteon.id)?.highlightLabel).toBe('');
  });

  it('AC-highlight-14 — nível recusado não deixa o outro gravado', async () => {
    const before = (await catalog()).tiers;

    const refused = await saveTiers([
      { level: 2, label: 'Mudou', color: 'lilac' },
      { level: 1, label: '', color: 'sky' }
    ]);
    expect(refused.status).toBe(422);
    expect(refused.body.fields[0].field).toBe('tiers.1.label');

    // Nem metade: a validação roda antes de qualquer escrita.
    expect((await catalog()).tiers).toEqual(before);
  });

  it('AC-highlight-14 — a lista de níveis tem de vir inteira', async () => {
    const partial = await saveTiers([{ level: 2, label: 'Só um', color: 'gold' }]);
    expect(partial.status).toBe(422);
    expect(partial.body.fields[0].field).toBe('tiers');

    const repeated = await saveTiers([
      { level: 2, label: 'Um', color: 'gold' },
      { level: 2, label: 'Outro', color: 'sky' }
    ]);
    expect(repeated.status).toBe(422);
    expect(repeated.body.fields[0].field).toBe('tiers.1.level');
  });
});
