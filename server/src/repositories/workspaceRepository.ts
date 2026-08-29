import { randomUUID } from 'node:crypto';
import type { Database } from '../db/database.js';
import type { Workspace, WorkspaceSummary } from '../../../shared/types.js';
import type { WorkspaceInput } from '../../../shared/validation/workspace.js';

interface WorkspaceRow {
  id: string;
  title: string;
  description: string;
  created_at: string;
  updated_at: string;
}

interface SummaryRow extends WorkspaceRow {
  noteon_count: number;
}

function toWorkspace(row: WorkspaceRow): Workspace {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/**
 * Os workspaces com a contagem de NoteOns de cada um, numa consulta só — não uma
 * por workspace. A contagem não é enfeite: é o número que decide se o botão de
 * apagar fica disponível, então precisa vir junto da lista que o desenha.
 *
 * A ordem é a de criação, e o workspace padrão da migração 5 nasce primeiro:
 * o catálogo abre onde os NoteOns de antes estão.
 */
export function listWorkspaces(db: Database): WorkspaceSummary[] {
  return db
    .all<SummaryRow>(
      `SELECT w.*,
              (SELECT COUNT(*) FROM noteons n WHERE n.workspace_id = w.id) AS noteon_count
         FROM workspaces w
        ORDER BY w.created_at, w.rowid`
    )
    .map((row) => ({ ...toWorkspace(row), noteonCount: row.noteon_count }));
}

export function findWorkspace(db: Database, id: string): Workspace | null {
  const row = db.get<WorkspaceRow>('SELECT * FROM workspaces WHERE id = ?', [id]);
  return row ? toWorkspace(row) : null;
}

/** O primeiro workspace na ordem de criação: a casa a que o catálogo cai. */
export function firstWorkspaceId(db: Database): string | null {
  const row = db.get<{ id: string }>('SELECT id FROM workspaces ORDER BY created_at, rowid');
  return row?.id ?? null;
}

export function countWorkspaces(db: Database): number {
  const row = db.get<{ total: number }>('SELECT COUNT(*) AS total FROM workspaces');
  return row?.total ?? 0;
}

/** NoteOns dentro do workspace. Zero é o que libera apagá-lo. */
export function countNoteOnsIn(db: Database, id: string): number {
  const row = db.get<{ total: number }>(
    'SELECT COUNT(*) AS total FROM noteons WHERE workspace_id = ?',
    [id]
  );
  return row?.total ?? 0;
}

export function insertWorkspace(db: Database, input: WorkspaceInput, now: string): Workspace {
  const id = randomUUID();
  db.run(
    `INSERT INTO workspaces (id, title, description, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    [id, input.title, input.description, now, now]
  );
  return { id, title: input.title, description: input.description, createdAt: now, updatedAt: now };
}

export function updateWorkspace(
  db: Database,
  id: string,
  input: WorkspaceInput,
  now: string
): void {
  db.run('UPDATE workspaces SET title = ?, description = ?, updated_at = ? WHERE id = ?', [
    input.title,
    input.description,
    now,
    id
  ]);
}

/**
 * Apaga o workspace. Sem cascata de propósito: quem chama já garantiu que ele
 * está vazio, e um `ON DELETE CASCADE` aqui transformaria um clique de
 * organização em perda de cursos.
 */
export function deleteWorkspace(db: Database, id: string): void {
  db.run('DELETE FROM workspaces WHERE id = ?', [id]);
}
