import type { Database } from '../db/database.js';
import { notFound, validationFailed } from '../http/errors.js';
import { validateNodePatch, validateOutline } from '../../../shared/validation/outline.js';
import { applyLevelStyles } from '../../../shared/validation/lineStyle.js';
import {
  findNode,
  listOutline,
  replaceOutline as replaceOutlineRows,
  setNodesChecked,
  updateNode
} from '../repositories/outlineRepository.js';
import { subtreeIds } from '../../../shared/checkTree.js';
import { findNoteOn, touchNoteOn } from '../repositories/noteonRepository.js';
import { getNoteOnWithOutline } from './noteonService.js';
import type { NoteOnWithOutline } from './noteonService.js';

const nowIso = () => new Date().toISOString();

function requireNoteOn(db: Database, noteonId: string): void {
  if (!findNoteOn(db, noteonId)) throw notFound('NoteOn não encontrado.');
}

/**
 * Reescreve a estrutura inteira numa transação: criar, remover, avançar, recuar
 * e mover são ações discretas e cabem na reescrita completa. A validação roda
 * antes da transação, então estrutura inválida não chega a escrever nada.
 *
 * A derivação de estilo por nível roda aqui, e não no cliente: mudar o nível de
 * uma linha é uma ação estrutural, e o estilo dela acompanha o nível enquanto o
 * autor não tiver escolhido um à mão (RULE-noteon-05).
 *
 * É idempotente: mandar a mesma lista duas vezes devolve o mesmo resultado.
 */
export function replaceOutline(
  db: Database,
  noteonId: string,
  payload: unknown
): NoteOnWithOutline {
  requireNoteOn(db, noteonId);

  const body = (payload ?? {}) as Record<string, unknown>;
  const result = validateOutline(body.nodes);
  if (!result.ok) throw validationFailed(result.errors);

  const nodes = applyLevelStyles(result.value);

  return db.transaction(() => {
    replaceOutlineRows(db, noteonId, nodes);
    touchNoteOn(db, noteonId, nowIso());
    return getNoteOnWithOutline(db, noteonId);
  })();
}

/**
 * Grava uma linha só. Sem gravar a lista inteira: com o teto de 300 linhas,
 * reescrever tudo a cada tecla derrubaria a digitação.
 *
 * O envio carrega duas coisas que o servidor trata separado:
 *
 * - **conteúdo** (título, estilo, descrição, mídia) é edição do curso, grava na
 *   linha e traz o NoteOn ao topo do catálogo;
 * - **marcação** vale para a subárvore com raiz nesta linha e escreve numa
 *   gravação só (RULE-check-03). Ela **não** toca `updated_at`: acompanhar um
 *   curso não pode reordenar o catálogo por baixo do destaque que o autor
 *   configurou (RULE-check-02), pelo mesmo motivo já declarado em
 *   `updateHighlight`.
 *
 * Para uma folha a subárvore é ela mesma, então marcar a linha e marcar o
 * Módulo entram exatamente pelo mesmo caminho.
 */
export function patchNode(
  db: Database,
  noteonId: string,
  nodeId: string,
  payload: unknown
): NoteOnWithOutline {
  requireNoteOn(db, noteonId);
  if (!findNode(db, noteonId, nodeId)) throw notFound('Linha não encontrada neste NoteOn.');

  const result = validateNodePatch(payload);
  if (!result.ok) throw validationFailed(result.errors);

  const { checked, ...content } = result.value;

  return db.transaction(() => {
    if (Object.keys(content).length) {
      updateNode(db, nodeId, content);
      touchNoteOn(db, noteonId, nowIso());
    }

    if (checked !== undefined) {
      // A lista ordenada é a árvore: os descendentes desta linha são o trecho
      // contíguo seguinte com nível maior.
      const nodes = listOutline(db, noteonId);
      const index = nodes.findIndex((node) => node.id === nodeId);
      if (index >= 0) setNodesChecked(db, subtreeIds(nodes, index), checked);
    }

    return getNoteOnWithOutline(db, noteonId);
  })();
}
