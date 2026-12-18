import { afterEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDatabase } from '../../server/src/db/database.js';
import {
  EXPECTED_TABLES,
  LATEST_VERSION,
  MIGRATIONS,
  runMigrations
} from '../../server/src/db/migrations.js';
import { insertNoteOn, listNoteOns } from '../../server/src/repositories/noteonRepository.js';
import { firstWorkspaceId } from '../../server/src/repositories/workspaceRepository.js';
import { firstSchemeId } from '../../server/src/repositories/levelSchemeRepository.js';
import { listOutline } from '../../server/src/repositories/outlineRepository.js';
import { listTiers } from '../../server/src/repositories/highlightRepository.js';

const temporaryDirs: string[] = [];

function temporaryDatabaseFile(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'noteon-persist-'));
  temporaryDirs.push(dir);
  return path.join(dir, 'noteon.db');
}

afterEach(() => {
  while (temporaryDirs.length) {
    fs.rmSync(temporaryDirs.pop() as string, { recursive: true, force: true });
  }
});

describe('AC-noteon-30 — o NoteOn sobe com banco próprio e vazio', () => {
  it('cria só as tabelas do produto e marca a versão do schema', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    const version = runMigrations(db, file);

    expect(version).toBe(LATEST_VERSION);
    const tables = db
      .all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .map((row) => row.name)
      .filter((name) => !name.startsWith('sqlite_'));

    for (const table of EXPECTED_TABLES) {
      expect(tables, `tabela ${table}`).toContain(table);
    }
    // Nenhuma tabela de outro domínio chega a existir neste banco.
    expect(tables.sort()).toEqual([...EXPECTED_TABLES].sort());
    db.close();
  });

  it('o banco nasce sem nenhum NoteOn: nada é migrado de outro arquivo', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    expect(listNoteOns(db, home(db))).toEqual([]);
    db.close();
  });
});

/**
 * O workspace padrão que a migração 5 cria. Todo NoteOn mora em um, então o
 * teste que escreve pelo repositório de hoje precisa dizer em qual.
 */
function home(db: ReturnType<typeof openDatabase>): string {
  return firstWorkspaceId(db) ?? '';
}

/**
 * O vocabulário padrão que a migração 6 semeia. Todo NoteOn aponta para um,
 * pelo mesmo motivo do workspace acima.
 */
function defaultLevelSchemeId(db: ReturnType<typeof openDatabase>): string {
  return firstSchemeId(db) ?? '';
}

/**
 * Grava um NoteOn como a versão histórica do schema o gravava — sem as colunas
 * que as migrações seguintes acrescentam. Usar o repositório de hoje para semear
 * um banco antigo escreveria `workspace_id` numa tabela que ainda não o tem.
 * Mesmo motivo do `insertLine` mais abaixo.
 */
