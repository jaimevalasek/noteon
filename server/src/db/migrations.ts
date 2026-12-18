import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { Database } from './database.js';

const here = path.dirname(fileURLToPath(import.meta.url));

/**
 * O workspace que a migração 5 cria para recolher os NoteOns que já existiam.
 * O texto nasce aqui, e não no vocabulário da interface, porque quem escreve é
 * a migração — o mesmo lugar de onde saem os rótulos dos níveis de destaque.
 */
const DEFAULT_WORKSPACE_TITLE = 'Meus cursos';
const DEFAULT_WORKSPACE_DESCRIPTION =
  'O espaço padrão do NoteOn. Renomeie, escreva o que ele guarda, ou crie outros ao lado.';

/**
 * Os vocabulários de nível que o app já traz prontos. O primeiro é o de hoje, e
 * é para ele que todo NoteOn existente aponta ao migrar — o app não pode mudar
 * de palavra sozinho na primeira abertura depois da atualização.
 *
 * "Pré-programado" quer dizer que já nasce pronto, não que é intocável: os cinco
 * são renomeáveis e apagáveis pela mesma tela que cria os outros.
 *
 * O nome que seria natural para reunião fica de fora de propósito: ele está na
 * lista de termos de outro domínio que não voltam a esta interface, em
 * `FORBIDDEN_TERMS` de `src/core/vocabulary.ts` (AC-noteon-27).
 */
const SEEDED_LEVEL_SCHEMES: [string, string, string][] = [
  ['Módulo', 'Item', 'Subitem'],
  ['Capítulo', 'Seção', 'Tópico'],
  ['Fase', 'Tarefa', 'Subtarefa'],
  ['Tema', 'Pergunta', 'Nota'],
  ['Parte', 'Assunto', 'Detalhe']
];

interface Migration {
  version: number;
  name: string;
  apply(db: Database): void;
}

/** Acrescenta a coluna só quando ela ainda não existe: `ADD COLUMN` do SQLite
 * não aceita `IF NOT EXISTS` e derruba a migração inteira na segunda passada. */
function addColumn(db: Database, table: string, column: string, definition: string): void {
  const columns = db.all<{ name: string }>(`PRAGMA table_info(${table})`);
  if (columns.some((entry) => entry.name === column)) return;
  db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
}

/**
 * `schema.sql` mora ao lado do fonte. Em desenvolvimento (tsx) o irmão direto
 * resolve; depois de `tsc` o arquivo continua só na árvore de fontes, então o
 * segundo candidato sobe de `server/dist/server/src/db` até `server/src/db`.
 */
function readSchemaSql(): string {
  const candidates = [
    path.join(here, 'schema.sql'),
    path.resolve(here, '../../../..', 'src/db/schema.sql')
  ];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error(`schema.sql não encontrado. Procurado em: ${candidates.join(', ')}`);
  }
  return fs.readFileSync(found, 'utf8');
}

/**
 * Migrações versionadas por `PRAGMA user_version`, sempre aditivas. Cada entrada
 * roda uma única vez, em ordem, dentro de uma transação.
 *
 * O NoteOn sobe com banco próprio e vazio (RULE-noteon-12): o arquivo nasce em
 * `user_version = 0` e esta única migração cria o schema do produto. Nenhuma
 * tabela de outro domínio chega a existir, então não há o que derrubar aqui.
 */
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial-schema',
    apply(db) {
      db.exec(readSchemaSql());
    }
  },
  {
    version: 2,
    name: 'highlight',
    /**
     * Destaque no catálogo. Aditiva sobre banco com dados: as duas colunas
     * nascem com `DEFAULT` — o `ALTER TABLE ADD COLUMN NOT NULL` do SQLite exige
     * um —, então todo NoteOn que já existe nasce no nível normal e sem rótulo
     * próprio, sem perder nada (AC-highlight-16).
     *
     * `noteons` não ganha `CHECK` no nível porque `ALTER TABLE` não acrescenta
     * um a tabela existente; a guarda mora em `shared/validation/highlight.ts`,
     * antes da escrita. `highlight_tiers` nasce agora e leva o `CHECK` junto.
     */
    apply(db) {
      // `ADD COLUMN` não tem `IF NOT EXISTS` no SQLite, e a migração precisa
      // aguentar rodar duas vezes como a versão 1 aguenta: `runMigrations` é
      // chamado a cada boot, e o próprio teste de backup reaplica a cadeia.
      addColumn(db, 'noteons', 'highlight', 'INTEGER NOT NULL DEFAULT 0');
      addColumn(db, 'noteons', 'highlight_label', "TEXT NOT NULL DEFAULT ''");

      db.exec(`
        CREATE TABLE IF NOT EXISTS highlight_tiers (
          level INTEGER PRIMARY KEY,
          label TEXT NOT NULL,
          color TEXT NOT NULL,
          -- Só os dois níveis que carregam destaque: o normal é a ausência dele.
          CHECK (level IN (1, 2)),
          CHECK (color IN ('gold', 'green', 'sky', 'lilac', 'smoke'))
        );

        INSERT OR IGNORE INTO highlight_tiers (level, label, color)
        VALUES (2, 'Super destaque', 'gold'), (1, 'Destaque', 'sky');

        CREATE INDEX IF NOT EXISTS idx_noteons_highlight ON noteons(highlight DESC, updated_at DESC);
      `);
    }
  }
];

