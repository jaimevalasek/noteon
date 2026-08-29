import { invalid, valid } from './result.js';
import type { FieldError, ValidationResult } from './result.js';
import { isMediaOrigin, MEDIA_ORIGIN_MESSAGE } from './noteon.js';
import { LINE_STYLES } from '../types.js';
import type { LineStyle, OutlineNode } from '../types.js';

/** Profundidade máxima, contada de zero: 0 Módulo, 1 Item, 2 Subitem. */
export const OUTLINE_MAX_DEPTH = 2;
/** Teto de linhas por NoteOn (RULE-noteon-09). */
export const OUTLINE_MAX_NODES = 300;
export const NODE_TITLE_MAX_LENGTH = 200;
export const NODE_DESCRIPTION_MAX_LENGTH = 2000;

/**
 * A linha como a reescrita estrutural a recebe. `checked` fica de fora junto com
 * `position`, e isso é a sustentação de RULE-check-12: `validateOutline` não
 * consegue montar uma marcação, o `UPDATE` de `replaceOutline` continua sem a
 * coluna e a linha nova cai no `DEFAULT 0`. Criar, remover, avançar, recuar e
 * mover preservam a marcação por construção, não por cuidado.
 */
export type OutlineNodeInput = Omit<OutlineNode, 'position' | 'checked'>;

/** Campos de conteúdo que o `PATCH` de uma linha aceita. */
export type NodeContentPatch = Partial<
  Pick<OutlineNode, 'title' | 'style' | 'styleLocked' | 'description' | 'mediaUrl'>
>;

/**
 * Tudo que o `PATCH` de uma linha aceita. A marcação entra pelo mesmo caminho
 * por linha que já grava título, descrição e mídia, mas é separada do conteúdo
 * no tipo: só o conteúdo atualiza a data do NoteOn (RULE-check-02).
 */
export type NodePatchInput = NodeContentPatch & Partial<Pick<OutlineNode, 'checked'>>;

function isLineStyle(raw: unknown): raw is LineStyle {
  return LINE_STYLES.includes(raw as LineStyle);
}

/**
 * A mesma checagem serve à lista inteira e ao `PATCH` de uma linha só. `line`
 * nomeia a linha quando a checagem roda dentro da lista, e é `null` quando o
 * alvo já é uma linha só — aí o erro volta no campo, sem número.
 */
type LineRef = number | null;

const at = (line: LineRef, inList: string, alone: string) => (line === null ? alone : inList);

function checkTitle(raw: unknown, field: string, line: LineRef): string | FieldError {
  const title = String(raw ?? '').trim();
  if (title.length > NODE_TITLE_MAX_LENGTH) {
    return {
      field,
      message: at(
        line,
        `A linha ${line} passa de ${NODE_TITLE_MAX_LENGTH} caracteres no título.`,
        `O título passa de ${NODE_TITLE_MAX_LENGTH} caracteres.`
      )
    };
  }
  return title;
}

function checkDescription(raw: unknown, field: string, line: LineRef): string | FieldError {
  const description = String(raw ?? '');
  if (description.length > NODE_DESCRIPTION_MAX_LENGTH) {
    return {
      field,
      message: at(
        line,
        `A descrição da linha ${line} passa de ${NODE_DESCRIPTION_MAX_LENGTH} caracteres.`,
        `A descrição passa de ${NODE_DESCRIPTION_MAX_LENGTH} caracteres.`
      )
    };
  }
  return description;
}

function checkMediaUrl(raw: unknown, field: string, line: LineRef): string | FieldError {
  const mediaUrl = String(raw ?? '').trim();
  if (mediaUrl && !isMediaOrigin(mediaUrl)) {
    return {
      field,
      message: at(
        line,
        `O link da linha ${line} não vale. ${MEDIA_ORIGIN_MESSAGE}`,
        `O link não vale. ${MEDIA_ORIGIN_MESSAGE}`
      )
    };
  }
  return mediaUrl;
}

/**
 * A estrutura inteira do NoteOn. A gaveta de edição some: a página manda a lista
 * completa e o registro reescreve tudo, com a posição vindo do índice do envio.
 *
 * A árvore mora na própria lista: `depth` diz o nível e o pai é a linha anterior
 * mais próxima com nível menor. Por isso a lista só é válida quando começa no
 * nível 0 e nenhuma linha desce mais de um nível por vez — um salto de 0 para 2
 * descreveria um filho sem pai (RULE-noteon-01, RULE-noteon-02, RULE-noteon-03).
 */
