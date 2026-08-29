import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestServer } from '../helpers/testServer';
import type { TestServer } from '../helpers/testServer';
import type { HighlightTier, NoteOn, NoteOnSummary, OutlineNode } from '../../shared/types';

/**
 * O modo Check pelo caminho de escrita de produção: o `PATCH` de linha que já
 * existe passa a aceitar a marcação, e o modo tem rota própria.
 */

let server: TestServer;

interface OutlineBody {
  noteon: NoteOnSummary;
  nodes: OutlineNode[];
}
interface CatalogBody {
  noteons: NoteOnSummary[];
  tiers: HighlightTier[];
}
interface ErrorBody {
  code: string;
  message: string;
  fields: { field: string; message: string }[];
}

interface SeedLine {
  title: string;
  depth?: number;
  description?: string;
  mediaUrl?: string;
}

/** `POST` devolve o NoteOn recém-criado; o resumo com progresso vem na leitura. */
async function createNoteOn(title: string): Promise<NoteOn> {
  const { status, body } = await server.request<{ noteon: NoteOn }>(
    'POST',
    '/api/noteons',
    { title }
  );
  expect(status).toBe(201);
  return body.noteon;
}

/** Escreve a estrutura pelo mesmo `PUT` que a tela usa. */
async function putOutline(noteonId: string, lines: (SeedLine | OutlineNode)[]) {
  const nodes = lines.map((line) => ({
    id: 'id' in line ? line.id : '',
    title: line.title,
    depth: line.depth ?? 0,
    style: 'style' in line ? line.style : 'text',
    styleLocked: 'styleLocked' in line ? line.styleLocked : false,
    description: line.description ?? '',
    mediaUrl: line.mediaUrl ?? ''
  }));
  return server.request<OutlineBody & ErrorBody>('PUT', `/api/noteons/${noteonId}/outline`, {
    nodes
  });
}

/** Monta um NoteOn com estrutura e devolve o NoteOn e as linhas persistidas. */
async function seed(title: string, lines: SeedLine[]): Promise<OutlineBody> {
  const noteon = await createNoteOn(title);
  const { status, body } = await putOutline(noteon.id, lines);
  expect(status, JSON.stringify(body)).toBe(200);
  return body;
}

async function patchNode(noteonId: string, nodeId: string, payload: unknown) {
  return server.request<OutlineBody & ErrorBody>(
    'PATCH',
    `/api/noteons/${noteonId}/nodes/${nodeId}`,
    payload
  );
}

async function patchViewMode(noteonId: string, payload: unknown) {
  return server.request<OutlineBody & ErrorBody>(
    'PATCH',
    `/api/noteons/${noteonId}/view-mode`,
    payload
  );
}

async function readNoteOn(noteonId: string): Promise<OutlineBody> {
  const { status, body } = await server.request<OutlineBody>('GET', `/api/noteons/${noteonId}`);
  expect(status).toBe(200);
  return body;
}

async function catalog(): Promise<CatalogBody> {
  const { status, body } = await server.request<CatalogBody>('GET', '/api/noteons');
  expect(status).toBe(200);
  return body;
}

/** `nível:título` de cada linha, com `*` na que está marcada. */
const shape = (nodes: OutlineNode[]) =>
  nodes.map((node) => `${node.depth}:${node.title}${node.checked ? '*' : ''}`);

/** Um Módulo, dois Itens e dois Subitens no primeiro Item. */
const COURSE: SeedLine[] = [
  { title: 'Fundamentos', depth: 0 },
  { title: 'O que é', depth: 1 },
  { title: 'Definição', depth: 2 },
  { title: 'Exemplo', depth: 2 },
  { title: 'Instalação', depth: 1 }
];

beforeAll(async () => {
  server = await startTestServer();
});

afterAll(async () => {
  await server.close();
});

