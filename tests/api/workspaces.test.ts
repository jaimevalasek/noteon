import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startTestServer } from '../helpers/testServer';
import type { TestServer } from '../helpers/testServer';
import { openDatabase } from '../../server/src/db/database.js';
import { LATEST_VERSION, MIGRATIONS, runMigrations } from '../../server/src/db/migrations.js';
import { listWorkspaces } from '../../server/src/repositories/workspaceRepository.js';
import { listNoteOns } from '../../server/src/repositories/noteonRepository.js';
import * as workspaceService from '../../server/src/services/workspaceService.js';
import type { NoteOnCatalog, NoteOnSummary } from '../../shared/types';

let server: TestServer;

interface ErrorBody {
  code: string;
  message: string;
  fields: { field: string; message: string }[];
}
type Body = NoteOnCatalog & ErrorBody;

async function catalog(workspaceId?: string): Promise<NoteOnCatalog> {
  const query = workspaceId ? `?workspace=${workspaceId}` : '';
  const { status, body } = await server.request<NoteOnCatalog>('GET', `/api/noteons${query}`);
  expect(status).toBe(200);
  return body;
}

async function createWorkspace(title: string, description = '') {
  return server.request<Body>('POST', '/api/workspaces', { title, description });
}

async function createNoteOn(title: string, workspaceId?: string): Promise<NoteOnSummary> {
  const { status, body } = await server.request<{ noteon: NoteOnSummary }>('POST', '/api/noteons', {
    title,
    ...(workspaceId ? { workspaceId } : {})
  });
  expect(status).toBe(201);
  return body.noteon;
}

async function moveNoteOn(id: string, workspaceId: unknown) {
  return server.request<Body>('PATCH', `/api/noteons/${id}/workspace`, { workspaceId });
}

/** Um workspace com um NoteOn dentro, para os casos que precisam dos dois. */
async function workspaceWithNoteOn(title: string) {
  const { body } = await createWorkspace(title);
  const workspace = body.workspaces.find((entry) => entry.title === title);
  expect(workspace).toBeDefined();
  const noteon = await createNoteOn(`${title} — curso`, workspace!.id);
  return { workspaceId: workspace!.id, noteon };
}

beforeAll(async () => {
  server = await startTestServer();
});

afterAll(async () => {
  await server.close();
});

describe('o catálogo abre num workspace', () => {
  it('o banco nasce com um workspace padrão, e é nele que o catálogo abre', async () => {
    const payload = await catalog();
    expect(payload.workspaces).toHaveLength(1);
    expect(payload.workspaces[0].title).toBe('Meus cursos');
    expect(payload.workspaces[0].description).not.toBe('');
    expect(payload.workspaceId).toBe(payload.workspaces[0].id);
  });

  it('workspace pedido que não existe cai no primeiro, e a resposta diz qual resolveu', async () => {
    const payload = await catalog('workspace-que-nao-existe');
    expect(payload.workspaceId).toBe(payload.workspaces[0].id);
    expect(payload.workspaceId).not.toBe('workspace-que-nao-existe');
  });

  it('a lista traz só os NoteOns do workspace pedido', async () => {
    const home = (await catalog()).workspaceId;
    const atHomeNoteOn = await createNoteOn('Curso da casa', home);

    const { body } = await createWorkspace('Clientes', 'Cursos que eu gravo para fora');
    const clients = body.workspaces.find((entry) => entry.title === 'Clientes')!;
    const atClientsNoteOn = await createNoteOn('Curso do cliente', clients.id);

    const homeCatalog = await catalog(home);
    expect(homeCatalog.noteons.map((noteon) => noteon.id)).toContain(atHomeNoteOn.id);
    expect(homeCatalog.noteons.map((noteon) => noteon.id)).not.toContain(atClientsNoteOn.id);

    const clientsCatalog = await catalog(clients.id);
    expect(clientsCatalog.noteons.map((noteon) => noteon.id)).toEqual([atClientsNoteOn.id]);
  });

  it('o catálogo continua trazendo os níveis de destaque na mesma resposta', async () => {
    const payload = await catalog();
    expect(payload.tiers.map((tier) => tier.level)).toEqual([2, 1]);
  });
});