MIGRATIONS.push({
  version: 3,
  name: 'highlight-color-identifiers',
  /**
   * Normaliza os nomes de cor para identificadores em inglês.
   *
   * A versão 2 chegou a rodar num banco com os nomes em pt-BR (`ouro`, `ceu`) e
   * com um `CHECK` que só aceitava aqueles. Editar a versão 2 depois disso não
   * alcança quem já migrou — a convenção do projeto é aditiva justamente por
   * isso —, e o banco antigo passaria a recusar as cores que o servidor manda.
   *
   * `CHECK` não se altera no lugar, então a tabela é reconstruída com a
   * restrição certa e as linhas vêm traduzidas. Idempotente: num banco que já
   * nasceu em inglês, a tradução não encontra nada e a reconstrução é uma cópia
   * fiel.
   */
  apply(db) {
    db.exec(`
      CREATE TABLE highlight_tiers_next (
        level INTEGER PRIMARY KEY,
        label TEXT NOT NULL,
        color TEXT NOT NULL,
        CHECK (level IN (1, 2)),
        CHECK (color IN ('gold', 'green', 'sky', 'lilac', 'smoke'))
      );

      INSERT INTO highlight_tiers_next (level, label, color)
      SELECT level, label,
        CASE color
          WHEN 'ouro' THEN 'gold'
          WHEN 'verde' THEN 'green'
          WHEN 'ceu' THEN 'sky'
          WHEN 'lilas' THEN 'lilac'
          WHEN 'fumaca' THEN 'smoke'
          ELSE color
        END
      FROM highlight_tiers;

      DROP TABLE highlight_tiers;
      ALTER TABLE highlight_tiers_next RENAME TO highlight_tiers;
    `);
  }
});

MIGRATIONS.push({
  version: 4,
  name: 'check-mode',
  /**
   * Modo de leitura do NoteOn e marcação da linha. Aditiva sobre banco com
   * dados, pelo mesmo desenho da versão 2: as duas colunas nascem com `DEFAULT`
   * — o `ALTER TABLE ADD COLUMN NOT NULL` do SQLite exige um —, então todo
   * NoteOn que já existe nasce no modo Estrutura e toda linha nasce sem
   * marcação, sem perder nada (AC-check-25).
   *
   * Nenhuma tabela nova: `EXPECTED_TABLES` fica intocado. O conjunto fechado do
   * modo mora em `shared/validation/viewMode.ts`, antes da escrita, porque
   * `ALTER TABLE` não acrescenta `CHECK` a tabela existente.
   */
  apply(db) {
    addColumn(db, 'noteons', 'view_mode', "TEXT NOT NULL DEFAULT 'outline'");
    addColumn(db, 'outline_nodes', 'checked', 'INTEGER NOT NULL DEFAULT 0');
  }
});

