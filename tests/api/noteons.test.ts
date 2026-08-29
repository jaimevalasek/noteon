import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startTestServer } from '../helpers/testServer';
import type { TestServer } from '../helpers/testServer';
import type { NoteOnSummary, OutlineNode } from '../../shared/types';

let server: TestServer;

interface CreatedBody {
  noteon: NoteOnSummary;
}
interface ListBody {
  noteons: NoteOnSummary[];
}
interface OutlineBody {
  noteon: NoteOnSummary;
  nodes: OutlineNode[];
}
interface ErrorBody {
  code: string;
  message: string;
  fields: { field: string; message: string }[];
}

async function createNoteOn(title: string, coverPath = ''): Promise<NoteOnSummary> {
  const { status, body } = await server.request<CreatedBody>('POST', '/api/noteons', {
    title,
    coverPath
  });
  expect(status).toBe(201);
  return body.noteon;
}

/** Uma linha da estrutura, no formato que a página manda. */
function line(title: string, depth = 0, extra: Partial<OutlineNode> = {}) {
  return { id: '', title, depth, style: 'text', styleLocked: false, description: '', mediaUrl: '', ...extra };
}

async function putOutline(noteonId: string, nodes: unknown[]) {
  return server.request<OutlineBody & ErrorBody>('PUT', `/api/noteons/${noteonId}/outline`, {
    nodes
  });
}

beforeAll(async () => {
  server = await startTestServer();
});

afterAll(async () => {
  await server.close();
});

describe('AC-noteon-01 — a lista traz os NoteOns do mais recente ao mais antigo', () => {
  it('começa vazia e devolve os criados na ordem de atualização', async () => {
    const empty = await server.request<ListBody>('GET', '/api/noteons');
    expect(empty.status).toBe(200);
    expect(empty.body.noteons).toEqual([]);

    const first = await createNoteOn('Curso mais antigo');
    const second = await createNoteOn('Curso mais novo');

    const { body } = await server.request<ListBody>('GET', '/api/noteons');
    const ids = body.noteons.map((noteon) => noteon.id);
    expect(ids.slice(0, 2)).toEqual([second.id, first.id]);
    expect(body.noteons[0].nodeCount).toBe(0);
  });

  it('renomear traz o NoteOn de volta ao topo da lista', async () => {
    const target = await createNoteOn('Curso que volta ao topo');
    await createNoteOn('Curso criado depois');

    await server.request('PATCH', `/api/noteons/${target.id}`, {
      title: 'Curso que voltou ao topo'
    });

    const { body } = await server.request<ListBody>('GET', '/api/noteons');
    expect(body.noteons[0].id).toBe(target.id);
    expect(body.noteons[0].title).toBe('Curso que voltou ao topo');
  });
});

describe('AC-noteon-02 — o nome do NoteOn é obrigatório e tem teto de 120', () => {
  it('recusa nome vazio antes de gravar, nomeando o campo', async () => {
    const before = await server.request<ListBody>('GET', '/api/noteons');

    const { status, body } = await server.request<ErrorBody>('POST', '/api/noteons', { title: '  ' });
    expect(status).toBe(422);
    expect(body.code).toBe('validation_failed');
    expect(body.fields[0].field).toBe('title');

    const after = await server.request<ListBody>('GET', '/api/noteons');
    expect(after.body.noteons).toHaveLength(before.body.noteons.length);
  });

  it('recusa nome acima de 120 caracteres e aceita exatamente 120', async () => {
    const tooLong = await server.request<ErrorBody>('POST', '/api/noteons', {
      title: 'a'.repeat(121)
    });
    expect(tooLong.status).toBe(422);
    expect(tooLong.body.fields[0].field).toBe('title');
    expect(tooLong.body.fields[0].message).toContain('120');

    const exact = await server.request<CreatedBody>('POST', '/api/noteons', {
      title: 'b'.repeat(120)
    });
    expect(exact.status).toBe(201);
  });

  it('renomear passa pela mesma validação', async () => {
    const noteon = await createNoteOn('Curso para renomear');
    const { status, body } = await server.request<ErrorBody>('PATCH', `/api/noteons/${noteon.id}`, {
      title: ''
    });
    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('title');
  });
});