describe('criar, editar e contar workspaces', () => {
  it('criar devolve o catálogo já aberto no workspace novo', async () => {
    const { status, body } = await createWorkspace('Rascunhos', 'O que ainda não tem forma');
    expect(status).toBe(201);
    const created = body.workspaces.find((entry) => entry.title === 'Rascunhos')!;
    expect(created.description).toBe('O que ainda não tem forma');
    expect(body.workspaceId).toBe(created.id);
    expect(body.noteons).toEqual([]);
  });

  it('a barra sabe quantos NoteOns cada workspace guarda', async () => {
    const { workspaceId } = await workspaceWithNoteOn('Contagem');
    const payload = await catalog();
    const target = payload.workspaces.find((entry) => entry.id === workspaceId)!;
    expect(target.noteonCount).toBe(1);
  });

  it('nome vazio é recusado antes de gravar', async () => {
    const { status, body } = await createWorkspace('   ');
    expect(status).toBe(422);
    expect(body.code).toBe('validation_failed');
    expect(body.fields[0].field).toBe('title');
  });

  it('nome acima de 60 caracteres é recusado', async () => {
    const { status, body } = await createWorkspace('n'.repeat(61));
    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('title');
  });

  it('descrição acima de 280 caracteres é recusada', async () => {
    const { status, body } = await createWorkspace('Descrição longa', 'd'.repeat(281));
    expect(status).toBe(422);
    expect(body.fields[0].field).toBe('description');
  });

  it('editar troca nome e descrição juntos, e devolve o catálogo repintado', async () => {
    const { body } = await createWorkspace('Nome velho', 'Descrição velha');
    const target = body.workspaces.find((entry) => entry.title === 'Nome velho')!;

    const { status, body: after } = await server.request<Body>(
      'PATCH',
      `/api/workspaces/${target.id}`,
      { title: 'Nome novo', description: 'Descrição nova' }
    );
    expect(status).toBe(200);
    const edited = after.workspaces.find((entry) => entry.id === target.id)!;
    expect(edited.title).toBe('Nome novo');
    expect(edited.description).toBe('Descrição nova');
    expect(after.workspaceId).toBe(target.id);
  });

  it('editar workspace que não existe devolve not_found', async () => {
    const { status, body } = await server.request<Body>('PATCH', '/api/workspaces/nao-existe', {
      title: 'Qualquer'
    });
    expect(status).toBe(404);
    expect(body.code).toBe('not_found');
  });
});

describe('mover um NoteOn entre workspaces', () => {
  it('mover tira o NoteOn de um workspace e o entrega ao outro', async () => {
    const home = (await catalog()).workspaceId;
    const noteon = await createNoteOn('Curso que muda de casa', home);

    const { body } = await createWorkspace('Destino');
    const target = body.workspaces.find((entry) => entry.title === 'Destino')!;

    const { status, body: after } = await moveNoteOn(noteon.id, target.id);
    expect(status).toBe(200);
    // A resposta é o catálogo da origem: é ela que o autor está olhando.
    expect(after.workspaceId).toBe(home);
    expect(after.noteons.map((entry) => entry.id)).not.toContain(noteon.id);

    const targetCatalog = await catalog(target.id);
    expect(targetCatalog.noteons.map((entry) => entry.id)).toContain(noteon.id);
  });

  it('mover não altera a data de atualização do NoteOn', async () => {
    const { workspaceId, noteon } = await workspaceWithNoteOn('Origem sem toque');
    const { body } = await createWorkspace('Chegada sem toque');
    const target = body.workspaces.find((entry) => entry.title === 'Chegada sem toque')!;

    await moveNoteOn(noteon.id, target.id);
    const after = (await catalog(target.id)).noteons.find((entry) => entry.id === noteon.id)!;
    expect(after.updatedAt).toBe(noteon.updatedAt);
    expect(after.workspaceId).toBe(target.id);
    expect(workspaceId).not.toBe(target.id);
  });

  it('destino ausente é recusado, e destino inexistente devolve not_found', async () => {
    const noteon = await createNoteOn('Curso parado');

    const withoutTarget = await server.request<Body>(
      'PATCH',
      `/api/noteons/${noteon.id}/workspace`,
      {}
    );
    expect(withoutTarget.status).toBe(422);
    expect(withoutTarget.body.fields[0].field).toBe('workspaceId');

    const unknownTarget = await moveNoteOn(noteon.id, 'workspace-que-nao-existe');
    expect(unknownTarget.status).toBe(404);
  });

  it('NoteOn criado sem workspace nasce no primeiro, nunca órfão', async () => {
    const noteon = await createNoteOn('Curso sem endereço');
    const home = (await catalog()).workspaces[0].id;
    expect(noteon.workspaceId).toBe(home);
  });
});