describe('AC-check-01/03 — o modo é propriedade do NoteOn', () => {
  it('AC-check-01 — o NoteOn nasce no modo Estrutura', async () => {
    const noteon = await createNoteOn('Check: NoteOn recém-criado');
    expect(noteon.viewMode).toBe('outline');
  });

  it('AC-check-03 — o modo gravado é o que a leitura seguinte encontra', async () => {
    const noteon = await createNoteOn('Check: modo persistido');
    const { status, body } = await patchViewMode(noteon.id, { viewMode: 'check' });
    expect(status).toBe(200);
    expect(body.noteon.viewMode).toBe('check');

    expect((await readNoteOn(noteon.id)).noteon.viewMode).toBe('check');
  });

  it('AC-check-03 — trocar o modo de um NoteOn não mexe no modo dos outros', async () => {
    const first = await createNoteOn('Check: este vai para Check');
    const second = await createNoteOn('Check: este fica em Estrutura');

    await patchViewMode(first.id, { viewMode: 'check' });

    expect((await readNoteOn(first.id)).noteon.viewMode).toBe('check');
    expect((await readNoteOn(second.id)).noteon.viewMode).toBe('outline');
  });

  it('AC-check-03 — a rota devolve NoteOn e linhas, para a tela não recarregar', async () => {
    const seeded = await seed('Check: envelope do modo', COURSE);
    const { body } = await patchViewMode(seeded.noteon.id, { viewMode: 'check' });
    expect(shape(body.nodes)).toEqual(shape(seeded.nodes));
  });

  it('recusa modo fora do conjunto fechado, nomeando o campo', async () => {
    const noteon = await createNoteOn('Check: modo inventado');
    for (const viewMode of ['lista', '', 'CHECK', 1, null]) {
      const { status, body } = await patchViewMode(noteon.id, { viewMode });
      expect(status, `modo ${JSON.stringify(viewMode)}`).toBe(422);
      expect(body.code).toBe('validation_failed');
      expect(body.fields[0].field).toBe('viewMode');
    }
  });

  it('recusa corpo sem o campo em vez de escolher um modo por conta própria', async () => {
    const noteon = await createNoteOn('Check: corpo sem modo');
    const { status, body } = await patchViewMode(noteon.id, {});
    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('viewMode');
    expect((await readNoteOn(noteon.id)).noteon.viewMode).toBe('outline');
  });

  it('recusa a troca de modo de um NoteOn que não existe', async () => {
    const { status, body } = await patchViewMode('nao-existe', { viewMode: 'check' });
    expect(status).toBe(404);
    expect(body.code).toBe('not_found');
  });
});

describe('AC-check-07 — a marcação da linha grava e sobrevive', () => {
  it('AC-check-07 — marcar e desmarcar uma folha, pelo PATCH de linha', async () => {
    const seeded = await seed('Check: marca uma folha', COURSE);
    const leaf = seeded.nodes[2];

    const marked = await patchNode(seeded.noteon.id, leaf.id, { checked: true });
    expect(marked.status).toBe(200);
    expect(marked.body.nodes[2].checked).toBe(true);
    expect((await readNoteOn(seeded.noteon.id)).nodes[2].checked).toBe(true);

    const cleared = await patchNode(seeded.noteon.id, leaf.id, { checked: false });
    expect(cleared.body.nodes[2].checked).toBe(false);
    expect((await readNoteOn(seeded.noteon.id)).nodes[2].checked).toBe(false);
  });

  it('AC-check-25 — toda linha nasce sem marcação', async () => {
    const seeded = await seed('Check: linhas recém-escritas', COURSE);
    expect(seeded.nodes.every((node) => node.checked === false)).toBe(true);
  });

  it('marcar não toca no conteúdo da linha nem no das vizinhas', async () => {
    const seeded = await seed('Check: marcar não edita', [
      { title: 'Fundamentos', depth: 0 },
      { title: 'O que é', depth: 1, description: 'O que o aluno já precisa saber' }
    ]);
    const [moduleNode, lesson] = seeded.nodes;

    const { body } = await patchNode(seeded.noteon.id, lesson.id, { checked: true });
    expect(body.nodes[0]).toEqual(moduleNode);
    expect(body.nodes[1]).toEqual({ ...lesson, checked: true });
  });

  it('recusa a marcação de linha que não pertence a este NoteOn', async () => {
    const owner = await seed('Check: dono da linha', [{ title: 'Fundamentos' }]);
    const other = await createNoteOn('Check: NoteOn vizinho');

    const { status, body } = await patchNode(other.id, owner.nodes[0].id, { checked: true });
    expect(status).toBe(404);
    expect(body.code).toBe('not_found');
    // Nada foi escrito no NoteOn dono.
    expect((await readNoteOn(owner.noteon.id)).nodes[0].checked).toBe(false);
  });

  it('corpo inválido é recusado antes de qualquer escrita, mesmo com marcação junto', async () => {
    const seeded = await seed('Check: corpo inválido', [{ title: 'Fundamentos' }]);
    const { status, body } = await patchNode(seeded.noteon.id, seeded.nodes[0].id, {
      checked: true,
      style: 'h4'
    });
    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('style');
    expect((await readNoteOn(seeded.noteon.id)).nodes[0].checked).toBe(false);
  });
});

