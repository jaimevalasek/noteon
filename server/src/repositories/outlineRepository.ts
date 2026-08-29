import { randomUUID } from 'node:crypto';
import type { Database } from '../db/database.js';
import type { LineStyle, OutlineNode } from '../../../shared/types.js';
import type { NodeContentPatch, OutlineNodeInput } from '../../../shared/validation/outline.js';

export interface OutlineNodeRow {
  id: string;
  noteon_id: string;
  title: string;
  depth: number;
  style: string;
  style_locked: number;
  description: string;
  media_url: string;
  checked: number;
  position: number;
}

export function toOutlineNode(row: OutlineNodeRow): OutlineNode {
  return {
    id: row.id,
    title: row.title,
    depth: row.depth,
    style: row.style as LineStyle,
    styleLocked: row.style_locked === 1,
    description: row.description,
    mediaUrl: row.media_url,
    checked: row.checked === 1,
    position: row.position
  };
}

/** As linhas do NoteOn na ordem de leitura. `rowid` desempata posição repetida. */
export function listOutline(db: Database, noteonId: string): OutlineNode[] {
  return db
    .all<OutlineNodeRow>(
      'SELECT * FROM outline_nodes WHERE noteon_id = ? ORDER BY position, rowid',
      [noteonId]
    )
    .map(toOutlineNode);
}

export function countNodes(db: Database, noteonId: string): number {
  const row = db.get<{ total: number }>(
    'SELECT COUNT(*) AS total FROM outline_nodes WHERE noteon_id = ?',
    [noteonId]
  );
  return row?.total ?? 0;
}

export function findNode(
  db: Database,
  noteonId: string,
  nodeId: string
): OutlineNode | null {
  const row = db.get<OutlineNodeRow>(
    'SELECT * FROM outline_nodes WHERE id = ? AND noteon_id = ?',
    [nodeId, noteonId]
  );
  return row ? toOutlineNode(row) : null;
}

/**
 * Reescreve a estrutura do NoteOn preservando o id de quem já existia — a página
 * manda a lista inteira, e a descrição e o link de uma linha não podem se perder
 * porque o autor mexeu no nível da linha vizinha.
 *
 * Linha nova sempre recebe id do servidor: o rascunho da tela manda um id
 * provisório, e adotá-lo como chave primária colidiria entre NoteOns.
 */
export function replaceOutline(
  db: Database,
  noteonId: string,
  nodes: OutlineNodeInput[]
): void {
  const existing = db.all<{ id: string }>(
    'SELECT id FROM outline_nodes WHERE noteon_id = ?',
    [noteonId]
  );
  const keptIds = new Set(nodes.map((node) => node.id));
  for (const row of existing) {
    if (!keptIds.has(row.id)) db.run('DELETE FROM outline_nodes WHERE id = ?', [row.id]);
  }

  const existingIds = new Set(existing.map((row) => row.id));
  nodes.forEach((node, index) => {
    if (existingIds.has(node.id)) {
      db.run(
        `UPDATE outline_nodes
            SET title = ?, depth = ?, style = ?, style_locked = ?, description = ?,
                media_url = ?, position = ?
          WHERE id = ?`,
        [
          node.title,
          node.depth,
          node.style,
          node.styleLocked ? 1 : 0,
          node.description,
          node.mediaUrl,
          index,
          node.id
        ]
      );
      return;
    }
    db.run(
      `INSERT INTO outline_nodes
         (id, noteon_id, title, depth, style, style_locked, description, media_url, position)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        randomUUID(),
        noteonId,
        node.title,
        node.depth,
        node.style,
        node.styleLocked ? 1 : 0,
        node.description,
        node.mediaUrl,
        index
      ]
    );
  });
}

/**
 * Aplica a marcação a uma lista de linhas de uma vez — a subárvore inteira numa
 * gravação só (RULE-check-03). Um `?` por id: nenhum id é interpolado no SQL.
 */
export function setNodesChecked(db: Database, ids: string[], checked: boolean): void {
  if (!ids.length) return;
  const placeholders = ids.map(() => '?').join(', ');
  db.run(`UPDATE outline_nodes SET checked = ? WHERE id IN (${placeholders})`, [
    checked ? 1 : 0,
    ...ids
  ]);
}

/**
 * Grava o conteúdo de uma linha. Campo ausente no `patch` fica como está.
 *
 * O mapa é fechado sobre `NodeContentPatch`, e não sobre o `PATCH` inteiro: a
 * marcação não é conteúdo e escreve pela subárvore, em `setNodesChecked`.
 */
export function updateNode(db: Database, nodeId: string, patch: NodeContentPatch): void {
  const columns: Record<keyof NodeContentPatch, string> = {
    title: 'title',
    style: 'style',
    styleLocked: 'style_locked',
    description: 'description',
    mediaUrl: 'media_url'
  };

  const assignments: string[] = [];
  const values: (string | number)[] = [];
  for (const [key, column] of Object.entries(columns) as [keyof NodeContentPatch, string][]) {
    const value = patch[key];
    if (value === undefined) continue;
    assignments.push(`${column} = ?`);
    values.push(typeof value === 'boolean' ? (value ? 1 : 0) : value);
  }
  if (!assignments.length) return;

  values.push(nodeId);
  db.run(`UPDATE outline_nodes SET ${assignments.join(', ')} WHERE id = ?`, values);
}
