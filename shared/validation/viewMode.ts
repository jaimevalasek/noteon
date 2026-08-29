import { invalid, valid } from './result.js';
import type { FieldError, ValidationResult } from './result.js';
import { VIEW_MODES } from '../types.js';
import type { ViewMode } from '../types.js';

export interface ViewModeInput {
  viewMode: ViewMode;
}

function isViewMode(raw: unknown): raw is ViewMode {
  return VIEW_MODES.includes(raw as ViewMode);
}

/**
 * O modo de leitura do NoteOn.
 *
 * Obrigatório e conferido por presença antes de qualquer conversão, no mesmo
 * desenho de `validateHighlight`: corpo sem o campo é recusado, e não tratado
 * como "volta ao padrão".
 *
 * A checagem vive aqui, e não num `CHECK` da tabela, porque `noteons` já existia
 * quando o modo entrou e o `ALTER TABLE` do SQLite não acrescenta `CHECK` a
 * tabela existente.
 */
export function validateViewMode(raw: unknown): ValidationResult<ViewModeInput> {
  const input = (raw ?? {}) as Record<string, unknown>;
  const errors: FieldError[] = [];

  if (!('viewMode' in input) || !isViewMode(input.viewMode)) {
    errors.push({ field: 'viewMode', message: 'Escolha um dos modos de leitura do NoteOn.' });
  }

  if (errors.length) return invalid(errors);
  return valid({ viewMode: input.viewMode as ViewMode });
}
