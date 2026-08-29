import { invalid, requiredText, valid } from './result.js';
import type { FieldError, ValidationResult } from './result.js';

export const NOTEON_TITLE_MAX_LENGTH = 120;

export interface NoteOnInput {
  title: string;
  coverPath: string;
}

/** URL de mídia na web. A mesma regra vale para a capa e para o link da linha. */
export function isWebUrl(raw: string): boolean {
  return /^https?:\/\//i.test(raw.trim());
}

/**
 * Caminho absoluto de máquina em qualquer um dos formatos que chegam até aqui:
 * POSIX (`/home/...`), unidade do Windows (`C:\...`) e UNC (`\\servidor\...`).
 */
function isAbsolutePath(raw: string): boolean {
  return /^([/\\]|[A-Za-z]:[/\\])/.test(raw);
}

/**
 * Origem aceita para capa e mídia (RULE-noteon-08): URL `http(s)` ou caminho
 * relativo dentro da pasta de mídia do app. Caminho absoluto de máquina e
 * travessia por `..` são recusados antes de qualquer escrita.
 */
export function isMediaOrigin(raw: string): boolean {
  const value = raw.trim();
  if (!value) return false;
  if (isWebUrl(value)) {
    try {
      new URL(value);
      return true;
    } catch {
      return false;
    }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return false;
  if (isAbsolutePath(value)) return false;
  return !value.split(/[/\\]/).includes('..');
}

export const MEDIA_ORIGIN_MESSAGE =
  'Use um arquivo da pasta de mídia do app ou um endereço começando com http:// ou https://.';

/**
 * Nome do NoteOn e capa opcional. A rota chama isto antes de escrever: nome
 * vazio ou acima do teto e capa de origem inválida não chegam ao banco.
 */
export function validateNoteOn(raw: unknown): ValidationResult<NoteOnInput> {
  const input = (raw ?? {}) as Record<string, unknown>;
  const errors: FieldError[] = [];

  const title = requiredText(
    input.title,
    'title',
    NOTEON_TITLE_MAX_LENGTH,
    'Dê um nome ao NoteOn.'
  );
  if ('error' in title) errors.push(title.error);

  const coverPath = String(input.coverPath ?? '').trim();
  if (coverPath && !isMediaOrigin(coverPath)) {
    errors.push({ field: 'coverPath', message: MEDIA_ORIGIN_MESSAGE });
  }

  if (errors.length) return invalid(errors);
  return valid({ title: (title as { value: string }).value, coverPath });
}
