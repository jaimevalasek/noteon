import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startTestServer } from '../helpers/testServer';
import type { TestServer } from '../helpers/testServer';
import { openDatabase } from '../../server/src/db/database.js';
import { LATEST_VERSION, runMigrations } from '../../server/src/db/migrations.js';
import { LEVEL_NAME_MAX_LENGTH } from '../../shared/validation/levelScheme';
import type { LevelSchemeSummary, NoteOnCatalog, NoteOnSummary } from '../../shared/types';

let server: TestServer;

interface ErrorBody {
  code: string;
  message: string;
  fields: { field: string; message: string }[];
}

interface SchemeList extends ErrorBody {
  schemes: LevelSchemeSummary[];
}

interface Envelope extends ErrorBody {
  noteon: NoteOnSummary;
  schemes: LevelSchemeSummary[];
}

async function openNoteOn(id: string): Promise<Envelope> {
  const { status, body } = await server.request<Envelope>('GET', `/api/noteons/${id}`);
  expect(status).toBe(200);
  return body;
}

async function createNoteOn(title: string, workspaceId?: string): Promise<NoteOnSummary> {
  const { status, body } = await server.request<{ noteon: NoteOnSummary }>('POST', '/api/noteons', {
    title,
    ...(workspaceId ? { workspaceId } : {})
  });
  expect(status).toBe(201);
  return body.noteon;
}

async function schemes(): Promise<LevelSchemeSummary[]> {
  const noteon = await createNoteOn('Sonda de vocabulários');
  const payload = await openNoteOn(noteon.id);
  await server.request('DELETE', `/api/noteons/${noteon.id}`);
  return payload.schemes;
}

async function createScheme(names: unknown) {
  return server.request<SchemeList>('POST', '/api/level-schemes', { names });
}

async function pickScheme(noteonId: string, levelSchemeId: unknown) {
  return server.request<Envelope>('PATCH', `/api/noteons/${noteonId}/level-scheme`, {
    levelSchemeId
  });
}

beforeAll(async () => {
  server = await startTestServer();
});

afterAll(async () => {
  await server.close();
});

describe('o banco nasce com os vocabulários prontos', () => {
  it('semeia cinco vocabulários, e o primeiro é o de hoje', async () => {
    const list = await schemes();
    expect(list).toHaveLength(5);
    expect(list[0].names).toEqual(['Módulo', 'Item', 'Subitem']);
    expect(list.map((scheme) => scheme.names[0])).toEqual([
      'Módulo',
      'Capítulo',
      'Fase',
      'Tema',
      'Parte'
    ]);
  });

  it('nenhum vocabulário semeado usa termo de outro domínio', async () => {
    const list = await schemes();
    const words = list.flatMap((scheme) => scheme.names).join(' ').toLowerCase();
    for (const term of ['clave', 'pauta', 'bloco', 'ponto', 'palco', 'acervo']) {
      expect(words, term).not.toContain(term);
    }
  });

  it('o NoteOn nasce apontando para o primeiro vocabulário', async () => {
    const noteon = await createNoteOn('Curso novo');
    const list = await schemes();
    expect(noteon.levelSchemeId).toBe(list[0].id);
  });
});

describe('a estrutura chega com os vocabulários na mesma resposta', () => {
  it('GET /api/noteons/:id devolve o NoteOn, as linhas e os vocabulários', async () => {
    const noteon = await createNoteOn('Curso com vocabulários');
    const payload = await openNoteOn(noteon.id);

    expect(payload.noteon.id).toBe(noteon.id);
    expect(payload.schemes).toHaveLength(5);
    // Sem a contagem, o formulário não saberia qual dá para apagar.
    expect(payload.schemes[0].noteonCount).toBeGreaterThan(0);
  });
});

