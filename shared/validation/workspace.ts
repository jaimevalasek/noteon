import { invalid, requiredText, valid } from './result.js';
import type { FieldError, ValidationResult } from './result.js';

/** Teto do nome: ele é aba na barra do catálogo e precisa caber ao lado das irmãs. */
export const WORKSPACE_TITLE_MAX_LENGTH = 60;
/** Teto da descrição: uma linha de critério, não um texto de apresentação. */
export const WORKSPACE_DESCRIPTION_MAX_LENGTH = 280;

export interface WorkspaceInput {
  title: string;
  description: string;
}

/**
 * Nome e descrição do workspace. A rota chama isto antes de escrever: nome vazio
 * ou acima do teto não chega ao banco.
 *
 * A descrição é opcional de propósito — o workspace nasce útil só com o nome, e
 * exigir o texto na criação empurraria o autor a escrever qualquer coisa para
 * passar do formulário. Ela continua sendo o que distingue um workspace de uma
 * categoria, e por isso o formulário a oferece nos dois modos, criar e editar
 * (paridade de campos entre criação e edição).
 */
export function validateWorkspace(raw: unknown): ValidationResult<WorkspaceInput> {
  const input = (raw ?? {}) as Record<string, unknown>;
  const errors: FieldError[] = [];

  const title = requiredText(
    input.title,
    'title',
    WORKSPACE_TITLE_MAX_LENGTH,
    'Dê um nome ao workspace.'
  );
  if ('error' in title) errors.push(title.error);

  const description = String(input.description ?? '').trim();
  if (description.length > WORKSPACE_DESCRIPTION_MAX_LENGTH) {
    errors.push({
      field: 'description',
      message: `A descrição passa de ${WORKSPACE_DESCRIPTION_MAX_LENGTH} caracteres.`
    });
  }

  if (errors.length) return invalid(errors);
  return valid({ title: (title as { value: string }).value, description });
}

/**
 * O workspace de destino ao mover um NoteOn. Conferido por presença antes de
 * qualquer conversão, no mesmo desenho de `validateViewMode`: corpo sem o campo
 * é recusado, e não tratado como "volta ao padrão".
 */
export function validateWorkspaceTarget(raw: unknown): ValidationResult<{ workspaceId: string }> {
  const input = (raw ?? {}) as Record<string, unknown>;
  const workspaceId = typeof input.workspaceId === 'string' ? input.workspaceId.trim() : '';
  if (!workspaceId) {
    return invalid([{ field: 'workspaceId', message: 'Escolha o workspace de destino.' }]);
  }
  return valid({ workspaceId });
}
