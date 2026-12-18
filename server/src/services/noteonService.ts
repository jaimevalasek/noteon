import type { Database } from '../db/database.js';
import { notFound, validationFailed } from '../http/errors.js';
import { validateNoteOn } from '../../../shared/validation/noteon.js';
import { validateHighlight } from '../../../shared/validation/highlight.js';
import { validateViewMode } from '../../../shared/validation/viewMode.js';
import { validateWorkspaceTarget } from '../../../shared/validation/workspace.js';
import { validateLevelSchemeTarget } from '../../../shared/validation/levelScheme.js';
import type {
  LevelSchemeSummary,
  NoteOn,
  NoteOnCatalog,
  NoteOnSummary,
  OutlineNode
} from '../../../shared/types.js';
import { listOutline } from '../repositories/outlineRepository.js';
import { listTiers } from '../repositories/highlightRepository.js';
import { findScheme, firstSchemeId, listSchemes } from '../repositories/levelSchemeRepository.js';
import {
  findWorkspace,
  firstWorkspaceId,
  listWorkspaces
} from '../repositories/workspaceRepository.js';
import {
  deleteNoteOn,
  findNoteOn,
  findNoteOnSummary,
  insertNoteOn,
  lastSchemeIdIn,
  listNoteOns,
  updateHighlight,
  updateNoteOn,
  updateNoteOnLevelScheme,
  updateNoteOnWorkspace,
  updateViewMode
} from '../repositories/noteonRepository.js';

const nowIso = () => new Date().toISOString();

/**
 * O workspace que o catálogo vai listar.
 *
 * Pedido desconhecido ou ausente cai no primeiro: o autor que abre o app sem
 * query, ou que apagou o workspace em que estava, precisa cair numa lista de
 * verdade em vez de numa tela vazia. Não é fallback silencioso — a resposta
 * carrega o `workspaceId` resolvido e a tela adota esse, não o que pediu.
 */
function resolveWorkspaceId(db: Database, requested?: string | null): string {
  if (requested && findWorkspace(db, requested)) return requested;
  return firstWorkspaceId(db) ?? '';
}

/**
 * O vocabulário com que um NoteOn nasce dentro de um workspace: o do último
 * NoteOn mexido ali, e o primeiro do app quando o workspace ainda está vazio.
 *
 * Não é fallback silencioso — o NoteOn devolvido carrega o `levelSchemeId`
 * resolvido, e é ele que a estrutura adota.
 */
function inheritedLevelSchemeId(db: Database, workspaceId: string): string {
  return lastSchemeIdIn(db, workspaceId) ?? firstSchemeId(db) ?? '';
}

/**
 * O catálogo sai numa resposta só: a lista precisa dos níveis para pintar cada
 * linha, e mandá-los depois faria o NoteOn destacado aparecer sem destaque e se
 * recolocar em seguida (AC-highlight-18). Os workspaces entram pelo mesmo
 * motivo — a barra e a lista pintam juntas ou a barra saltaria depois.
 */
export function listAll(db: Database, requestedWorkspaceId?: string | null): NoteOnCatalog {
  const workspaceId = resolveWorkspaceId(db, requestedWorkspaceId);
  return {
    workspaces: listWorkspaces(db),
    workspaceId,
    noteons: workspaceId ? listNoteOns(db, workspaceId) : [],
    tiers: listTiers(db)
  };
}

/** Marca ou desmarca o destaque e devolve o catálogo já reordenado. */
export function setHighlight(db: Database, id: string, payload: unknown): NoteOnCatalog {
  const existing = findNoteOn(db, id);
  if (!existing) throw notFound('NoteOn não encontrado.');

  const result = validateHighlight(payload);
  if (!result.ok) throw validationFailed(result.errors);

  updateHighlight(db, id, result.value);
  return listAll(db, existing.workspaceId);
}

/**
 * Move o NoteOn para outro workspace e devolve o catálogo do workspace de
 * **origem** — é dele que o NoteOn acabou de sair, e é ele que o autor está
 * olhando. Devolver o de destino trocaria a tela por baixo de quem só estava
 * organizando.
 *
 * Mover é edição rotineira e reversível: grava direto, sem modal
 * (`status-change-confirmation`, "over-confirming trains users to click
 * through").
 */
