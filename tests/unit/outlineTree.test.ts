import { describe, expect, it } from 'vitest';
import {
  canIndent,
  canMoveDown,
  canMoveUp,
  canOutdent,
  descendantCount,
  insertAfterSubtree,
  isEmptyLine,
  moveNode,
  normalizeDepths,
  outlineNumbers,
  previousSiblingStart,
  reconcileStructure,
  removeSubtree,
  shiftDepth,
  subtreeEnd
} from '../../src/features/outline/outlineTree';
import type { OutlineNode } from '../../shared/types';

/** Monta a lista plana a partir de pares `nível:título`, na ordem de leitura. */
function tree(...spec: string[]): OutlineNode[] {
  return spec.map((entry, position) => {
    const [depth, title] = entry.split(':');
    return {
      id: `n${position}`,
      title,
      depth: Number(depth),
      style: 'text',
      styleLocked: false,
      description: '',
      mediaUrl: '',
      checked: false,
      position
    };
  });
}

/** Volta a lista para `nível:título`, para o esperado ficar legível. */
const shape = (nodes: OutlineNode[]) => nodes.map((node) => `${node.depth}:${node.title}`);

const COURSE = tree(
  '0:Fundamentos',
  '1:Aula 1',
  '2:Detalhe A',
  '2:Detalhe B',
  '1:Aula 2',
  '0:Avançado',
  '1:Aula 3'
);

describe('a subárvore é o trecho contíguo seguinte de nível maior', () => {
  it('subtreeEnd para no primeiro irmão, não no fim da lista', () => {
    expect(subtreeEnd(COURSE, 0)).toBe(5);
    expect(subtreeEnd(COURSE, 1)).toBe(4);
    expect(subtreeEnd(COURSE, 2)).toBe(3);
    expect(subtreeEnd(COURSE, 6)).toBe(7);
  });

  it('descendantCount conta só o que desce junto', () => {
    expect(descendantCount(COURSE, 0)).toBe(4);
    expect(descendantCount(COURSE, 1)).toBe(2);
    expect(descendantCount(COURSE, 4)).toBe(0);
  });

  it('previousSiblingStart acha o irmão anterior, ou -1 no primeiro filho', () => {
    expect(previousSiblingStart(COURSE, 4)).toBe(1);
    expect(previousSiblingStart(COURSE, 1)).toBe(-1);
    expect(previousSiblingStart(COURSE, 5)).toBe(0);
    expect(previousSiblingStart(COURSE, 0)).toBe(-1);
  });
});

describe('AC-noteon-09 — avançar e recuar levam a subárvore junto', () => {
  it('avançar uma Aula leva os Detalhes dela para o nível de baixo', () => {
    const next = shiftDepth(COURSE, 4, 1);
    expect(shape(next)).toEqual([
      '0:Fundamentos',
      '1:Aula 1',
      '2:Detalhe A',
      '2:Detalhe B',
      '2:Aula 2',
      '0:Avançado',
      '1:Aula 3'
    ]);
  });

  it('recuar um Módulo com filhos mantém os filhos um nível abaixo dele', () => {
    const next = shiftDepth(COURSE, 1, -1);
    expect(shape(next)).toEqual([
      '0:Fundamentos',
      '0:Aula 1',
      '1:Detalhe A',
      '1:Detalhe B',
      '1:Aula 2',
      '0:Avançado',
      '1:Aula 3'
    ]);
  });

  it('AC-noteon-09 — não existe quarto nível: nenhum Subitem avança', () => {
    expect(canIndent(COURSE, 2)).toBe(false);
    expect(canIndent(COURSE, 3)).toBe(false);
  });

  it('avançar exige uma irmã acima para virar filha dela', () => {
    // A primeira linha não tem acima; a primeira filha já é filha de quem está
    // acima e não tem irmã anterior para descer mais um nível.
    expect(canIndent(COURSE, 0)).toBe(false);
    expect(canIndent(COURSE, 1)).toBe(false);
    expect(canIndent(COURSE, 6)).toBe(false);
  });

  it('a linha com irmã anterior avança, e leva a subárvore junto', () => {
    // `Aula 2` tem `Aula 1` como irmã anterior; `Avançado` tem `Fundamentos`.
    expect(canIndent(COURSE, 4)).toBe(true);
    expect(canIndent(COURSE, 5)).toBe(true);
  });

  it('a filha mais funda é quem trava o avanço, não a própria linha', () => {
    const withSubitem = tree('0:Módulo', '1:Aula 1', '1:Aula 2', '2:Detalhe');
    // `Aula 2` está no nível 1 e teria para onde ir, mas o Detalhe dela desce
    // junto e cairia num quarto nível.
    expect(canIndent(withSubitem, 2)).toBe(false);
    expect(shape(shiftDepth(withSubitem, 1, 1))).toEqual([
      '0:Módulo',
      '1:Aula 1',
      '1:Aula 2',
      '2:Detalhe'
    ]);
  });

  it('recuar só vale fora do nível de topo', () => {
    expect(canOutdent(COURSE, 0)).toBe(false);
    expect(canOutdent(COURSE, 1)).toBe(true);
  });
});