describe('AC-check-10/11 — a cascata escreve a subárvore numa gravação só', () => {
  it('AC-check-10 — marcar o Módulo marca os dois níveis abaixo dele, numa requisição', async () => {
    const seeded = await seed('Check: cascata para baixo', [
      ...COURSE,
      { title: 'Avançado', depth: 0 }
    ]);

    const { status, body } = await patchNode(seeded.noteon.id, seeded.nodes[0].id, {
      checked: true
    });
    expect(status).toBe(200);
    expect(shape(body.nodes)).toEqual([
      '0:Fundamentos*',
      '1:O que é*',
      '2:Definição*',
      '2:Exemplo*',
      '1:Instalação*',
      // O Módulo seguinte não é da subárvore e fica exatamente como estava.
      '0:Avançado'
    ]);
  });

  it('AC-check-10 — marcar o Item alcança só os Subitens dele', async () => {
    const seeded = await seed('Check: cascata do Item', COURSE);
    const { body } = await patchNode(seeded.noteon.id, seeded.nodes[1].id, { checked: true });
    expect(shape(body.nodes)).toEqual([
      '0:Fundamentos',
      '1:O que é*',
      '2:Definição*',
      '2:Exemplo*',
      '1:Instalação'
    ]);
  });

  it('AC-check-11 — desmarcar o Módulo limpa a subárvore inteira, numa requisição', async () => {
    const seeded = await seed('Check: cascata de limpeza', COURSE);
    await patchNode(seeded.noteon.id, seeded.nodes[0].id, { checked: true });

    const { body } = await patchNode(seeded.noteon.id, seeded.nodes[0].id, { checked: false });
    expect(body.nodes.every((node) => node.checked === false)).toBe(true);
  });

  it('reenviar a mesma marcação dá o mesmo resultado', async () => {
    const seeded = await seed('Check: gravação idempotente', COURSE);
    await patchNode(seeded.noteon.id, seeded.nodes[1].id, { checked: true });
    const second = await patchNode(seeded.noteon.id, seeded.nodes[1].id, { checked: true });
    expect(shape(second.body.nodes)).toEqual([
      '0:Fundamentos',
      '1:O que é*',
      '2:Definição*',
      '2:Exemplo*',
      '1:Instalação'
    ]);
  });
});

describe('AC-check-09 — marcar não é edição do NoteOn', () => {
  it('AC-check-09 — a marcação não altera a data de atualização', async () => {
    const seeded = await seed('Check: data intocada', COURSE);
    const before = (await readNoteOn(seeded.noteon.id)).noteon.updatedAt;

    const { body } = await patchNode(seeded.noteon.id, seeded.nodes[0].id, { checked: true });
    expect(body.noteon.updatedAt).toBe(before);
  });

  it('AC-check-09 — trocar o modo também não altera a data de atualização', async () => {
    const noteon = await createNoteOn('Check: modo não edita');
    const before = (await readNoteOn(noteon.id)).noteon.updatedAt;

    const { body } = await patchViewMode(noteon.id, { viewMode: 'check' });
    expect(body.noteon.updatedAt).toBe(before);
  });

  it('AC-check-09 — acompanhar um curso não reordena o catálogo', async () => {
    const older = await seed('Check: ordem — curso antigo', [{ title: 'Fundamentos' }]);
    // O segundo NoteOn nasce depois e por isso abre o catálogo.
    await createNoteOn('Check: ordem — curso recente');

    const names = (list: CatalogBody) => list.noteons.map((noteon) => noteon.title);
    const before = names(await catalog());

    await patchViewMode(older.noteon.id, { viewMode: 'check' });
    await patchNode(older.noteon.id, older.nodes[0].id, { checked: true });

    expect(names(await catalog())).toEqual(before);
  });

  it('gravar conteúdo continua trazendo o NoteOn ao topo', async () => {
    const seeded = await seed('Check: conteúdo ainda edita', [{ title: 'Fundamentos' }]);
    const before = (await readNoteOn(seeded.noteon.id)).noteon.updatedAt;

    const { body } = await patchNode(seeded.noteon.id, seeded.nodes[0].id, {
      title: 'Fundamentos revisados'
    });
    expect(body.noteon.updatedAt > before).toBe(true);
  });

  it('conteúdo e marcação no mesmo envio: o conteúdo grava e a data anda', async () => {
    const seeded = await seed('Check: envio misto', [{ title: 'Fundamentos' }]);
    const before = (await readNoteOn(seeded.noteon.id)).noteon.updatedAt;

    const { body } = await patchNode(seeded.noteon.id, seeded.nodes[0].id, {
      title: 'Fundamentos com marca',
      checked: true
    });
    expect(body.nodes[0].title).toBe('Fundamentos com marca');
    expect(body.nodes[0].checked).toBe(true);
    expect(body.noteon.updatedAt > before).toBe(true);
  });
});

