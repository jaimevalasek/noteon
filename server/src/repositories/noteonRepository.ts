import { randomUUID } from 'node:crypto';
import type { Database } from '../db/database.js';
import { listOutline } from './outlineRepository.js';
import type { HighlightLevel, NoteOn, NoteOnSummary, ViewMode } from '../../../shared/types.js';
import type { HighlightInput } from '../../../shared/validation/highlight.js';
import { checkProgress } from '../../../shared/checkTree.js';
import type { CheckNode, CheckProgress } from '../../../shared/checkTree.js';

interface NoteOnRow {
  id: string;
  title: string;
  cover_path: string;
  workspace_id: string;
  level_scheme_id: string;
  highlight: number;
  highlight_label: string;
  view_mode: string;
  created_at: string;
  updated_at: string;
}

interface SummaryRow extends NoteOnRow {
  node_count: number;
}

function toNoteOn(row: NoteOnRow): NoteOn {
  return {
    id: row.id,
    title: row.title,
    coverPath: row.cover_path,
    workspaceId: row.workspace_id,
    levelSchemeId: row.level_scheme_id,
    highlight: row.highlight as HighlightLevel,
    highlightLabel: row.highlight_label,
    viewMode: row.view_mode as ViewMode,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const NO_PROGRESS: CheckProgress = { done: 0, total: 0 };

function toSummary(row: SummaryRow, progress: CheckProgress = NO_PROGRESS): NoteOnSummary {
  return {
    ...toNoteOn(row),
    nodeCount: row.node_count,
    checkedCount: progress.done,
    checkableCount: progress.total
  };
}

const SUMMARY_SQL = `
  SELECT n.*,
    (SELECT COUNT(*) FROM outline_nodes o WHERE o.noteon_id = n.id) AS node_count
  FROM noteons n
`;

interface ProgressRow {
  noteon_id: string;
  title: string;
  depth: number;
  description: string;
  media_url: string;
  checked: number;
}

/**
 * O progresso de todos os NoteOns numa consulta a mais — não uma por NoteOn.
 *
 * As linhas chegam na ordem de leitura de cada NoteOn, porque é dela que sai a
 * árvore, e a contagem vem de `checkProgress`: a mesma função que o cabeçalho do
 * NoteOn aberto usa. Duas implementações fariam o cabeçalho dizer "3 de 4" e o
 * card dizer "3 de 5".
 */
function progressByNoteOn(db: Database): Map<string, CheckProgress> {
  const rows = db.all<ProgressRow>(
    `SELECT noteon_id, title, depth, description, media_url, checked
       FROM outline_nodes
      ORDER BY noteon_id, position, rowid`
  );

  const grouped = new Map<string, CheckNode[]>();
  for (const row of rows) {
    const nodes = grouped.get(row.noteon_id) ?? [];
    nodes.push({
      id: '',
      title: row.title,
      depth: row.depth,
      description: row.description,
      mediaUrl: row.media_url,
      checked: row.checked === 1
    });
    grouped.set(row.noteon_id, nodes);
  }

  const progress = new Map<string, CheckProgress>();
  for (const [noteonId, nodes] of grouped) progress.set(noteonId, checkProgress(nodes));
  return progress;
}

/**
 * Os NoteOns de um workspace. A lista abre pelo destaque e, dentro de cada
 * faixa, pela atualização mais recente. A ordem por atualização responde "onde
 * eu mexi por último"; o destaque responde "o que é importante", e é essa que o
 * autor decide (RULE-highlight-02). Sem nenhum destaque, as duas coincidem e o
 * catálogo se comporta como antes (AC-highlight-05).
 *
 * O filtro é do banco, e não da tela: mandar o catálogo inteiro e esconder o que
 * não é do workspace faria a contagem de linhas e o progresso viajarem por nada.
 */
export function listNoteOns(db: Database, workspaceId: string): NoteOnSummary[] {
  const progress = progressByNoteOn(db);
  return db
    .all<SummaryRow>(
      `${SUMMARY_SQL} WHERE n.workspace_id = ? ORDER BY n.highlight DESC, n.updated_at DESC`,
      [workspaceId]
    )
    .map((row) => toSummary(row, progress.get(row.id)));
}

export function findNoteOnSummary(db: Database, id: string): NoteOnSummary | null {
  const row = db.get<SummaryRow>(`${SUMMARY_SQL} WHERE n.id = ?`, [id]);
  if (!row) return null;
  return toSummary(row, checkProgress(listOutline(db, id)));
}

export function findNoteOn(db: Database, id: string): NoteOn | null {
  const row = db.get<NoteOnRow>('SELECT * FROM noteons WHERE id = ?', [id]);
  return row ? toNoteOn(row) : null;
}

/**
 * O vocabulário do último NoteOn mexido neste workspace.
 *
 * NoteOn novo nasce com ele em vez de com o padrão do app: quem está montando o
 * quinto livro de uma gaveta de livros não devia ter de escolher `Capítulo`
 * cinco vezes. Workspace vazio devolve `null`, e quem chama cai no primeiro
 * vocabulário.
 */
export function lastSchemeIdIn(db: Database, workspaceId: string): string | null {
  const row = db.get<{ level_scheme_id: string }>(
    `SELECT level_scheme_id FROM noteons
      WHERE workspace_id = ? AND level_scheme_id <> ''
      ORDER BY updated_at DESC, rowid DESC`,
    [workspaceId]
  );
  return row?.level_scheme_id ?? null;
}

export function insertNoteOn(
  db: Database,
  input: { title: string; coverPath: string; workspaceId: string; levelSchemeId: string },
  now: string
): NoteOn {
  const id = randomUUID();
  db.run(
    `INSERT INTO noteons (id, title, cover_path, workspace_id, level_scheme_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [id, input.title, input.coverPath, input.workspaceId, input.levelSchemeId, now, now]
  );
  return {
    id,
    title: input.title,
    coverPath: input.coverPath,
    workspaceId: input.workspaceId,
    levelSchemeId: input.levelSchemeId,
    highlight: 0,
    highlightLabel: '',
    // O NoteOn nasce no modo Estrutura: quem nunca esteve em Check abre para
    // escrever, exatamente como hoje (BR-check-01).
    viewMode: 'outline',
    createdAt: now,
    updatedAt: now
  };
}

/**
 * Grava o destaque. `updated_at` fica intocado de propósito: ele diz "o autor
 * mexeu no conteúdo", e destacar é organizar o catálogo. Tocá-lo faria um
 * NoteOn antigo fingir que foi editado hoje e a ordem dentro da faixa passaria a
 * mentir (AC-highlight-04).
 */
export function updateHighlight(db: Database, id: string, input: HighlightInput): void {
  const assignments = ['highlight = ?'];
  const values: (string | number)[] = [input.highlight];

  // Rótulo ausente fica como está: só entra no `UPDATE` quem veio no envio, do
  // mesmo jeito que `updateNode` monta o dele (RULE-highlight-05).
  if (input.highlightLabel !== undefined) {
    assignments.push('highlight_label = ?');
    values.push(input.highlightLabel);
  }

  values.push(id);
  db.run(`UPDATE noteons SET ${assignments.join(', ')} WHERE id = ?`, values);
}

/**
 * Grava o modo de leitura. `updated_at` fica intocado pelo mesmo motivo de
 * `updateHighlight` acima: trocar entre escrever e acompanhar é leitura do
 * mesmo curso, não edição dele, e tocá-lo reordenaria o catálogo por baixo do
 * destaque que o autor configurou (RULE-check-02).
 */
export function updateViewMode(db: Database, id: string, viewMode: ViewMode): void {
  db.run('UPDATE noteons SET view_mode = ? WHERE id = ?', [viewMode, id]);
}

/**
 * Move o NoteOn para outro workspace. `updated_at` fica intocado pelo mesmo
 * motivo de `updateHighlight` e `updateViewMode`: mudar de gaveta é organizar o
 * catálogo, não editar o curso, e tocá-lo faria um NoteOn antigo fingir que foi
 * editado hoje.
 */
export function updateNoteOnWorkspace(db: Database, id: string, workspaceId: string): void {
  db.run('UPDATE noteons SET workspace_id = ? WHERE id = ?', [workspaceId, id]);
}

/**
 * Troca o vocabulário dos níveis. `updated_at` fica intocado pelo mesmo motivo
 * dos três acima: escolher como esta estrutura chama os níveis dela é decidir
 * como ela se lê, não editar o conteúdo, e tocá-lo faria um NoteOn antigo fingir
 * que foi editado hoje e reordenaria o catálogo por baixo do destaque.
 */
export function updateNoteOnLevelScheme(db: Database, id: string, levelSchemeId: string): void {
  db.run('UPDATE noteons SET level_scheme_id = ? WHERE id = ?', [levelSchemeId, id]);
}

export function updateNoteOn(
  db: Database,
  id: string,
  input: { title: string; coverPath: string },
  now: string
): void {
  db.run('UPDATE noteons SET title = ?, cover_path = ?, updated_at = ? WHERE id = ?', [
    input.title,
    input.coverPath,
    now,
    id
  ]);
}

/** Editar a estrutura reordena a lista: a linha escrita traz o NoteOn ao topo. */
export function touchNoteOn(db: Database, id: string, now: string): void {
  db.run('UPDATE noteons SET updated_at = ? WHERE id = ?', [now, id]);
}

export function deleteNoteOn(db: Database, id: string): void {
  db.run('DELETE FROM noteons WHERE id = ?', [id]);
}
