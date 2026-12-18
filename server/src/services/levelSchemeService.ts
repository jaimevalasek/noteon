import type { Database } from '../db/database.js';
import { conflict, notFound, validationFailed } from '../http/errors.js';
import { validateLevelScheme } from '../../../shared/validation/levelScheme.js';
import {
  countNoteOnsUsing,
  countSchemes,
  deleteScheme,
  findScheme,
  insertScheme,
  listSchemes,
  updateScheme
} from '../repositories/levelSchemeRepository.js';
import type { LevelSchemeSummary } from '../../../shared/types.js';

const nowIso = () => new Date().toISOString();

export { listSchemes };

export interface LevelSchemeList {
  schemes: LevelSchemeSummary[];
}

/**
 * As três rotas devolvem a lista inteira já recontada, e não só o vocabulário
 * tocado: criar muda o popover, renomear muda a etiqueta de todo NoteOn que o
 * usa, e apagar muda a contagem que decide os botões. Devolver um só obrigaria a
 * tela a adivinhar o que repintar — mesma disciplina de `workspaceService`.
 */
function list(db: Database): LevelSchemeList {
  return { schemes: listSchemes(db) };
}

export function create(db: Database, payload: unknown): LevelSchemeList {
  const result = validateLevelScheme(payload);
  if (!result.ok) throw validationFailed(result.errors);

  insertScheme(db, result.value, nowIso());
  return list(db);
}

/**
 * Renomeia os três níveis. A mudança alcança todo NoteOn que aponta para este
 * vocabulário, porque o NoteOn guarda o id e o nome é lido por referência.
 */
export function rename(db: Database, id: string, payload: unknown): LevelSchemeList {
  if (!findScheme(db, id)) throw notFound('Vocabulário não encontrado.');

  const result = validateLevelScheme(payload);
  if (!result.ok) throw validationFailed(result.errors);

  updateScheme(db, id, result.value, nowIso());
  return list(db);
}

/**
 * Apaga o vocabulário, e só quando nenhum NoteOn o usa.
 *
 * As duas recusas são regra de serviço, não conveniência de tela: o botão
 * desabilitado no formulário é a primeira barreira, e esta é a que vale.
 *
 * - **Em uso:** apagar deixaria a estrutura daqueles NoteOns sem nome de nível.
 *   O autor troca o vocabulário deles primeiro, e aí a exclusão não quebra nada.
 * - **O último:** a estrutura precisa de alguma palavra para o nível 0. Sem
 *   nenhum vocabulário, um NoteOn novo nasceria sem etiqueta.
 */
export function remove(db: Database, id: string): LevelSchemeList {
  if (!findScheme(db, id)) throw notFound('Vocabulário não encontrado.');

  const inUse = countNoteOnsUsing(db, id);
  if (inUse) {
    throw conflict(
      `Este vocabulário está em uso por ${inUse} NoteOn${inUse === 1 ? '' : 's'}. Troque o vocabulário ${inUse === 1 ? 'dele' : 'deles'} antes de apagar este.`,
      'level_scheme_in_use'
    );
  }

  if (countSchemes(db) <= 1) {
    throw conflict(
      'Este é o único vocabulário do NoteOn. Crie outro antes de apagar este.',
      'level_scheme_last_one'
    );
  }

  deleteScheme(db, id);
  return list(db);
}