describe('AC-check-14/15 — a ação estrutural nunca apaga marcação', () => {
  it('AC-check-15 — criar uma linha preserva a marcação de quem continuou existindo', async () => {
    const seeded = await seed('Check: linha nova não apaga', COURSE);
    await patchNode(seeded.noteon.id, seeded.nodes[2].id, { checked: true });

    const current = await readNoteOn(seeded.noteon.id);
    const { status, body } = await putOutline(seeded.noteon.id, [
      ...current.nodes,
      { id: '', title: 'Aula nova', depth: 1 } as unknown as OutlineNode
    ]);

    expect(status).toBe(200);
    expect(shape(body.nodes)).toEqual([
      '0:Fundamentos',
      '1:O que é',
      '2:Definição*',
      '2:Exemplo',
      '1:Instalação',
      // A linha nova nasce sem marcação, pelo `DEFAULT` da coluna.
      '1:Aula nova'
    ]);
  });

  it('AC-check-14 — a folha marcada que vira mãe guarda a marcação, e a recupera ao voltar a ser folha', async () => {
    const seeded = await seed('Check: ida e volta de nível', [
      { title: 'Fundamentos', depth: 0 },
      { title: 'O que é', depth: 1 }
    ]);
    await patchNode(seeded.noteon.id, seeded.nodes[1].id, { checked: true });

    // Nasce uma linha abaixo dela: "O que é" deixa de ser folha (BR-check-16).
    const marked = await readNoteOn(seeded.noteon.id);
    const grown = await putOutline(seeded.noteon.id, [
      marked.nodes[0],
      marked.nodes[1],
      { id: '', title: 'Detalhe', depth: 2 } as unknown as OutlineNode
    ]);
    expect(grown.status).toBe(200);
    // O valor guardado dela continua intocado: a derivação nunca o reescreve
    // (RULE-check-01). Quem passa a mostrar parcial é a exibição, não o disco.
    expect(shape(grown.body.nodes)).toEqual(['0:Fundamentos', '1:O que é*', '2:Detalhe']);

    // Some a última linha abaixo dela: volta a ser folha (BR-check-17).
    const back = await putOutline(seeded.noteon.id, [
      grown.body.nodes[0],
      grown.body.nodes[1]
    ]);
    expect(shape(back.body.nodes)).toEqual(['0:Fundamentos', '1:O que é*']);
  });

  it('AC-check-14 — mover a linha leva a marcação dela junto', async () => {
    const seeded = await seed('Check: mover preserva', [
      { title: 'Primeira', depth: 0 },
      { title: 'Segunda', depth: 0 }
    ]);
    await patchNode(seeded.noteon.id, seeded.nodes[1].id, { checked: true });

    const marked = await readNoteOn(seeded.noteon.id);
    const { body } = await putOutline(seeded.noteon.id, [marked.nodes[1], marked.nodes[0]]);
    expect(shape(body.nodes)).toEqual(['0:Segunda*', '0:Primeira']);
  });

  it('AC-check-15 — remover a subárvore leva as marcações dela junto', async () => {
    const seeded = await seed('Check: remover leva a marca', COURSE);
    await patchNode(seeded.noteon.id, seeded.nodes[1].id, { checked: true });

    const marked = await readNoteOn(seeded.noteon.id);
    // Sai o Item "O que é" com os dois Subitens dele.
    const { body } = await putOutline(seeded.noteon.id, [marked.nodes[0], marked.nodes[4]]);
    expect(shape(body.nodes)).toEqual(['0:Fundamentos', '1:Instalação']);
  });

  it('a reescrita estrutural não consegue carregar marcação inventada pelo cliente', async () => {
    const seeded = await seed('Check: cliente não escreve marcação', [{ title: 'Fundamentos' }]);
    const { body } = await putOutline(seeded.noteon.id, [
      { ...seeded.nodes[0], checked: true } as OutlineNode
    ]);
    expect(body.nodes[0].checked).toBe(false);
  });
});

