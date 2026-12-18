import { invalid, requiredText, valid } from './result.js';
import type { FieldError, ValidationResult } from './result.js';
import { LEVEL_COUNT } from '../types.js';
import type { LevelNames } from '../types.js';

/**
 * Teto do nome do nível, medido e não estimado.
 *
 * Ele é etiqueta em caixa alta numa coluna de largura fixa. Em `--font-dados` a
 * 10px com `letter-spacing: 0.14em` cada caractere ocupa 7,4px, e a etiqueta
 * ainda gasta 16px com o respiro e a seta do popover: 10 caracteres dão 90px e
 * cabem nos 96px da coluna. O teto é o que impede um nome de quebrar no meio da
 * palavra na estrutura de quem o escreveu.
 */
export const LEVEL_NAME_MAX_LENGTH = 10;

export interface LevelSchemeInput {
  names: LevelNames;
}

/**
 * Os três nomes de um vocabulário, validados de uma vez.
 *
 * Vêm juntos de propósito: um vocabulário pela metade deixaria a estrutura
 * dizendo `Capítulo → Item → Subitem`, que é exatamente o que ele existe para
 * evitar. O erro nomeia o índice do nível (`names.{index}`), como
 * `validateHighlightTiers` faz com os níveis de destaque, para o formulário
 * pintar o campo certo em vez de adivinhar.
 */
export function validateLevelScheme(raw: unknown): ValidationResult<LevelSchemeInput> {
  const input = (raw ?? {}) as Record<string, unknown>;
  const list = Array.isArray(input.names) ? input.names : [];

  if (list.length !== LEVEL_COUNT) {
    return invalid([
      { field: 'names', message: `Dê um nome a cada um dos ${LEVEL_COUNT} níveis.` }
    ]);
  }

  const errors: FieldError[] = [];
  const parsed: string[] = [];

  list.forEach((entry, index) => {
    const name = requiredText(
      entry,
      `names.${index}`,
      LEVEL_NAME_MAX_LENGTH,
      'Dê um nome a este nível.'
    );
    if ('error' in name) errors.push(name.error);
    else parsed.push(name.value);
  });

  if (errors.length) return invalid(errors);

  // Três nomes iguais não distinguem nível nenhum na tela: o recuo diria uma
  // coisa e a etiqueta repetiria a mesma palavra em todos os níveis.
  const distinct = new Set(parsed.map((name) => name.toLocaleLowerCase('pt-BR')));
  if (distinct.size !== parsed.length) {
    return invalid([
      { field: 'names.0', message: 'Os três níveis precisam de nomes diferentes entre si.' }
    ]);
  }

  return valid({ names: parsed as LevelNames });
}

/**
 * O vocabulário escolhido para um NoteOn. Conferido por presença antes de
 * qualquer conversão, no mesmo desenho de `validateWorkspaceTarget`: corpo sem o
 * campo é recusado, e não tratado como "volta ao padrão".
 */
export function validateLevelSchemeTarget(
  raw: unknown
): ValidationResult<{ levelSchemeId: string }> {
  const input = (raw ?? {}) as Record<string, unknown>;
  const levelSchemeId = typeof input.levelSchemeId === 'string' ? input.levelSchemeId.trim() : '';
  if (!levelSchemeId) {
    return invalid([{ field: 'levelSchemeId', message: 'Escolha o vocabulário dos níveis.' }]);
  }
  return valid({ levelSchemeId });
}
