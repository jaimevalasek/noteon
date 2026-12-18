import { OUTLINE_MAX_DEPTH } from '../../../shared/validation/outline';
import { subtreeEnd } from '../../../shared/checkTree';
import type { OutlineNode } from '../../../shared/types';

/**
 * A árvore mora na lista plana: os filhos de uma linha são o trecho contíguo
 * seguinte com nível maior. Todas as funções aqui são puras e devolvem uma
 * lista nova — a linha memoizada só re-renderiza se o objeto dela mudou.
 *
 * `subtreeEnd` vem de `shared/checkTree.ts` e é reexportado daqui: a subárvore
 * da ação estrutural, da cascata do modo Check e da agregação é uma definição
 * só, nos dois hosts.
 */
export { subtreeEnd };

/** Começo do irmão anterior, ou `-1` quando esta linha é a primeira filha. */
export function previousSiblingStart(nodes: OutlineNode[], index: number): number {
  let cursor = index - 1;
  while (cursor >= 0 && nodes[cursor].depth > nodes[index].depth) cursor -= 1;
  return cursor >= 0 && nodes[cursor].depth === nodes[index].depth ? cursor : -1;
}

/** Quantas linhas descem junto se esta for removida. */
export function descendantCount(nodes: OutlineNode[], index: number): number {
  return subtreeEnd(nodes, index) - index - 1;
}

/**
 * Numeração de leitura da estrutura, uma entrada por linha e na mesma ordem.
 *
 * O Módulo é a seção: os Itens contam de 1 dentro de cada Módulo, e os Subitens
 * contam dentro do Item a que pertencem, como `1.2`. Linha órfã que apareça
 * antes de qualquer mãe conta como se a mãe fosse a de número 1 — a árvore já
 * é normalizada antes de gravar, então isto é só rede de segurança.
 */
export function outlineNumbers(nodes: OutlineNode[]): string[] {
  const counters = [0, 0, 0];
  return nodes.map((node) => {
    const depth = Math.max(0, Math.min(node.depth, OUTLINE_MAX_DEPTH));
    counters[depth] += 1;
    for (let deeper = depth + 1; deeper < counters.length; deeper += 1) counters[deeper] = 0;

    if (depth === 0) return String(counters[0]);
    if (depth === 1) return String(counters[1]);
    return `${Math.max(counters[1], 1)}.${counters[2]}`;
  });
}

/**
 * Deixa a lista sempre legível como árvore: primeira linha no nível 0 e nenhuma
 * linha mais de um nível abaixo da anterior — a mesma regra que o servidor
 * aplica antes de gravar. Vale como rede de segurança depois de remover;
 * avançar, recuar e mover já cuidam da subárvore inteira.
 */
export function normalizeDepths(nodes: OutlineNode[]): OutlineNode[] {
  let previous = -1;
  return nodes.map((node) => {
    const depth = Math.max(0, Math.min(node.depth, previous + 1, OUTLINE_MAX_DEPTH));
    previous = depth;
    return depth === node.depth ? node : { ...node, depth };
  });
}

/**
 * Avançar ou recuar leva a subárvore junto: quem era filho continua filho.
 * Normalizar sozinho não daria isso — o limite `anterior + 1` é teto, não
 * igualdade, então um filho ficaria parado e viraria irmão da própria mãe.
 */
export function shiftDepth(nodes: OutlineNode[], index: number, delta: 1 | -1): OutlineNode[] {
  const end = subtreeEnd(nodes, index);
  return normalizeDepths(
    nodes.map((node, i) => (i >= index && i < end ? { ...node, depth: node.depth + delta } : node))
  );
}

/** Subir e descer movem a linha com os filhos, trocando de lugar com o irmão. */
export function moveNode(nodes: OutlineNode[], index: number, delta: 1 | -1): OutlineNode[] {
  const end = subtreeEnd(nodes, index);
  if (delta === 1) {
    const nextEnd = subtreeEnd(nodes, end);
    return normalizeDepths([
      ...nodes.slice(0, index),
      ...nodes.slice(end, nextEnd),
      ...nodes.slice(index, end),
      ...nodes.slice(nextEnd)
    ]);
  }
  const start = previousSiblingStart(nodes, index);
  return normalizeDepths([
    ...nodes.slice(0, start),
    ...nodes.slice(index, end),
    ...nodes.slice(start, index),
    ...nodes.slice(end)
  ]);
}