describe('AC-noteon-11 — mover leva a subárvore e preserva a ordem de leitura', () => {
  it('descer uma Aula pula a Aula seguinte inteira', () => {
    const next = moveNode(COURSE, 1, 1);
    expect(shape(next)).toEqual([
      '0:Fundamentos',
      '1:Aula 2',
      '1:Aula 1',
      '2:Detalhe A',
      '2:Detalhe B',
      '0:Avançado',
      '1:Aula 3'
    ]);
  });

  it('subir uma Aula troca de lugar com a irmã anterior, com os filhos junto', () => {
    const next = moveNode(COURSE, 4, -1);
    expect(shape(next)).toEqual([
      '0:Fundamentos',
      '1:Aula 2',
      '1:Aula 1',
      '2:Detalhe A',
      '2:Detalhe B',
      '0:Avançado',
      '1:Aula 3'
    ]);
  });

  it('descer um Módulo leva o Módulo inteiro para depois do próximo', () => {
    const next = moveNode(COURSE, 0, 1);
    expect(shape(next)).toEqual([
      '0:Avançado',
      '1:Aula 3',
      '0:Fundamentos',
      '1:Aula 1',
      '2:Detalhe A',
      '2:Detalhe B',
      '1:Aula 2'
    ]);
  });

  it('a última irmã não desce e a primeira não sobe', () => {
    expect(canMoveDown(COURSE, 4)).toBe(false);
    expect(canMoveUp(COURSE, 1)).toBe(false);
    expect(canMoveDown(COURSE, 1)).toBe(true);
    expect(canMoveUp(COURSE, 4)).toBe(true);
  });
});

describe('AC-noteon-12 — remover leva a subárvore inteira', () => {
  it('remover um Módulo tira as Aulas e os Detalhes dele junto', () => {
    const next = removeSubtree(COURSE, 0);
    expect(shape(next)).toEqual(['0:Avançado', '1:Aula 3']);
  });

  it('remover uma Aula tira os Detalhes, sem promover nenhum ao topo', () => {
    const next = removeSubtree(COURSE, 1);
    expect(shape(next)).toEqual(['0:Fundamentos', '1:Aula 2', '0:Avançado', '1:Aula 3']);
  });

  it('remover a única linha deixa a estrutura vazia', () => {
    expect(removeSubtree(tree('0:Só esta'), 0)).toEqual([]);
  });
});

describe('AC-noteon-08 — a linha nova nasce irmã da última escrita', () => {
  it('entra depois da subárvore da irmã, não no meio dos filhos dela', () => {
    const inserted: OutlineNode = {
      id: 'draft-x',
      title: 'Aula nova',
      depth: 1,
      style: 'text',
      styleLocked: false,
      description: '',
      mediaUrl: '',
      checked: false,
      position: 0
    };
    const next = insertAfterSubtree(COURSE, 1, inserted);
    expect(shape(next)).toEqual([
      '0:Fundamentos',
      '1:Aula 1',
      '2:Detalhe A',
      '2:Detalhe B',
      '1:Aula nova',
      '1:Aula 2',
      '0:Avançado',
      '1:Aula 3'
    ]);
  });
});

describe('normalizeDepths é a rede de segurança da árvore', () => {
  it('a primeira linha volta ao nível de topo', () => {
    expect(shape(normalizeDepths(tree('2:Órfã', '2:Outra')))).toEqual(['0:Órfã', '1:Outra']);
  });

  it('salto de mais de um nível é puxado para o teto permitido', () => {
    expect(shape(normalizeDepths(tree('0:Módulo', '2:Salto')))).toEqual(['0:Módulo', '1:Salto']);
  });

  it('lista já válida sai idêntica, preservando o objeto de cada linha', () => {
    const normalized = normalizeDepths(COURSE);
    expect(shape(normalized)).toEqual(shape(COURSE));
    normalized.forEach((node, index) => expect(node).toBe(COURSE[index]));
  });
});

