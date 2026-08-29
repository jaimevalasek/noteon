import { invalid, requiredText, valid } from './result.js';
import type { FieldError, ValidationResult } from './result.js';
import { HIGHLIGHT_COLORS, HIGHLIGHT_LEVELS, HIGHLIGHT_TIER_LEVELS } from '../types.js';
import type { HighlightColor, HighlightLevel, HighlightTier } from '../types.js';

/** Teto do rótulo: ele é etiqueta e precisa caber ao lado do nome (RULE-highlight-04). */
export const HIGHLIGHT_LABEL_MAX_LENGTH = 24;

export interface HighlightInput {
  highlight: HighlightLevel;
  /**
   * Rótulo próprio do NoteOn. **Ausente significa "fica como está"**, e vazio
   * significa "volta ao padrão do nível". São coisas diferentes: tratar ausente
   * como vazio apagaria o rótulo de quem só quis mudar o nível
   * (RULE-highlight-05).
   */
  highlightLabel?: string;
}

function isLevel(raw: unknown): raw is HighlightLevel {
  return HIGHLIGHT_LEVELS.includes(raw as HighlightLevel);
}

function isColor(raw: unknown): raw is HighlightColor {
  return HIGHLIGHT_COLORS.includes(raw as HighlightColor);
}

/**
 * O destaque de um NoteOn.
 *
 * O nível é obrigatório e conferido por presença antes de qualquer conversão:
 * `Number(null)` e `Number(undefined)` valem `0`, que é um nível válido, então
 * converter primeiro faria um corpo sem o campo desmarcar o NoteOn em silêncio
 * em vez de ser recusado (AC-highlight-03).
 *
 * A checagem vive aqui, e não num `CHECK` da tabela, porque `noteons` já existia
 * quando o destaque entrou e o `ALTER TABLE` do SQLite não acrescenta `CHECK` a
 * tabela existente.
 */
export function validateHighlight(raw: unknown): ValidationResult<HighlightInput> {
  const input = (raw ?? {}) as Record<string, unknown>;
  const errors: FieldError[] = [];
  const patch: Partial<HighlightInput> = {};

  if (!('highlight' in input) || typeof input.highlight !== 'number' || !isLevel(input.highlight)) {
    errors.push({ field: 'highlight', message: 'Escolha um dos níveis de destaque do NoteOn.' });
  } else {
    patch.highlight = input.highlight;
  }

  // Campo ausente fica como está, no mesmo desenho de `validateNodePatch`.
  if ('highlightLabel' in input) {
    const label = String(input.highlightLabel ?? '').trim();
    if (label.length > HIGHLIGHT_LABEL_MAX_LENGTH) {
      errors.push({
        field: 'highlightLabel',
        message: `O rótulo passa de ${HIGHLIGHT_LABEL_MAX_LENGTH} caracteres.`
      });
    } else {
      patch.highlightLabel = label;
    }
  }

  if (errors.length) return invalid(errors);
  return valid(patch as HighlightInput);
}

/**
 * Os níveis de destaque, todos de uma vez.
 *
 * A lista inteira é validada antes de qualquer escrita e gravada numa transação
 * só: gravar nível a nível deixava o primeiro no disco quando o segundo era
 * recusado, e a tela dizia que nada tinha gravado (AC-highlight-14). É o mesmo
 * desenho que `validateOutline` já usa para a estrutura.
 *
 * O erro nomeia o índice na lista enviada (`tiers.{index}.label`), como as
 * linhas da estrutura fazem, para o formulário pintar o campo certo.
 */
export function validateHighlightTiers(raw: unknown): ValidationResult<HighlightTier[]> {
  const list = Array.isArray(raw) ? raw : [];
  const errors: FieldError[] = [];
  const parsed: HighlightTier[] = [];
  const seen = new Set<number>();

  if (list.length !== HIGHLIGHT_TIER_LEVELS.length) {
    return invalid([
      {
        field: 'tiers',
        message: `Mande os ${HIGHLIGHT_TIER_LEVELS.length} níveis de destaque de uma vez.`
      }
    ]);
  }

  list.forEach((entry, index) => {
    const item = (entry ?? {}) as Record<string, unknown>;

    const level = Number(item.level);
    if (!HIGHLIGHT_TIER_LEVELS.includes(level as (typeof HIGHLIGHT_TIER_LEVELS)[number])) {
      errors.push({ field: `tiers.${index}.level`, message: 'Este nível de destaque não existe.' });
      return;
    }
    if (seen.has(level)) {
      errors.push({ field: `tiers.${index}.level`, message: 'Este nível veio repetido.' });
      return;
    }
    seen.add(level);

    const label = requiredText(
      item.label,
      `tiers.${index}.label`,
      HIGHLIGHT_LABEL_MAX_LENGTH,
      'Dê um nome a este nível de destaque.'
    );
    if ('error' in label) {
      errors.push(label.error);
      return;
    }

    if (!isColor(item.color)) {
      errors.push({ field: `tiers.${index}.color`, message: 'Escolha uma das cores do NoteOn.' });
      return;
    }

    parsed.push({
      level: level as (typeof HIGHLIGHT_TIER_LEVELS)[number],
      label: label.value,
      color: item.color
    });
  });

  if (errors.length) return invalid(errors);
  return valid(parsed);
}