export function validateOutline(raw: unknown): ValidationResult<OutlineNodeInput[]> {
  const list = Array.isArray(raw) ? raw : [];
  const errors: FieldError[] = [];
  const parsed: OutlineNodeInput[] = [];

  if (list.length > OUTLINE_MAX_NODES) {
    return invalid([
      {
        field: 'nodes',
        message: `Um NoteOn comporta até ${OUTLINE_MAX_NODES} linhas. Esta estrutura tem ${list.length}.`
      }
    ]);
  }

  list.forEach((entry, index) => {
    const item = (entry ?? {}) as Record<string, unknown>;
    const line = index + 1;

    const depth = Number(item.depth ?? 0);
    if (!Number.isInteger(depth) || depth < 0 || depth > OUTLINE_MAX_DEPTH) {
      errors.push({
        field: `nodes.${index}.depth`,
        message: `A linha ${line} está fora dos ${OUTLINE_MAX_DEPTH + 1} níveis do NoteOn.`
      });
      return;
    }

    // `-1` para a lista vazia faz a primeira linha cair na mesma regra das
    // outras: ela só pode nascer no nível 0.
    const previousDepth = parsed.length ? parsed[parsed.length - 1].depth : -1;
    if (depth > previousDepth + 1) {
      errors.push({
        field: `nodes.${index}.depth`,
        message:
          previousDepth < 0
            ? 'A primeira linha do NoteOn tem de ser um Módulo.'
            : `A linha ${line} desce mais de um nível de uma vez e ficaria sem linha-mãe.`
      });
      return;
    }

    const title = checkTitle(item.title, `nodes.${index}.title`, line);
    if (typeof title !== 'string') {
      errors.push(title);
      return;
    }

    const description = checkDescription(item.description, `nodes.${index}.description`, line);
    if (typeof description !== 'string') {
      errors.push(description);
      return;
    }

    const mediaUrl = checkMediaUrl(item.mediaUrl, `nodes.${index}.mediaUrl`, line);
    if (typeof mediaUrl !== 'string') {
      errors.push(mediaUrl);
      return;
    }

    const rawStyle = item.style ?? 'text';
    if (!isLineStyle(rawStyle)) {
      errors.push({
        field: `nodes.${index}.style`,
        message: `A linha ${line} pede um estilo que não existe.`
      });
      return;
    }

    parsed.push({
      // Id de rascunho do cliente nunca vira chave primária: o registro reconhece
      // por ele uma linha que já existe e cunha id novo para as demais.
      id: typeof item.id === 'string' && item.id ? item.id : '',
      title,
      depth,
      style: rawStyle,
      styleLocked: Boolean(item.styleLocked),
      description,
      mediaUrl
    });
  });

  if (errors.length) return invalid(errors);
  return valid(parsed);
}

/**
 * Conteúdo de uma linha só. Campo ausente fica como está — o `PATCH` da
 * digitação manda um campo por vez, não a linha inteira.
 */
export function validateNodePatch(raw: unknown): ValidationResult<NodePatchInput> {
  const input = (raw ?? {}) as Record<string, unknown>;
  const errors: FieldError[] = [];
  const patch: NodePatchInput = {};

  if ('title' in input) {
    const title = checkTitle(input.title, 'title', null);
    if (typeof title === 'string') patch.title = title;
    else errors.push(title);
  }

  if ('description' in input) {
    const description = checkDescription(input.description, 'description', null);
    if (typeof description === 'string') patch.description = description;
    else errors.push(description);
  }

  if ('mediaUrl' in input) {
    const mediaUrl = checkMediaUrl(input.mediaUrl, 'mediaUrl', null);
    if (typeof mediaUrl === 'string') patch.mediaUrl = mediaUrl;
    else errors.push(mediaUrl);
  }

  if ('style' in input) {
    if (isLineStyle(input.style)) patch.style = input.style;
    else errors.push({ field: 'style', message: 'Escolha um dos estilos do NoteOn.' });
  }

  if ('styleLocked' in input) patch.styleLocked = Boolean(input.styleLocked);

  // Marcação da linha, coagida como `styleLocked`: o valor vale para a subárvore
  // com raiz nela, e quem resolve essa subárvore é o servidor (RULE-check-03).
  if ('checked' in input) patch.checked = Boolean(input.checked);

  if (errors.length) return invalid(errors);
  return valid(patch);
}