MIGRATIONS.push({
  version: 5,
  name: 'workspaces',
  /**
   * Workspaces: o catálogo deixa de ser uma lista só e passa a ter divisões com
   * nome e propósito escrito. Aditiva sobre banco com dados, pelo desenho das
   * versões 2 e 4.
   *
   * `noteons.workspace_id` nasce vazio — `ALTER TABLE ADD COLUMN NOT NULL` do
   * SQLite exige um `DEFAULT` — e em seguida todo NoteOn que já existe é
   * recolhido para o workspace padrão, criado aqui. Sem esse passo o catálogo do
   * criador abriria vazio depois de migrar.
   *
   * A coluna não leva `REFERENCES`: `ALTER TABLE` do SQLite não acrescenta chave
   * estrangeira a tabela existente, pelo mesmo motivo já documentado para o
   * `CHECK` nas migrações 2 e 4. A integridade mora em `workspaceService`, antes
   * da escrita — criar e mover conferem o workspace, e apagar só aceita
   * workspace vazio.
   *
   * Idempotente como as anteriores: a tabela usa `IF NOT EXISTS`, `addColumn`
   * não repete a coluna, e o workspace padrão só nasce quando não há nenhum.
   */
  apply(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS workspaces (
        id          TEXT PRIMARY KEY,
        title       TEXT NOT NULL,
        -- O que este workspace guarda, escrito pelo autor. Vazio = sem descrição.
        description TEXT NOT NULL DEFAULT '',
        created_at  TEXT NOT NULL,
        updated_at  TEXT NOT NULL
      );
    `);

    addColumn(db, 'noteons', 'workspace_id', "TEXT NOT NULL DEFAULT ''");

    const existing = db.get<{ total: number }>('SELECT COUNT(*) AS total FROM workspaces');
    if (!existing?.total) {
      const now = new Date().toISOString();
      db.run(
        'INSERT INTO workspaces (id, title, description, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        [randomUUID(), DEFAULT_WORKSPACE_TITLE, DEFAULT_WORKSPACE_DESCRIPTION, now, now]
      );
    }

    // Recolhe quem já existia. `WHERE workspace_id = ''` alcança só os NoteOns
    // que a coluna acabou de criar sem dono.
    const home = db.get<{ id: string }>('SELECT id FROM workspaces ORDER BY created_at, rowid');
    if (home) db.run("UPDATE noteons SET workspace_id = ? WHERE workspace_id = ''", [home.id]);

    // Índice só sobre `workspace_id`: o catálogo filtra por ele antes de
    // ordenar, e compor com `highlight` acorrentaria esta migração a uma coluna
    // que a versão 2 acrescenta — um banco que chegasse aqui sem ela quebraria.
    db.exec('CREATE INDEX IF NOT EXISTS idx_noteons_workspace ON noteons(workspace_id);');
  }
});

MIGRATIONS.push({
  version: 6,
  name: 'level-schemes',
  /**
   * Vocabulário dos níveis: a estrutura deixa de chamar o nível 0 de `Módulo`
   * por constante e passa a chamá-lo pelo que o autor escolheu naquele NoteOn.
   * Aditiva sobre banco com dados, pelo desenho das versões 2, 4 e 5.
   *
   * `noteons.level_scheme_id` nasce vazio — `ALTER TABLE ADD COLUMN NOT NULL` do
   * SQLite exige um `DEFAULT` — e em seguida todo NoteOn que já existe é
   * apontado para o primeiro vocabulário semeado, que é `Módulo · Item ·
   * Subitem`. Sem esse passo a estrutura de quem já usava o app abriria sem
   * nome de nível nenhum depois de migrar.
   *
   * A coluna não leva `REFERENCES` pelo mesmo motivo já documentado na migração
   * 5: `ALTER TABLE` do SQLite não acrescenta chave estrangeira a tabela
   * existente. A integridade mora em `levelSchemeService`, antes da escrita —
   * escolher confere o vocabulário, e apagar só aceita vocabulário sem uso.
   *
   * Idempotente como as anteriores: a tabela usa `IF NOT EXISTS`, `addColumn`
   * não repete a coluna, e os vocabulários só nascem quando não há nenhum.
   */
  apply(db) {
    db.exec(`
      CREATE TABLE IF NOT EXISTS level_schemes (
        id         TEXT PRIMARY KEY,
        -- Um nome por nível da estrutura: 0, 1 e 2. Não existe quarto nível.
        level_0    TEXT NOT NULL,
        level_1    TEXT NOT NULL,
        level_2    TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    addColumn(db, 'noteons', 'level_scheme_id', "TEXT NOT NULL DEFAULT ''");

    const existing = db.get<{ total: number }>('SELECT COUNT(*) AS total FROM level_schemes');
    if (!existing?.total) {
      const now = new Date().toISOString();
      for (const [level0, level1, level2] of SEEDED_LEVEL_SCHEMES) {
        db.run(
          `INSERT INTO level_schemes (id, level_0, level_1, level_2, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [randomUUID(), level0, level1, level2, now, now]
        );
      }
    }

    // Aponta quem já existia. `WHERE level_scheme_id = ''` alcança só os NoteOns
    // que a coluna acabou de criar sem vocabulário.
    const first = db.get<{ id: string }>('SELECT id FROM level_schemes ORDER BY created_at, rowid');
    if (first) {
      db.run("UPDATE noteons SET level_scheme_id = ? WHERE level_scheme_id = ''", [first.id]);
    }
  }
});

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

/**
 * Cópia do banco antes de aplicar migração nova — caminho de recuperação do
 * plano. O checkpoint vem antes da cópia: sem ele o `.bak` seria o banco do
 * último checkpoint, e não o banco de agora.
 */
function backupBeforeMigrating(db: Database, databasePath: string | null): void {
  if (!databasePath || !fs.existsSync(databasePath)) return;
  db.checkpoint();
  fs.copyFileSync(databasePath, `${databasePath}.bak`);
}

export function runMigrations(db: Database, databasePath: string | null = null): number {
  const current = db.userVersion();
  const pending = MIGRATIONS.filter((migration) => migration.version > current);
  if (!pending.length) return current;

  backupBeforeMigrating(db, databasePath);
  for (const migration of pending) {
    db.transaction(() => {
      migration.apply(db);
      db.setUserVersion(migration.version);
    })();
  }
  return db.userVersion();
}

/** Tabelas do produto. `scripts/migrate-check.mjs` confere esta lista no disco. */
export const EXPECTED_TABLES = [
  'noteons',
  'outline_nodes',
  'highlight_tiers',
  'workspaces',
  'level_schemes'
] as const;