describe('AC-check-16/17/18 — o progresso chega na mesma resposta do catálogo', () => {
  it('AC-check-16 — o resumo conta folha de trabalho, sem a linha-mãe', async () => {
    const seeded = await seed('Check: progresso do resumo', COURSE);
    // Cinco linhas ao todo; três delas são folha de trabalho.
    expect(seeded.noteon.nodeCount).toBe(5);
    expect(seeded.noteon.checkableCount).toBe(3);
    expect(seeded.noteon.checkedCount).toBe(0);

    const marked = await patchNode(seeded.noteon.id, seeded.nodes[1].id, { checked: true });
    // O Item e os dois Subitens vão marcados; só os Subitens contam.
    expect(marked.body.noteon.checkedCount).toBe(2);
    expect(marked.body.noteon.checkableCount).toBe(3);
  });

  it('AC-check-28 — a linha em branco não entra no total; escrever o título a traz', async () => {
    const seeded = await seed('Check: linha em branco no total', [
      { title: 'Fundamentos', depth: 0 },
      { title: 'O que é', depth: 1 },
      { title: '', depth: 1 }
    ]);
    expect(seeded.noteon.checkableCount).toBe(1);

    const named = await patchNode(seeded.noteon.id, seeded.nodes[2].id, {
      title: 'Aula que faltava'
    });
    expect(named.body.noteon.checkableCount).toBe(2);

    // E apagar a linha faz o total descer de novo.
    const shorter = await putOutline(seeded.noteon.id, [
      named.body.nodes[0],
      named.body.nodes[1]
    ]);
    expect(shorter.body.noteon.checkableCount).toBe(1);
  });

  it('AC-check-18 — o catálogo traz o progresso de cada NoteOn na resposta única', async () => {
    const seeded = await seed('Check: progresso no catálogo', COURSE);
    const untouched = await seed('Check: catálogo sem marcação', [{ title: 'Fundamentos' }]);
    await patchNode(seeded.noteon.id, seeded.nodes[2].id, { checked: true });

    const list = await catalog();
    const marked = list.noteons.find((noteon) => noteon.id === seeded.noteon.id);
    expect(marked?.checkedCount).toBe(1);
    expect(marked?.checkableCount).toBe(3);

    // AC-check-17: quem nunca marcou nada continua com o card de hoje.
    const plain = list.noteons.find((noteon) => noteon.id === untouched.noteon.id);
    expect(plain?.checkedCount).toBe(0);
  });

  it('AC-check-15 — remover a subárvore faz o progresso refletir só o que restou', async () => {
    const seeded = await seed('Check: progresso depois de remover', COURSE);
    await patchNode(seeded.noteon.id, seeded.nodes[0].id, { checked: true });
    expect((await readNoteOn(seeded.noteon.id)).noteon.checkedCount).toBe(3);

    const marked = await readNoteOn(seeded.noteon.id);
    const { body } = await putOutline(seeded.noteon.id, [marked.nodes[0], marked.nodes[4]]);
    expect(body.noteon.checkedCount).toBe(1);
    expect(body.noteon.checkableCount).toBe(1);
  });

  it('o NoteOn sem nenhuma linha não tem o que contar', async () => {
    const created = await createNoteOn('Check: sem linha nenhuma');
    const { noteon } = await readNoteOn(created.id);
    expect(noteon.checkedCount).toBe(0);
    expect(noteon.checkableCount).toBe(0);
  });
});
