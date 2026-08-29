import type { Database } from '../db/database.js';
import { conflict, notFound, validationFailed } from '../http/errors.js';
import { validateWorkspace } from '../../../shared/validation/workspace.js';
import {
  countNoteOnsIn,
  countWorkspaces,
  deleteWorkspace,
  findWorkspace,
  insertWorkspace,
  updateWorkspace
} from '../repositories/workspaceRepository.js';
import { listAll } from './noteonService.js';
import type { NoteOnCatalog } from '../../../shared/types.js';

const nowIso = () => new Date().toISOString();

/**
 * Cria o workspace e devolve o catálogo já aberto nele: quem acabou de criar um
 * espaço quer entrar nele, e mandar só o workspace de volta obrigaria a tela a
 * uma segunda ida ao servidor para saber o que tem dentro.
 */
export function create(db: Database, payload: unknown): NoteOnCatalog {
  const result = validateWorkspace(payload);
  if (!result.ok) throw validationFailed(result.errors);

  const workspace = insertWorkspace(db, result.value, nowIso());
  return listAll(db, workspace.id);
}

/** Renomeia e reescreve a descrição. Devolve o catálogo com a barra repintada. */
export function rename(db: Database, id: string, payload: unknown): NoteOnCatalog {
  if (!findWorkspace(db, id)) throw notFound('Workspace não encontrado.');

  const result = validateWorkspace(payload);
  if (!result.ok) throw validationFailed(result.errors);

  updateWorkspace(db, id, result.value, nowIso());
  return listAll(db, id);
}

/**
 * Apaga o workspace, e só quando ele está vazio.
 *
 * As duas recusas são regra de serviço, não conveniência de tela: o botão
 * desabilitado no catálogo é a primeira barreira, e esta é a que vale.
 *
 * - **Com NoteOn dentro:** apagar levaria cursos inteiros junto por um clique de
 *   organização. O autor move ou apaga os NoteOns primeiro, e aí a exclusão não
 *   destrói nada.
 * - **O último:** o catálogo precisa de uma casa. Sem nenhum workspace, um
 *   NoteOn novo não teria onde nascer.
 */
export function remove(db: Database, id: string): NoteOnCatalog {
  if (!findWorkspace(db, id)) throw notFound('Workspace não encontrado.');

  const inside = countNoteOnsIn(db, id);
  if (inside) {
    throw conflict(
      `Este workspace ainda guarda ${inside} NoteOn${inside === 1 ? '' : 's'}. Mova ou apague ${inside === 1 ? 'ele' : 'eles'} antes de apagar o workspace.`,
      'workspace_not_empty'
    );
  }

  if (countWorkspaces(db) <= 1) {
    throw conflict(
      'Este é o único workspace do NoteOn. Crie outro antes de apagar este.',
      'workspace_last_one'
    );
  }

  deleteWorkspace(db, id);
  return listAll(db);
}