describe('a numeração de leitura conta dentro da linha-mãe', () => {
  it('o Módulo é a seção: os Itens contam de 1 dentro de cada um', () => {
    expect(outlineNumbers(COURSE)).toEqual(['1', '1', '1.1', '1.2', '2', '2', '1']);
  });

  it('os Subitens contam dentro do Item a que pertencem', () => {
    const nodes = tree(
      '0:Módulo',
      '1:Aula 1',
      '2:Detalhe A',
      '2:Detalhe B',
      '1:Aula 2',
      '2:Detalhe C'
    );
    expect(outlineNumbers(nodes)).toEqual(['1', '1', '1.1', '1.2', '2', '2.1']);
  });

  it('cada Módulo novo recomeça a contagem dos Itens', () => {
    const nodes = tree('0:Módulo 1', '1:Aula', '0:Módulo 2', '1:Aula', '1:Outra');
    expect(outlineNumbers(nodes)).toEqual(['1', '1', '2', '1', '2']);
  });

  it('devolve uma entrada por linha, na mesma ordem, e vazia para lista vazia', () => {
    expect(outlineNumbers(COURSE)).toHaveLength(COURSE.length);
    expect(outlineNumbers([])).toEqual([]);
  });

  it('mover uma linha renumera a estrutura sem buracos', () => {
    const nodes = tree('0:Módulo', '1:Aula 1', '1:Aula 2', '1:Aula 3');
    expect(outlineNumbers(moveNode(nodes, 3, -1))).toEqual(['1', '1', '2', '3']);
    expect(outlineNumbers(removeSubtree(nodes, 2))).toEqual(['1', '1', '2']);
  });
});

describe('AC-noteon-38 — linha vazia é diferente de linha com conteúdo', () => {
  it('linha sem título, descrição, link e filhos não perde nada ao sair', () => {
    const nodes = tree('0:', '0:Com título');
    expect(isEmptyLine(nodes, 0)).toBe(true);
    expect(isEmptyLine(nodes, 1)).toBe(false);
  });

  it('linha vazia com filhos perde conteúdo e por isso não é vazia', () => {
    const nodes = tree('0:', '1:Filha');
    expect(isEmptyLine(nodes, 0)).toBe(false);
  });

  it('linha vazia com descrição ou link também não é vazia', () => {
    const withDescription = tree('0:');
    withDescription[0] = { ...withDescription[0], description: 'algo escrito' };
    expect(isEmptyLine(withDescription, 0)).toBe(false);

    const withLink = tree('0:');
    withLink[0] = { ...withLink[0], mediaUrl: 'https://youtu.be/abc' };
    expect(isEmptyLine(withLink, 0)).toBe(false);
  });
});

describe('reconcileStructure', () => {
  const shape = (nodes: OutlineNode[]) => nodes.map((node) => `${node.depth}:${node.title}`);
  const ids = (nodes: OutlineNode[]) => new Set(nodes.map((node) => node.id));
  /** A lista vista, e a mesma lista depois que o servidor criou `X` nela. */
  const withCreated = (nodes: OutlineNode[], at: number, depth = 0) => [
    ...nodes.slice(0, at),
    { ...nodes[0], id: 'created', title: 'X', depth },
    ...nodes.slice(at)
  ];

  it('keeps the order the author saw and the newest content of each line', () => {
    const seen = tree('0:A', '0:B');
    const latest = seen.map((node) => ({ ...node, title: `${node.title} nova` }));
    expect(shape(reconcileStructure(moveNode(seen, 0, 1), ids(seen), latest))).toEqual([
      '0:B nova',
      '0:A nova'
    ]);
  });

  it('keeps an unseen line below the one it was created under', () => {
    const seen = tree('0:A', '0:B', '0:C');
    const latest = withCreated(seen, 1);
    const moved = reconcileStructure(moveNode(seen, 0, 1), ids(seen), latest);
    expect(shape(moved)).toEqual(['0:B', '0:A', '0:X', '0:C']);
    // Repetir sobre o próprio resultado não muda nada: é o que a fila faz.
    expect(shape(reconcileStructure(moveNode(seen, 0, 1), ids(seen), moved))).toEqual(shape(moved));
  });

  it('does not let an unseen line adopt the children of its neighbour', () => {
    const seen = tree('0:A', '0:B', '0:C');
    const indented = shiftDepth(seen, 1, 1);
    expect(shape(reconcileStructure(indented, ids(seen), withCreated(seen, 1)))).toEqual([
      '0:A',
      '1:B',
      '0:X',
      '0:C'
    ]);
  });

  it('keeps the last line last, in the list and inside its parent', () => {
    const flat = tree('0:A', '0:B');
    expect(
      shape(reconcileStructure(moveNode(flat, 0, 1), ids(flat), withCreated(flat, 2)))
    ).toEqual(['0:B', '0:A', '0:X']);

    const nested = tree('0:M', '1:a', '1:b', '0:N');
    expect(
      shape(reconcileStructure(moveNode(nested, 1, 1), ids(nested), withCreated(nested, 3, 1)))
    ).toEqual(['0:M', '1:b', '1:a', '1:X', '0:N']);
  });

  it('removes what the author removed, and an unseen line only along with its parent', () => {
    const seen = tree('0:M', '1:a', '0:N');
    const removed = removeSubtree(seen, 0);
    expect(shape(reconcileStructure(removed, ids(seen), withCreated(seen, 2, 1)))).toEqual(['0:N']);
    expect(shape(reconcileStructure(removed, ids(seen), withCreated(seen, 2)))).toEqual([
      '0:X',
      '0:N'
    ]);
  });
});