describe('AC-noteon-03 — a capa é opcional e só aceita origem da pasta de mídia ou URL http(s)', () => {
  it('AC-noteon-03 — aceita caminho relativo da pasta de mídia e URL http(s)', async () => {
    const local = await createNoteOn('Curso com capa local', 'abc-123.png');
    expect(local.coverPath).toBe('abc-123.png');

    const web = await createNoteOn('Curso com capa na web', 'https://exemplo.test/capa.png');
    expect(web.coverPath).toBe('https://exemplo.test/capa.png');
  });

  it('AC-noteon-03 — o NoteOn sem capa grava capa vazia, não nulo', async () => {
    const noteon = await createNoteOn('Curso sem capa');
    expect(noteon.coverPath).toBe('');
  });

  it('AC-noteon-03 — recusa caminho absoluto de máquina e travessia por ..', async () => {
    for (const cover of [
      'C:\\Users\\autor\\capa.png',
      '/home/autor/capa.png',
      '\\\\servidor\\share\\capa.png',
      '../../package.json',
      'subpasta/../../fora.png',
      'file:///etc/passwd'
    ]) {
      const { status, body } = await server.request<ErrorBody>('POST', '/api/noteons', {
        title: 'Curso com capa inválida',
        coverPath: cover
      });
      expect(status, cover).toBe(422);
      expect(body.fields[0].field, cover).toBe('coverPath');
    }
  });
});

describe('AC-noteon-36 — abrir um NoteOn devolve a estrutura dele; o que não existe é nomeado', () => {
  it('GET /api/noteons/:id devolve o NoteOn com a lista de linhas', async () => {
    const noteon = await createNoteOn('Curso a abrir');
    const { status, body } = await server.request<OutlineBody>('GET', `/api/noteons/${noteon.id}`);
    expect(status).toBe(200);
    expect(body.noteon.id).toBe(noteon.id);
    expect(body.nodes).toEqual([]);
  });

  it('id inexistente devolve 404 tipado, nunca corpo vazio', async () => {
    const { status, body } = await server.request<ErrorBody>('GET', '/api/noteons/nao-existe');
    expect(status).toBe(404);
    expect(body.code).toBe('not_found');
    expect(body.message).toContain('NoteOn');
  });

  it('renomear e apagar um id inexistente também devolvem 404', async () => {
    const renamed = await server.request<ErrorBody>('PATCH', '/api/noteons/nao-existe', {
      title: 'qualquer'
    });
    expect(renamed.status).toBe(404);

    const removed = await server.request<ErrorBody>('DELETE', '/api/noteons/nao-existe');
    expect(removed.status).toBe(404);
  });
});

describe('AC-noteon-05 — apagar o NoteOn leva a estrutura junto', () => {
  it('remove o NoteOn da lista e responde 204', async () => {
    const noteon = await createNoteOn('Curso a apagar');
    const { status } = await server.request('DELETE', `/api/noteons/${noteon.id}`);
    expect(status).toBe(204);

    const { body } = await server.request<ListBody>('GET', '/api/noteons');
    expect(body.noteons.map((entry) => entry.id)).not.toContain(noteon.id);
  });

  it('as linhas do NoteOn apagado somem junto', async () => {
    const noteon = await createNoteOn('Curso com estrutura a apagar');
    await putOutline(noteon.id, [line('Módulo'), line('Aula', 1)]);

    await server.request('DELETE', `/api/noteons/${noteon.id}`);
    const { status } = await server.request<ErrorBody>('GET', `/api/noteons/${noteon.id}`);
    expect(status).toBe(404);
  });
});