function insertLegacyNoteOn(
  db: ReturnType<typeof openDatabase>,
  values: { id: string; title: string; coverPath: string },
  now: string
): string {
  db.run(
    `INSERT INTO noteons (id, title, cover_path, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    [values.id, values.title, values.coverPath, now, now]
  );
  return values.id;
}

describe('AC-noteon-06 — os dados vivem em disco', () => {
  it('o NoteOn gravado continua lá depois de fechar e reabrir o banco', () => {
    const file = temporaryDatabaseFile();
    const first = openDatabase(file);
    runMigrations(first, file);
    const created = insertNoteOn(
      first,
      { title: 'Curso de React', coverPath: 'capa.png', workspaceId: home(first), levelSchemeId: defaultLevelSchemeId(first) },
      new Date().toISOString()
    );
    first.close();

    const second = openDatabase(file);
    const noteons = listNoteOns(second, home(second));
    expect(noteons.map((noteon) => noteon.id)).toContain(created.id);
    expect(noteons[0].title).toBe('Curso de React');
    expect(noteons[0].coverPath).toBe('capa.png');
    second.close();
  });

  it('as linhas com estilo, descrição e mídia sobrevivem a reabrir o banco', () => {
    const file = temporaryDatabaseFile();
    const first = openDatabase(file);
    runMigrations(first, file);
    const noteon = insertNoteOn(
      first,
      { title: 'Curso completo', coverPath: '', workspaceId: home(first), levelSchemeId: defaultLevelSchemeId(first) },
      new Date().toISOString()
    );
    first.run(
      `INSERT INTO outline_nodes
         (id, noteon_id, title, depth, style, style_locked, description, media_url, position)
       VALUES ('linha-1', ?, 'Fundamentos', 0, 'h2', 1, 'O que o aluno já precisa saber',
               'https://youtu.be/abc123', 0)`,
      [noteon.id]
    );
    first.close();

    const second = openDatabase(file);
    const nodes = listOutline(second, noteon.id);
    expect(nodes).toHaveLength(1);
    expect(nodes[0]).toMatchObject({
      title: 'Fundamentos',
      depth: 0,
      style: 'h2',
      styleLocked: true,
      description: 'O que o aluno já precisa saber',
      mediaUrl: 'https://youtu.be/abc123'
    });
    second.close();
  });

  it('migrar de novo é idempotente e não reescreve o que já existe', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    insertNoteOn(db, { title: 'Curso #2', coverPath: '', workspaceId: home(db), levelSchemeId: defaultLevelSchemeId(db) }, new Date().toISOString());

    const version = runMigrations(db, file);
    expect(version).toBe(LATEST_VERSION);
    expect(listNoteOns(db, home(db))).toHaveLength(1);
    db.close();
  });

  it('guarda cópia do banco antes de aplicar migração nova', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    db.close();
    // A primeira migração roda sobre um arquivo recém-criado; a cópia existe a
    // partir do momento em que há banco no disco para preservar.
    const second = openDatabase(file);
    second.setUserVersion(0);
    runMigrations(second, file);
    second.close();
    expect(fs.existsSync(`${file}.bak`)).toBe(true);
  });
});

describe('invariantes da estrutura guardadas pelo próprio banco', () => {
  it('rejeita linha em nível acima do terceiro', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    const noteon = insertNoteOn(
      db,
      { title: 'Curso', coverPath: '', workspaceId: home(db), levelSchemeId: defaultLevelSchemeId(db) },
      new Date().toISOString()
    );

    expect(() =>
      db.run(
        `INSERT INTO outline_nodes (id, noteon_id, title, depth, position)
         VALUES ('x', ?, 'Quarto nível', 3, 0)`,
        [noteon.id]
      )
    ).toThrow();
    db.close();
  });

  it('rejeita estilo fora do conjunto fechado', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    const noteon = insertNoteOn(
      db,
      { title: 'Curso', coverPath: '', workspaceId: home(db), levelSchemeId: defaultLevelSchemeId(db) },
      new Date().toISOString()
    );

    expect(() =>
      db.run(
        `INSERT INTO outline_nodes (id, noteon_id, title, depth, style, position)
         VALUES ('y', ?, 'Estilo inventado', 0, 'h4', 0)`,
        [noteon.id]
      )
    ).toThrow();
    db.close();
  });

  it('apagar o NoteOn leva as linhas dele junto', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    const noteon = insertNoteOn(
      db,
      { title: 'Curso', coverPath: '', workspaceId: home(db), levelSchemeId: defaultLevelSchemeId(db) },
      new Date().toISOString()
    );
    db.run(
      `INSERT INTO outline_nodes (id, noteon_id, title, depth, position)
       VALUES ('z', ?, 'Módulo 1', 0, 0)`,
      [noteon.id]
    );

    db.run('DELETE FROM noteons WHERE id = ?', [noteon.id]);
    expect(listOutline(db, noteon.id)).toEqual([]);
    db.close();
  });
});

describe('AC-highlight-16 — a migração do destaque é aditiva sobre banco com dados', () => {
  /** Deixa o arquivo exatamente na versão 1, como estava antes do destaque. */
  function openAtVersionOne(file: string) {
    const db = openDatabase(file);
    MIGRATIONS[0].apply(db);
    db.setUserVersion(1);
    return db;
  }

  it('AC-highlight-16 — nenhum NoteOn se perde, e todos nascem no nível normal', () => {
    const file = temporaryDatabaseFile();
    const before = openAtVersionOne(file);
    insertLegacyNoteOn(
      before,
      { id: 'antigo-1', title: 'Curso anterior ao destaque', coverPath: '' },
      '2026-08-01T10:00:00.000Z'
    );
    insertLegacyNoteOn(
      before,
      { id: 'antigo-2', title: 'Outro curso anterior', coverPath: 'capa.png' },
      '2026-08-02T10:00:00.000Z'
    );
    expect(before.userVersion()).toBe(1);
    before.close();

    const after = openDatabase(file);
    expect(runMigrations(after, file)).toBe(LATEST_VERSION);

    const noteons = listNoteOns(after, home(after));
    expect(noteons).toHaveLength(2);
    expect(noteons.map((noteon) => noteon.title)).toContain('Curso anterior ao destaque');
    expect(noteons.every((noteon) => noteon.highlight === 0)).toBe(true);
    expect(noteons.every((noteon) => noteon.highlightLabel === '')).toBe(true);
    // A capa que já existia continua lá: a migração não reescreve linha nenhuma.
    expect(noteons.find((noteon) => noteon.title === 'Outro curso anterior')?.coverPath).toBe('capa.png');
    after.close();
  });

  it('AC-highlight-16 — os dois níveis nascem semeados com rótulo e cor padrão', () => {
    const file = temporaryDatabaseFile();
    const before = openAtVersionOne(file);
    before.close();

    const after = openDatabase(file);
    runMigrations(after, file);
    expect(listTiers(after)).toEqual([
      { level: 2, label: 'Super destaque', color: 'gold' },
      { level: 1, label: 'Destaque', color: 'sky' }
    ]);
    after.close();
  });

  it('AC-highlight-16 — reaplicar a cadeia inteira não quebra: a migração é idempotente', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    insertNoteOn(
      db,
      { title: 'Curso que sobrevive à reaplicação', coverPath: '', workspaceId: home(db), levelSchemeId: defaultLevelSchemeId(db) },
      '2026-08-03T10:00:00.000Z'
    );

    // `ADD COLUMN` não tem `IF NOT EXISTS`; sem a guarda, isto derruba o boot.
    db.setUserVersion(0);
    expect(() => runMigrations(db, file)).not.toThrow();
    expect(listNoteOns(db, home(db))).toHaveLength(1);
    db.close();
  });

  it('o banco do produto tem a tabela dos níveis entre as esperadas', () => {
    expect(EXPECTED_TABLES).toContain('highlight_tiers');
  });
});

describe('AC-check-25 — a migração do modo Check é aditiva sobre banco com dados', () => {
  /** Deixa o arquivo na versão 3, como estava antes do modo Check. */
  function openAtVersionThree(file: string) {
    const db = openDatabase(file);
    for (const migration of MIGRATIONS.filter((entry) => entry.version <= 3)) migration.apply(db);
    db.setUserVersion(3);
    return db;
  }

  /** Escreve uma linha crua, sem passar pelas colunas que ainda não existem. */
  function insertLine(
    db: ReturnType<typeof openDatabase>,
    noteonId: string,
    values: { id: string; title: string; depth: number; description: string; mediaUrl: string }
  ) {
    db.run(
      `INSERT INTO outline_nodes
         (id, noteon_id, title, depth, style, style_locked, description, media_url, position)
       VALUES (?, ?, ?, ?, 'h2', 1, ?, ?, 0)`,
      [values.id, noteonId, values.title, values.depth, values.description, values.mediaUrl]
    );
  }

  it('AC-check-25 — nenhum NoteOn e nenhuma linha se perde, e nada nasce marcado', () => {
    const file = temporaryDatabaseFile();
    const before = openAtVersionThree(file);
    const noteonId = insertLegacyNoteOn(
      before,
      { id: 'antigo-check', title: 'Curso anterior ao modo Check', coverPath: 'capa.png' },
      '2026-08-20T10:00:00.000Z'
    );
    insertLine(before, noteonId, {
      id: 'linha-antiga',
      title: 'Fundamentos',
      depth: 0,
      description: 'O que o aluno já precisa saber',
      mediaUrl: 'https://youtu.be/abc123'
    });
    expect(before.userVersion()).toBe(3);
    before.close();

    const after = openDatabase(file);
    expect(runMigrations(after, file)).toBe(LATEST_VERSION);

    const noteons = listNoteOns(after, home(after));
    expect(noteons).toHaveLength(1);
    expect(noteons[0].title).toBe('Curso anterior ao modo Check');
    expect(noteons[0].coverPath).toBe('capa.png');
    // Todo NoteOn que já existia nasce no modo Estrutura (BR-check-01).
    expect(noteons[0].viewMode).toBe('outline');

    const nodes = listOutline(after, noteonId);
    expect(nodes).toHaveLength(1);
    expect(nodes[0]).toMatchObject({
      title: 'Fundamentos',
      depth: 0,
      style: 'h2',
      styleLocked: true,
      description: 'O que o aluno já precisa saber',
      mediaUrl: 'https://youtu.be/abc123',
      // E toda linha que já existia nasce sem marcação.
      checked: false
    });
    after.close();
  });

  it('AC-check-25 — nenhuma tabela nova entra com o modo Check', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    const tables = db
      .all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .map((row) => row.name)
      .filter((name) => !name.startsWith('sqlite_'));
    expect(tables.sort()).toEqual([...EXPECTED_TABLES].sort());
    db.close();
  });

  it('AC-check-25 — reaplicar a cadeia inteira não quebra: `ADD COLUMN` é guardado', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    insertNoteOn(
      db,
      { title: 'Curso que sobrevive', coverPath: '', workspaceId: home(db), levelSchemeId: defaultLevelSchemeId(db) },
      '2026-08-21T10:00:00.000Z'
    );

    db.setUserVersion(0);
    expect(() => runMigrations(db, file)).not.toThrow();
    expect(listNoteOns(db, home(db))).toHaveLength(1);
    expect(listNoteOns(db, home(db))[0].viewMode).toBe('outline');
    db.close();
  });
});

describe('a migração 3 normaliza as cores de destaque para identificadores em inglês', () => {
  it('traduz um banco que migrou com os nomes antigos, sem perder rótulo', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    // Reconstrói o estado exato de quem migrou antes da normalização: nomes de
    // cor em pt-BR e um CHECK que só aceitava aqueles.
    MIGRATIONS[0].apply(db);
    db.exec(`
      CREATE TABLE highlight_tiers (
        level INTEGER PRIMARY KEY,
        label TEXT NOT NULL,
        color TEXT NOT NULL,
        CHECK (level IN (1, 2)),
        CHECK (color IN ('ouro', 'verde', 'ceu', 'lilas', 'fumaca'))
      );
      INSERT INTO highlight_tiers (level, label, color)
      VALUES (2, 'Lançando agora', 'ouro'), (1, 'Destaque', 'ceu');
    `);
    db.setUserVersion(2);
    db.close();

    const after = openDatabase(file);
    expect(runMigrations(after, file)).toBe(LATEST_VERSION);
    expect(listTiers(after)).toEqual([
      { level: 2, label: 'Lançando agora', color: 'gold' },
      { level: 1, label: 'Destaque', color: 'sky' }
    ]);

    // E a restrição nova aceita o que o servidor manda hoje.
    expect(() =>
      after.run("UPDATE highlight_tiers SET color = 'lilac' WHERE level = 2")
    ).not.toThrow();
    after.close();
  });

  it('um banco que já nasceu em inglês atravessa a migração sem mudar nada', () => {
    const file = temporaryDatabaseFile();
    const db = openDatabase(file);
    runMigrations(db, file);
    expect(listTiers(db)).toEqual([
      { level: 2, label: 'Super destaque', color: 'gold' },
      { level: 1, label: 'Destaque', color: 'sky' }
    ]);
    db.close();
  });
});