describe('apagar workspace só quando ele está vazio', () => {
  it('recusa com 409 enquanto houver NoteOn dentro, e nada é apagado', async () => {
    const { workspaceId, noteon } = await workspaceWithNoteOn('Cheio');

    const { status, body } = await server.request<Body>(
      'DELETE',
      `/api/workspaces/${workspaceId}`
    );
    expect(status).toBe(409);
    expect(body.code).toBe('workspace_not_empty');
    expect(body.message).toContain('1 NoteOn');

    // O workspace e o NoteOn continuam lá.
    const after = await catalog(workspaceId);
    expect(after.workspaceId).toBe(workspaceId);
    expect(after.noteons.map((entry) => entry.id)).toContain(noteon.id);
  });

  it('esvaziar o workspace libera apagá-lo', async () => {
    const { workspaceId, noteon } = await workspaceWithNoteOn('Esvaziado');
    const home = (await catalog()).workspaces[0].id;

    await moveNoteOn(noteon.id, home);
    const { status, body } = await server.request<Body>(
      'DELETE',
      `/api/workspaces/${workspaceId}`
    );
    expect(status).toBe(200);
    expect(body.workspaces.map((entry) => entry.id)).not.toContain(workspaceId);
  });

  it('apagar workspace que não existe devolve not_found', async () => {
    const { status, body } = await server.request<Body>('DELETE', '/api/workspaces/nao-existe');
    expect(status).toBe(404);
    expect(body.code).toBe('not_found');
  });
});

describe('a migração dos workspaces é aditiva sobre banco com dados', () => {
  const temporaryDirs: string[] = [];

  function temporaryDatabaseFile(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'noteon-workspaces-'));
    temporaryDirs.push(dir);
    return path.join(dir, 'noteon.db');
  }

  /** Deixa o arquivo na versão 4, como estava antes dos workspaces. */
  function openAtVersionFour(file: string) {
    const db = openDatabase(file);
    for (const migration of MIGRATIONS.filter((entry) => entry.version <= 4)) migration.apply(db);
    db.setUserVersion(4);
    return db;
  }

  afterAll(() => {
    while (temporaryDirs.length) {
      fs.rmSync(temporaryDirs.pop() as string, { recursive: true, force: true });
    }
  });

  it('nenhum NoteOn se perde, e todos são recolhidos para o workspace padrão', () => {
    const file = temporaryDatabaseFile();
    const before = openAtVersionFour(file);
    // SQL cru: a coluna `workspace_id` ainda não existe neste schema.
    before.run(
      `INSERT INTO noteons (id, title, cover_path, created_at, updated_at)
       VALUES ('antigo-1', 'Curso anterior aos workspaces', 'capa.png', ?, ?)`,
      ['2026-08-25T10:00:00.000Z', '2026-08-25T10:00:00.000Z']
    );
    before.run(
      `INSERT INTO noteons (id, title, cover_path, created_at, updated_at)
       VALUES ('antigo-2', 'Outro curso anterior', '', ?, ?)`,
      ['2026-08-26T10:00:00.000Z', '2026-08-26T10:00:00.000Z']
    );
    before.close();

    const after = openDatabase(file);
    expect(runMigrations(after, file)).toBe(LATEST_VERSION);

    const workspaces = listWorkspaces(after);
    expect(workspaces).toHaveLength(1);
    expect(workspaces[0].noteonCount).toBe(2);

    const noteons = listNoteOns(after, workspaces[0].id);
    expect(noteons).toHaveLength(2);
    expect(noteons.every((noteon) => noteon.workspaceId === workspaces[0].id)).toBe(true);
    // A capa e a data que já existiam continuam lá: a migração não reescreve nada.
    const antigo = noteons.find((noteon) => noteon.id === 'antigo-1')!;
    expect(antigo.coverPath).toBe('capa.png');
    expect(antigo.updatedAt).toBe('2026-08-25T10:00:00.000Z');
    after.close();
  });

  it('reaplicar a cadeia não cria um segundo workspace padrão', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    expect(listWorkspaces(db)).toHaveLength(1);

    db.setUserVersion(0);
    expect(() => runMigrations(db, file)).not.toThrow();
    expect(listWorkspaces(db)).toHaveLength(1);
    db.close();
  });

  it('o banco do produto tem a tabela dos workspaces entre as esperadas', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    const tables = db
      .all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .map((row) => row.name);
    expect(tables).toContain('workspaces');
    db.close();
  });

  /**
   * O último workspace é conferido aqui, contra um banco recém-migrado, e não
   * pela API: o processo de teste guarda uma conexão só, então um segundo
   * servidor herdaria o banco já povoado por esta suíte e nunca teria um
   * workspace sozinho.
   */
  it('o último workspace nunca é apagado: o catálogo precisa de uma casa', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);

    const [only] = listWorkspaces(db);
    expect(listWorkspaces(db)).toHaveLength(1);

    let refusal: unknown = null;
    try {
      workspaceService.remove(db, only.id);
    } catch (error) {
      refusal = error;
    }
    expect((refusal as { code?: string })?.code).toBe('workspace_last_one');
    expect((refusal as { status?: number })?.status).toBe(409);
    expect(listWorkspaces(db)).toHaveLength(1);
    db.close();
  });
});