describe('AC-noteon-10 — o servidor recusa estrutura inválida antes de qualquer escrita', () => {
  it('AC-noteon-10 — a primeira linha fora do nível de Módulo é recusada, nomeando a linha', async () => {
    const noteon = await createNoteOn('Curso com primeira linha errada');
    const { status, body } = await putOutline(noteon.id, [line('Subitem solto', 2)]);

    expect(status).toBe(422);
    expect(body.code).toBe('validation_failed');
    expect(body.fields[0].field).toBe('nodes.0.depth');
    expect(body.fields[0].message).toContain('primeira linha');

    // Nada foi escrito: a recusa é anterior à transação.
    const { body: after } = await server.request<OutlineBody>('GET', `/api/noteons/${noteon.id}`);
    expect(after.nodes).toEqual([]);
  });

  it('AC-noteon-10 — salto de mais de um nível é recusado, nomeando a linha', async () => {
    const noteon = await createNoteOn('Curso com salto de nível');
    const { status, body } = await putOutline(noteon.id, [line('Módulo'), line('Salto', 2)]);

    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('nodes.1.depth');
    expect(body.fields[0].message).toContain('linha 2');
  });

  it('AC-noteon-10 — nível acima do terceiro é recusado antes de tocar o banco', async () => {
    const noteon = await createNoteOn('Curso com quarto nível');
    const { status, body } = await putOutline(noteon.id, [
      line('Módulo'),
      line('Item', 1),
      line('Subitem', 2),
      line('Quarto nível', 3)
    ]);

    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('nodes.3.depth');

    const { body: after } = await server.request<OutlineBody>('GET', `/api/noteons/${noteon.id}`);
    expect(after.nodes).toEqual([]);
  });

  it('AC-noteon-10 — estrutura válida grava a árvore inteira na ordem de leitura', async () => {
    const noteon = await createNoteOn('Curso com estrutura válida');
    const { status, body } = await putOutline(noteon.id, [
      line('Fundamentos'),
      line('Aula 1', 1),
      line('Detalhe', 2),
      line('Avançado')
    ]);

    expect(status).toBe(200);
    expect(body.nodes.map((node) => [node.title, node.depth, node.position])).toEqual([
      ['Fundamentos', 0, 0],
      ['Aula 1', 1, 1],
      ['Detalhe', 2, 2],
      ['Avançado', 0, 3]
    ]);
    expect(body.noteon.nodeCount).toBe(4);
  });
});