describe('o NoteOn escolhe o vocabulário dele', () => {
  it('trocar grava, devolve o envelope inteiro e sobrevive a reabrir', async () => {
    const noteon = await createNoteOn('Livro de anotações');
    const list = await schemes();
    const book = list.find((scheme) => scheme.names[0] === 'Capítulo');
    expect(book).toBeDefined();

    const { status, body } = await pickScheme(noteon.id, book!.id);
    expect(status).toBe(200);
    expect(body.noteon.levelSchemeId).toBe(book!.id);
    // O envelope traz as três coisas, para a tela repintar sem segunda ida.
    expect(body.schemes).toHaveLength(5);

    const reopened = await openNoteOn(noteon.id);
    expect(reopened.noteon.levelSchemeId).toBe(book!.id);
  });

  it('a escolha é por NoteOn: o vizinho continua no vocabulário dele', async () => {
    const list = await schemes();
    const neighbour = await createNoteOn('Curso que não muda');
    const target = await createNoteOn('Livro que muda');

    // Um vocabulário que o vizinho **não** está usando, para a troca ser
    // observável: os dois nascem iguais, porque o segundo herda do primeiro.
    const other = list.find((scheme) => scheme.id !== neighbour.levelSchemeId);
    expect(other).toBeDefined();
    await pickScheme(target.id, other!.id);

    // O vizinho continua exatamente onde estava; só o alvo mudou.
    expect((await openNoteOn(neighbour.id)).noteon.levelSchemeId).toBe(neighbour.levelSchemeId);
    expect((await openNoteOn(target.id)).noteon.levelSchemeId).toBe(other!.id);
    expect(other!.id).not.toBe(neighbour.levelSchemeId);
  });

  it('vocabulário desconhecido é 404, e corpo sem o campo é 422', async () => {
    const noteon = await createNoteOn('Curso para recusar');

    const missing = await pickScheme(noteon.id, 'nao-existe');
    expect(missing.status).toBe(404);

    const empty = await pickScheme(noteon.id, undefined);
    expect(empty.status).toBe(422);
    expect(empty.body.fields[0].field).toBe('levelSchemeId');
  });

  it('trocar o vocabulário não altera a data de atualização do NoteOn', async () => {
    const noteon = await createNoteOn('Curso que não sobe no catálogo');
    const list = await schemes();
    const other = list.find((scheme) => scheme.id !== noteon.levelSchemeId);

    await pickScheme(noteon.id, other!.id);

    const reopened = await openNoteOn(noteon.id);
    expect(reopened.noteon.updatedAt).toBe(noteon.updatedAt);
  });
});

describe('o NoteOn novo herda o vocabulário do workspace', () => {
  it('nasce com o vocabulário do último NoteOn mexido ali', async () => {
    const { body } = await server.request<NoteOnCatalog>('POST', '/api/workspaces', {
      title: 'Meus livros'
    });
    const workspaceId = body.workspaceId;

    const first = await createNoteOn('Primeiro livro', workspaceId);
    const list = await schemes();
    const chapters = list.find((scheme) => scheme.names[0] === 'Capítulo');
    await pickScheme(first.id, chapters!.id);

    // O segundo nasce depois da escolha: ele herda, em vez de voltar a Módulo.
    const second = await createNoteOn('Segundo livro', workspaceId);
    expect(second.levelSchemeId).toBe(chapters!.id);
  });
});

describe('os vocabulários se gerenciam', () => {
  it('criar acrescenta e devolve a lista inteira já recontada', async () => {
    const before = await schemes();
    const { status, body } = await createScheme(['Sprint', 'História', 'Passo']);

    expect(status).toBe(201);
    expect(body.schemes).toHaveLength(before.length + 1);
    const created = body.schemes.find((scheme) => scheme.names[0] === 'Sprint');
    expect(created?.names).toEqual(['Sprint', 'História', 'Passo']);
    expect(created?.noteonCount).toBe(0);
  });

  it('renomear alcança o NoteOn que usa o vocabulário, sem copiar o texto', async () => {
    const { body: created } = await createScheme(['Ciclo', 'Etapa', 'Passo']);
    const scheme = created.schemes.find((entry) => entry.names[0] === 'Ciclo');

    const noteon = await createNoteOn('Curso em Ciclo');
    await pickScheme(noteon.id, scheme!.id);

    const { status } = await server.request<SchemeList>(
      'PATCH',
      `/api/level-schemes/${scheme!.id}`,
      { names: ['Jornada', 'Etapa', 'Passo'] }
    );
    expect(status).toBe(200);

    // O NoteOn continua apontando para o mesmo id, e lê o nome novo por ele.
    const reopened = await openNoteOn(noteon.id);
    expect(reopened.noteon.levelSchemeId).toBe(scheme!.id);
    const active = reopened.schemes.find((entry) => entry.id === scheme!.id);
    expect(active?.names).toEqual(['Jornada', 'Etapa', 'Passo']);
  });

  it('apagar um vocabulário sem uso tira ele da lista', async () => {
    const { body: created } = await createScheme(['Bloco A', 'Trecho', 'Marca']);
    const scheme = created.schemes.find((entry) => entry.names[0] === 'Bloco A');

    const { status, body } = await server.request<SchemeList>(
      'DELETE',
      `/api/level-schemes/${scheme!.id}`
    );
    expect(status).toBe(200);
    expect(body.schemes.some((entry) => entry.id === scheme!.id)).toBe(false);
  });

  it('apagar vocabulário em uso é recusado, e nenhum NoteOn morre junto', async () => {
    const { body: created } = await createScheme(['Aula', 'Trecho', 'Nota']);
    const scheme = created.schemes.find((entry) => entry.names[0] === 'Aula');

    const noteon = await createNoteOn('Curso que usa Aula');
    await pickScheme(noteon.id, scheme!.id);

    const { status, body } = await server.request<SchemeList>(
      'DELETE',
      `/api/level-schemes/${scheme!.id}`
    );
    expect(status).toBe(409);
    expect(body.code).toBe('level_scheme_in_use');
    expect(body.message).toContain('1 NoteOn');

    // O NoteOn continua inteiro e continua apontando para o mesmo vocabulário.
    const reopened = await openNoteOn(noteon.id);
    expect(reopened.noteon.levelSchemeId).toBe(scheme!.id);
  });

  it('vocabulário inexistente é 404', async () => {
    const { status } = await server.request('DELETE', '/api/level-schemes/nao-existe');
    expect(status).toBe(404);
  });
});