/**
 * Remover leva a subárvore inteira (AC-noteon-12): apagar um Módulo e ver as
 * aulas subirem para o topo da estrutura não é o resultado que o autor pediu.
 */
export function removeSubtree(nodes: OutlineNode[], index: number): OutlineNode[] {
  const end = subtreeEnd(nodes, index);
  return normalizeDepths([...nodes.slice(0, index), ...nodes.slice(end)]);
}

/** A linha nova nasce irmã da última escrita, no mesmo nível. */
export function insertAfterSubtree(
  nodes: OutlineNode[],
  index: number,
  node: OutlineNode
): OutlineNode[] {
  const end = subtreeEnd(nodes, index);
  return [...nodes.slice(0, end), node, ...nodes.slice(end)];
}

/**
 * A estrutura que o autor montou, `next`, com o que chegou depois que ele a viu.
 *
 * A ordem e os níveis são os de `next`; o conteúdo de cada linha é o de `latest`,
 * que pode ser mais novo. Linha de `latest` fora de `seen` foi criada enquanto o
 * autor mexia nas outras: ela não estava na tela para ser removida, então entra
 * no lugar que ocupa em relação às vizinhas. Só sai junto se a mãe saiu.
 */
export function reconcileStructure(
  next: OutlineNode[],
  seen: ReadonlySet<string>,
  latest: OutlineNode[]
): OutlineNode[] {
  const latestById = new Map(latest.map((node) => [node.id, node]));
  const result = next.map((node) => {
    const current = latestById.get(node.id);
    if (!current) return node;
    return current.depth === node.depth ? current : { ...current, depth: node.depth };
  });
  const placeOf = (target: OutlineNode) => result.findIndex((node) => node.id === target.id);

  latest.forEach((node, index) => {
    if (seen.has(node.id)) return;
    const before = latest.slice(0, index);
    const parent = before.findLast((candidate) => candidate.depth < node.depth);
    if (parent && placeOf(parent) < 0) return;

    const following = latest
      .slice(index + 1)
      .find((candidate) => seen.has(candidate.id) && candidate.depth <= node.depth);
    let position: number;
    if (following?.depth === node.depth) {
      // Entre duas irmãs: logo depois da de cima, com os filhos que ela tiver.
      const previous = before.findLast((candidate) => placeOf(candidate) >= 0);
      position = previous ? placeOf(previous) + 1 : 0;
      while (position < result.length && result[position].depth > node.depth) position += 1;
    } else {
      // A última continua a última, mesmo que as irmãs tenham trocado de lugar.
      position = parent ? subtreeEnd(result, placeOf(parent)) : result.length;
    }
    result.splice(position, 0, node);
  });

  return normalizeDepths(result);
}

/**
 * Só dá para avançar até virar filha da linha de cima, e só até o teto de
 * níveis — contando a filha mais funda, que desce junto.
 */
export function canIndent(nodes: OutlineNode[], index: number): boolean {
  if (index === 0) return false;
  if (nodes[index].depth > nodes[index - 1].depth) return false;
  const end = subtreeEnd(nodes, index);
  const deepest = Math.max(...nodes.slice(index, end).map((node) => node.depth));
  return deepest < OUTLINE_MAX_DEPTH;
}

export function canOutdent(nodes: OutlineNode[], index: number): boolean {
  return nodes[index].depth > 0;
}

export function canMoveUp(nodes: OutlineNode[], index: number): boolean {
  return previousSiblingStart(nodes, index) >= 0;
}

export function canMoveDown(nodes: OutlineNode[], index: number): boolean {
  const end = subtreeEnd(nodes, index);
  return end < nodes.length && nodes[end].depth === nodes[index].depth;
}

/** Linha sem conteúdo nenhum: remover não perde nada, então não confirma. */
export function isEmptyLine(nodes: OutlineNode[], index: number): boolean {
  const node = nodes[index];
  return (
    !node.title.trim() &&
    !node.description.trim() &&
    !node.mediaUrl.trim() &&
    descendantCount(nodes, index) === 0
  );
}
