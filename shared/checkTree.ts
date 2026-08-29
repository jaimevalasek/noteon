import type { OutlineNode } from './types.js';

/**
 * A subárvore e a contagem do modo Check, numa definição só.
 *
 * Este módulo mora em `shared/` porque os dois hosts precisam da mesma resposta:
 * o servidor resolve a subárvore da cascata e o progresso do catálogo, e a tela
 * pinta a caixa e o contador do cabeçalho. Duas implementações fariam o
 * cabeçalho dizer "3 de 4" e o card do catálogo dizer "3 de 5".
 *
 * Tudo aqui é puro e genérico sobre o mínimo que precisa ler da linha, como
 * `applyLevelStyles` já é sobre o dele: nenhuma função importa de `src/`.
 */

/** O que a caixa de uma linha mostra. Não existe quarto estado. */
export type CheckState = 'checked' | 'partial' | 'empty';

/** O mínimo que a subárvore, a marcação e a contagem leem de uma linha. */
export type CheckNode = Pick<
  OutlineNode,
  'id' | 'title' | 'depth' | 'description' | 'mediaUrl' | 'checked'
>;

/** Fim da subárvore: a linha e todas as seguintes mais fundas que ela. */
export function subtreeEnd<T extends { depth: number }>(nodes: T[], index: number): number {
  let end = index + 1;
  while (end < nodes.length && nodes[end].depth > nodes[index].depth) end += 1;
  return end;
}

/**
 * Os ids da linha e de tudo abaixo dela, na ordem de leitura. É o alvo da
 * cascata: marcar ou desmarcar uma linha aplica o mesmo estado à subárvore
 * inteira, numa gravação só (RULE-check-03).
 */
export function subtreeIds<T extends { id: string; depth: number }>(
  nodes: T[],
  index: number
): string[] {
  return nodes.slice(index, subtreeEnd(nodes, index)).map((node) => node.id);
}

/**
 * Linha de trabalho: sem nenhuma linha abaixo dela **e** com algum conteúdo.
 *
 * A linha em branco que o autor acabou de criar não é trabalho — contá-la faria
 * nenhum curso chegar ao fim (RULE-check-14). A linha com descendentes também
 * não é: ela é o resultado do que está abaixo, e somá-la faria o progresso
 * saltar sozinho quando a última folha fechasse (RULE-check-04).
 */
export function isWorkLeaf<T extends CheckNode>(nodes: T[], index: number): boolean {
  if (subtreeEnd(nodes, index) > index + 1) return false;
  const node = nodes[index];
  return Boolean(node.title.trim() || node.description.trim() || node.mediaUrl.trim());
}

/** Existe alguma linha de trabalho abaixo desta. É o que lhe dá caixa. */
export function hasWorkLeafBelow<T extends CheckNode>(nodes: T[], index: number): boolean {
  const end = subtreeEnd(nodes, index);
  for (let cursor = index + 1; cursor < end; cursor += 1) {
    if (isWorkLeaf(nodes, cursor)) return true;
  }
  return false;
}

export interface CheckProgress {
  /** Linhas de trabalho marcadas. */
  done: number;
  /** Linhas de trabalho no NoteOn. */
  total: number;
}

/** Quanto do NoteOn já foi marcado, contando só linha de trabalho. */
export function checkProgress<T extends CheckNode>(nodes: T[]): CheckProgress {
  let done = 0;
  let total = 0;
  nodes.forEach((node, index) => {
    if (!isWorkLeaf(nodes, index)) return;
    total += 1;
    if (node.checked) done += 1;
  });
  return { done, total };
}
