import { randomUUID } from 'node:crypto';
import type { Database } from '../db/database.js';
import type { LevelScheme, LevelSchemeSummary } from '../../../shared/types.js';
import type { LevelSchemeInput } from '../../../shared/validation/levelScheme.js';

interface SchemeRow {
  id: string;
  level_0: string;
  level_1: string;
  level_2: string;
  created_at: string;
  updated_at: string;
}

interface SummaryRow extends SchemeRow {
  noteon_count: number;
}

function toScheme(row: SchemeRow): LevelScheme {
  return {
    id: row.id,
    names: [row.level_0, row.level_1, row.level_2],
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/**
 * Os vocabulários com quantos NoteOns usam cada um, numa consulta só — não uma
 * por vocabulário. A contagem decide se o botão de apagar fica disponível, então
 * vem junto da lista que o desenha, no mesmo desenho de `listWorkspaces`.
 *
 * A ordem é a de criação, e os cinco semeados pela migração 6 nascem primeiro:
 * o popover abre com o vocabulário de hoje no topo.
 */
export function listSchemes(db: Database): LevelSchemeSummary[] {
  return db
    .all<SummaryRow>(
      `SELECT s.*,
              (SELECT COUNT(*) FROM noteons n WHERE n.level_scheme_id = s.id) AS noteon_count
         FROM level_schemes s
        ORDER BY s.created_at, s.rowid`
    )
    .map((row) => ({ ...toScheme(row), noteonCount: row.noteon_count }));
}

export function findScheme(db: Database, id: string): LevelScheme | null {
  const row = db.get<SchemeRow>('SELECT * FROM level_schemes WHERE id = ?', [id]);
  return row ? toScheme(row) : null;
}

/** O primeiro vocabulário na ordem de criação: o padrão a que o NoteOn cai. */
export function firstSchemeId(db: Database): string | null {
  const row = db.get<{ id: string }>('SELECT id FROM level_schemes ORDER BY created_at, rowid');
  return row?.id ?? null;
}

export function countSchemes(db: Database): number {
  const row = db.get<{ total: number }>('SELECT COUNT(*) AS total FROM level_schemes');
  return row?.total ?? 0;
}

/** NoteOns que usam este vocabulário. Zero é o que libera apagá-lo. */
export function countNoteOnsUsing(db: Database, id: string): number {
  const row = db.get<{ total: number }>(
    'SELECT COUNT(*) AS total FROM noteons WHERE level_scheme_id = ?',
    [id]
  );
  return row?.total ?? 0;
}

export function insertScheme(db: Database, input: LevelSchemeInput, now: string): LevelScheme {
  const id = randomUUID();
  db.run(
    `INSERT INTO level_schemes (id, level_0, level_1, level_2, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [id, input.names[0], input.names[1], input.names[2], now, now]
  );
  return { id, names: input.names, createdAt: now, updatedAt: now };
}

/**
 * Troca os três nomes do vocabulário. Nenhuma linha de `noteons` é tocada aqui:
 * o NoteOn guarda o id, nunca o texto, e copiar o nome para dentro dele faria
 * cada renomeação seguinte deixar de alcançar quem já usava o vocabulário — a
 * mesma disciplina de `updateTier` (RULE-highlight-03).
 */
export function updateScheme(db: Database, id: string, input: LevelSchemeInput, now: string): void {
  db.run(
    'UPDATE level_schemes SET level_0 = ?, level_1 = ?, level_2 = ?, updated_at = ? WHERE id = ?',
    [input.names[0], input.names[1], input.names[2], now, id]
  );
}

/**
 * Apaga o vocabulário. Sem cascata de propósito: quem chama já garantiu que
 * nenhum NoteOn o usa, e um `ON DELETE CASCADE` aqui transformaria um clique de
 * organização em perda de cursos.
 */
export function deleteScheme(db: Database, id: string): void {
  db.run('DELETE FROM level_schemes WHERE id = ?', [id]);
}