describe('a validação recusa antes de escrever', () => {
  it('exige os três nomes', async () => {
    for (const names of [undefined, [], ['Só um'], ['Um', 'Dois'], ['A', 'B', 'C', 'D']]) {
      const { status, body } = await createScheme(names);
      expect(status, JSON.stringify(names)).toBe(422);
      expect(body.fields[0].field).toBe('names');
    }
  });

  it('recusa nome vazio, nomeando o nível', async () => {
    const { status, body } = await createScheme(['Parte', '   ', 'Nota']);
    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('names.1');
  });

  it('recusa nome acima do teto', async () => {
    const long = 'x'.repeat(LEVEL_NAME_MAX_LENGTH + 1);
    const { status, body } = await createScheme([long, 'Item', 'Nota']);
    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('names.0');
  });

  it('recusa os três níveis com o mesmo nome', async () => {
    const { status, body } = await createScheme(['Parte', 'parte', 'PARTE']);
    expect(status).toBe(422);
    expect(body.message).toContain('diferentes entre si');
  });

  it('apara o espaço em volta antes de gravar', async () => {
    const { body } = await createScheme(['  Faixa  ', ' Trilha ', ' Marca ']);
    const created = body.schemes.find((scheme) => scheme.names[0] === 'Faixa');
    expect(created?.names).toEqual(['Faixa', 'Trilha', 'Marca']);
  });
});

describe('a migração 6 é aditiva sobre banco que já tinha dados', () => {
  it('o NoteOn que já existia passa a apontar para o vocabulário de hoje', () => {
    const file = path.join(
      fs.mkdtempSync(path.join(os.tmpdir(), 'noteon-migracao-')),
      'noteon.db'
    );
    const db = openDatabase(file);

    // Sobe até a versão anterior à do vocabulário e grava um NoteOn ali.
    runMigrations(db, file);
    expect(db.userVersion()).toBe(LATEST_VERSION);

    db.run(
      `INSERT INTO noteons (id, title, cover_path, workspace_id, level_scheme_id, created_at, updated_at)
       VALUES ('antigo', 'Curso de antes', '', (SELECT id FROM workspaces LIMIT 1), '', ?, ?)`,
      [new Date().toISOString(), new Date().toISOString()]
    );

    // Reaplicar a cadeia é idempotente e recolhe o NoteOn órfão na versão 6.
    db.setUserVersion(5);
    runMigrations(db, file);

    const row = db.get<{ level_scheme_id: string }>(
      "SELECT level_scheme_id FROM noteons WHERE id = 'antigo'"
    );
    const first = db.get<{ id: string }>('SELECT id FROM level_schemes ORDER BY created_at, rowid');
    expect(row?.level_scheme_id).toBe(first?.id);

    // E não duplicou os semeados na segunda passada.
    const total = db.get<{ total: number }>('SELECT COUNT(*) AS total FROM level_schemes');
    expect(total?.total).toBe(5);

    db.close();
    fs.rmSync(path.dirname(file), { recursive: true, force: true });
  });
});
