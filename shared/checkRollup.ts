import { checkProgress, hasWorkLeafBelow, isWorkLeaf, subtreeEnd } from './checkTree.js';
import type { CheckNode, CheckState } from './checkTree.js';

/**
 * O que cada linha mostra no modo Check, uma entrada por linha e na mesma ordem
 * da lista. `null` onde não há caixa.
 *
 * Este módulo só **lê**. A linha com descendentes mostra a agregação das folhas
 * de trabalho abaixo dela, e o valor guardado nela fica intocado esperando ela
 * voltar a ser folha (RULE-check-01): é isso que faz a folha marcada que ganha
 * uma filha não perder a marcação, e recuar a filha devolvê-la (BR-check-16,
 * BR-check-17).
 */
export function checkStates<T extends CheckNode>(nodes: T[]): (CheckState | null)[] {
  return nodes.map((node, index) => {
    // Folha de trabalho: ela mostra o que guardou.
    if (isWorkLeaf(nodes, index)) return node.checked ? 'checked' : 'empty';

    // Sem nenhum trabalho abaixo não há o que agregar, e uma caixa aqui não
    // teria como sair de vazia: linha sem caixa (RULE-check-14).
    if (!hasWorkLeafBelow(nodes, index)) return null;

    const below = nodes.slice(index + 1, subtreeEnd(nodes, index));
    const { done, total } = checkProgress(below);
    if (done === 0) return 'empty';
    return done === total ? 'checked' : 'partial';
  });
}

/**
 * Quantas linhas marcadas vão junto se esta for desmarcada — só o que está
 * **abaixo** dela. É o número que decide a confirmação (RULE-check-07) e o que
 * o modal nomeia.
 */
export function markedBelow<T extends CheckNode>(nodes: T[], index: number): number {
  return checkProgress(nodes.slice(index + 1, subtreeEnd(nodes, index))).done;
}

/** Quantas linhas de trabalho existem abaixo desta, marcadas ou não. */
export function workBelow<T extends CheckNode>(nodes: T[], index: number): number {
  return checkProgress(nodes.slice(index + 1, subtreeEnd(nodes, index))).total;
}