describe('o servidor cunha todo id de linha, e o PUT é idempotente', () => {
  it('id de rascunho do cliente nunca vira chave primária', async () => {
    const noteon = await createNoteOn('Curso com rascunho');
    const { body } = await putOutline(noteon.id, [
      { ...line('Módulo'), id: 'draft-do-cliente' }
    ]);
    expect(body.nodes[0].id).not.toBe('draft-do-cliente');
    expect(body.nodes[0].id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('dois NoteOns com o mesmo id de rascunho não colidem', async () => {
    const first = await createNoteOn('Curso rascunho A');
    const second = await createNoteOn('Curso rascunho B');
    const draft = { ...line('Mesma linha'), id: 'draft-repetido' };

    const a = await putOutline(first.id, [draft]);
    const b = await putOutline(second.id, [draft]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(a.body.nodes[0].id).not.toBe(b.body.nodes[0].id);
  });

  it('mandar a mesma lista duas vezes devolve o mesmo resultado', async () => {
    const noteon = await createNoteOn('Curso idempotente');
    const first = await putOutline(noteon.id, [line('Módulo'), line('Aula', 1)]);
    const second = await putOutline(noteon.id, first.body.nodes);

    expect(second.status).toBe(200);
    expect(second.body.nodes).toEqual(first.body.nodes);
  });

  it('renomear a linha 2 muda a linha 2, e a linha 1 fica com o id dela', async () => {
    const noteon = await createNoteOn('Curso com duas linhas');
    const created = await putOutline(noteon.id, [line('Primeira'), line('Segunda')]);
    const [first, second] = created.body.nodes;

    const edited = await putOutline(noteon.id, [first, { ...second, title: 'Segunda editada' }]);
    expect(edited.body.nodes[0]).toEqual(first);
    expect(edited.body.nodes[1].id).toBe(second.id);
    expect(edited.body.nodes[1].title).toBe('Segunda editada');
  });

  it('a linha removida da lista some do banco, e as que ficaram guardam o id', async () => {
    const noteon = await createNoteOn('Curso que perde uma linha');
    const created = await putOutline(noteon.id, [line('Fica'), line('Sai'), line('Fica também')]);
    const [kept, , alsoKept] = created.body.nodes;

    const remaining = await putOutline(noteon.id, [kept, alsoKept]);
    expect(remaining.body.nodes.map((node) => node.id)).toEqual([kept.id, alsoKept.id]);
    expect(remaining.body.nodes.map((node) => node.position)).toEqual([0, 1]);
  });
});

describe('AC-noteon-14 — o NoteOn comporta até 300 linhas', () => {
  it('AC-noteon-14 — aceita exatamente 300 linhas', async () => {
    const noteon = await createNoteOn('Curso no teto');
    const nodes = Array.from({ length: 300 }, (_, index) => line(`Módulo ${index + 1}`));
    const { status, body } = await putOutline(noteon.id, nodes);
    expect(status).toBe(200);
    expect(body.nodes).toHaveLength(300);
  });

  it('AC-noteon-14 — recusa 301 linhas com mensagem nomeando o teto, sem escrever nada', async () => {
    const noteon = await createNoteOn('Curso acima do teto');
    const nodes = Array.from({ length: 301 }, (_, index) => line(`Módulo ${index + 1}`));
    const { status, body } = await putOutline(noteon.id, nodes);

    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('nodes');
    expect(body.fields[0].message).toContain('300');

    const { body: after } = await server.request<OutlineBody>('GET', `/api/noteons/${noteon.id}`);
    expect(after.nodes).toEqual([]);
  });
});

describe('AC-noteon-34 — título até 200 e descrição até 2000, nomeando a linha', () => {
  it('AC-noteon-34 — recusa título acima de 200 caracteres nomeando a linha e o limite', async () => {
    const noteon = await createNoteOn('Curso com título longo');
    const { status, body } = await putOutline(noteon.id, [
      line('Módulo'),
      line('a'.repeat(201), 1)
    ]);

    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('nodes.1.title');
    expect(body.fields[0].message).toContain('linha 2');
    expect(body.fields[0].message).toContain('200');
  });

  it('AC-noteon-34 — recusa descrição acima de 2000 caracteres nomeando a linha', async () => {
    const noteon = await createNoteOn('Curso com descrição longa');
    const { status, body } = await putOutline(noteon.id, [
      line('Módulo', 0, { description: 'a'.repeat(2001) })
    ]);

    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('nodes.0.description');
    expect(body.fields[0].message).toContain('2000');
  });

  it('AC-noteon-34 — aceita exatamente 200 no título e 2000 na descrição', async () => {
    const noteon = await createNoteOn('Curso no limite exato');
    const { status } = await putOutline(noteon.id, [
      line('b'.repeat(200), 0, { description: 'c'.repeat(2000) })
    ]);
    expect(status).toBe(200);
  });
});

describe('AC-noteon-32 — o PATCH grava o conteúdo de uma linha só', () => {
  it('grava título, descrição e link sem tocar nas outras linhas', async () => {
    const noteon = await createNoteOn('Curso com PATCH de linha');
    const created = await putOutline(noteon.id, [line('Módulo'), line('Aula', 1)]);
    const [moduleNode, lessonNode] = created.body.nodes;

    const { status, body } = await server.request<OutlineBody>(
      'PATCH',
      `/api/noteons/${noteon.id}/nodes/${lessonNode.id}`,
      { title: 'Aula renomeada', description: 'O que o aluno faz aqui' }
    );

    expect(status).toBe(200);
    expect(body.nodes[0]).toEqual(moduleNode);
    expect(body.nodes[1].title).toBe('Aula renomeada');
    expect(body.nodes[1].description).toBe('O que o aluno faz aqui');
    // Campo ausente no PATCH fica como estava.
    expect(body.nodes[1].depth).toBe(1);
    expect(body.nodes[1].mediaUrl).toBe('');
  });

  it('recusa linha que não pertence a este NoteOn', async () => {
    const owner = await createNoteOn('Curso dono da linha');
    const other = await createNoteOn('Curso vizinho');
    const created = await putOutline(owner.id, [line('Módulo')]);

    const { status, body } = await server.request<ErrorBody>(
      'PATCH',
      `/api/noteons/${other.id}/nodes/${created.body.nodes[0].id}`,
      { title: 'Invasão' }
    );
    expect(status).toBe(404);
    expect(body.code).toBe('not_found');
  });

  it('recusa estilo fora do conjunto fechado e título acima do teto', async () => {
    const noteon = await createNoteOn('Curso com PATCH inválido');
    const created = await putOutline(noteon.id, [line('Módulo')]);
    const nodeId = created.body.nodes[0].id;

    const badStyle = await server.request<ErrorBody>(
      'PATCH',
      `/api/noteons/${noteon.id}/nodes/${nodeId}`,
      { style: 'h4' }
    );
    expect(badStyle.status).toBe(422);
    expect(badStyle.body.fields[0].field).toBe('style');

    const longTitle = await server.request<ErrorBody>(
      'PATCH',
      `/api/noteons/${noteon.id}/nodes/${nodeId}`,
      { title: 'a'.repeat(201) }
    );
    expect(longTitle.status).toBe(422);
    expect(longTitle.body.fields[0].field).toBe('title');
  });
});

describe('AC-noteon-16/17 — o servidor deriva o estilo do nível na escrita estrutural', () => {
  it('a linha destravada nasce com o estilo do nível dela', async () => {
    const noteon = await createNoteOn('Curso com estilo derivado');
    const { body } = await putOutline(noteon.id, [
      line('Módulo'),
      line('Item', 1),
      line('Subitem', 2)
    ]);
    expect(body.nodes.map((node) => node.style)).toEqual(['h2', 'h3', 'text']);
    expect(body.nodes.every((node) => node.styleLocked)).toBe(false);
  });

  it('trocar o nível da linha destravada leva o estilo junto', async () => {
    const noteon = await createNoteOn('Curso que muda de nível');
    const created = await putOutline(noteon.id, [line('Módulo'), line('Vira item')]);
    const [moduleNode, second] = created.body.nodes;
    expect(second.style).toBe('h2');

    const indented = await putOutline(noteon.id, [moduleNode, { ...second, depth: 1 }]);
    expect(indented.body.nodes[1].style).toBe('h3');
  });

  it('a linha travada pelo PATCH mantém o estilo quando muda de nível', async () => {
    const noteon = await createNoteOn('Curso com estilo travado');
    const created = await putOutline(noteon.id, [line('Módulo'), line('Escolhida à mão')]);
    const [moduleNode, target] = created.body.nodes;

    const locked = await server.request<OutlineBody>(
      'PATCH',
      `/api/noteons/${noteon.id}/nodes/${target.id}`,
      { style: 'bold', styleLocked: true }
    );
    expect(locked.body.nodes[1].style).toBe('bold');

    const indented = await putOutline(noteon.id, [
      moduleNode,
      { ...locked.body.nodes[1], depth: 1 }
    ]);
    expect(indented.body.nodes[1].style).toBe('bold');
    expect(indented.body.nodes[1].depth).toBe(1);
  });

  it('nenhuma linha nasce h1, mesmo pedindo h1 sem travar', async () => {
    const noteon = await createNoteOn('Curso que pede h1 sem travar');
    const { body } = await putOutline(noteon.id, [line('Módulo', 0, { style: 'h1' })]);
    expect(body.nodes[0].style).toBe('h2');
  });

  it('h1 é aceito quando o autor escolhe à mão', async () => {
    const noteon = await createNoteOn('Curso com h1 escolhido');
    const { body } = await putOutline(noteon.id, [
      line('Módulo', 0, { style: 'h1', styleLocked: true })
    ]);
    expect(body.nodes[0].style).toBe('h1');
  });
});

describe('AC-noteon-25 — link de mídia inválido é recusado ao gravar', () => {
  it('recusa caminho absoluto e travessia no link da linha, nomeando a linha', async () => {
    const noteon = await createNoteOn('Curso com link inválido');
    for (const mediaUrl of ['C:\\Users\\autor\\aula.mp4', '../../package.json', 'file:///etc/passwd']) {
      const { status, body } = await putOutline(noteon.id, [line('Módulo', 0, { mediaUrl })]);
      expect(status, mediaUrl).toBe(422);
      expect(body.fields[0].field, mediaUrl).toBe('nodes.0.mediaUrl');
      expect(body.fields[0].message, mediaUrl).toContain('linha 1');
    }
  });

  it('aceita URL http(s) e arquivo da pasta de mídia', async () => {
    const noteon = await createNoteOn('Curso com link válido');
    const { status, body } = await putOutline(noteon.id, [
      line('Módulo', 0, { mediaUrl: 'https://youtu.be/abc123' }),
      line('Aula', 1, { mediaUrl: 'aula-01.mp4' })
    ]);
    expect(status).toBe(200);
    expect(body.nodes.map((node) => node.mediaUrl)).toEqual([
      'https://youtu.be/abc123',
      'aula-01.mp4'
    ]);
  });
});