export function moveToWorkspace(db: Database, id: string, payload: unknown): NoteOnCatalog {
  const existing = findNoteOn(db, id);
  if (!existing) throw notFound('NoteOn não encontrado.');

  const result = validateWorkspaceTarget(payload);
  if (!result.ok) throw validationFailed(result.errors);

  const target = findWorkspace(db, result.value.workspaceId);
  if (!target) throw notFound('Workspace não encontrado.');

  updateNoteOnWorkspace(db, id, target.id);
  return listAll(db, existing.workspaceId);
}

export function getSummary(db: Database, id: string): NoteOnSummary {
  const summary = findNoteOnSummary(db, id);
  if (!summary) throw notFound('NoteOn não encontrado.');
  return summary;
}

export interface NoteOnWithOutline {
  noteon: NoteOnSummary;
  nodes: OutlineNode[];
  /**
   * Todos os vocabulários, para o popover do rótulo abrir sem ir ao servidor.
   *
   * Vêm na mesma resposta pelo motivo que já traz os níveis de destaque junto do
   * catálogo (AC-highlight-18): sem eles aqui, a estrutura pintaria com o nome
   * do nível ainda desconhecido e se corrigiria depois, à vista do autor.
   */
  schemes: LevelSchemeSummary[];
}

export function getNoteOnWithOutline(db: Database, id: string): NoteOnWithOutline {
  return { noteon: getSummary(db, id), nodes: listOutline(db, id), schemes: listSchemes(db) };
}

/**
 * Troca o vocabulário dos níveis do NoteOn e devolve o envelope inteiro — o
 * mesmo de `setViewMode`, para a página reusar `applyOutline` e repintar rótulo,
 * placeholders e `aria-label` numa interação só.
 */
export function setLevelScheme(db: Database, id: string, payload: unknown): NoteOnWithOutline {
  if (!findNoteOn(db, id)) throw notFound('NoteOn não encontrado.');

  const result = validateLevelSchemeTarget(payload);
  if (!result.ok) throw validationFailed(result.errors);

  const target = findScheme(db, result.value.levelSchemeId);
  if (!target) throw notFound('Vocabulário não encontrado.');

  updateNoteOnLevelScheme(db, id, target.id);
  return getNoteOnWithOutline(db, id);
}

/**
 * Troca o modo de leitura do NoteOn e devolve NoteOn e linhas — o mesmo
 * envelope de `replaceOutline` e `patchNode`, para a página reusar `applyOutline`
 * e não recarregar nada (AC-check-02).
 */
export function setViewMode(db: Database, id: string, payload: unknown): NoteOnWithOutline {
  if (!findNoteOn(db, id)) throw notFound('NoteOn não encontrado.');

  const result = validateViewMode(payload);
  if (!result.ok) throw validationFailed(result.errors);

  updateViewMode(db, id, result.value.viewMode);
  return getNoteOnWithOutline(db, id);
}

/**
 * Cria o NoteOn dentro de um workspace. O workspace vem no envio, nunca de
 * estado guardado no servidor: quem sabe em qual espaço o autor está é a tela.
 * Envio sem workspace, ou com um que não existe, cai no primeiro — a mesma
 * resolução do catálogo, para o NoteOn nunca nascer órfão.
 */
export function create(db: Database, payload: unknown): NoteOn {
  const result = validateNoteOn(payload);
  if (!result.ok) throw validationFailed(result.errors);

  const body = (payload ?? {}) as Record<string, unknown>;
  const workspaceId = resolveWorkspaceId(
    db,
    typeof body.workspaceId === 'string' ? body.workspaceId : null
  );
  if (!workspaceId) throw notFound('Nenhum workspace para receber o NoteOn.');

  return insertNoteOn(
    db,
    { ...result.value, workspaceId, levelSchemeId: inheritedLevelSchemeId(db, workspaceId) },
    nowIso()
  );
}

export function rename(db: Database, id: string, payload: unknown): NoteOnSummary {
  const existing = findNoteOn(db, id);
  if (!existing) throw notFound('NoteOn não encontrado.');
  const result = validateNoteOn(payload);
  if (!result.ok) throw validationFailed(result.errors);
  updateNoteOn(db, id, result.value, nowIso());
  return getSummary(db, id);
}

/** Apagar o NoteOn leva as linhas junto — `ON DELETE CASCADE` no schema. */
export function remove(db: Database, id: string): void {
  const existing = findNoteOn(db, id);
  if (!existing) throw notFound('NoteOn não encontrado.');
  deleteNoteOn(db, id);
}
