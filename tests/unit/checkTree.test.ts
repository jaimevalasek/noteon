import { describe, expect, it } from 'vitest';
import {
  checkProgress,
  hasWorkLeafBelow,
  isWorkLeaf,
  subtreeEnd,
  subtreeIds
} from '../../shared/checkTree';
import type { CheckNode } from '../../shared/checkTree';

/**
 * A subárvore e a contagem do modo Check, sobre a mesma lista plana que o
 * servidor grava e a tela pinta.
 *
 * Monta a lista a partir de `nível:título` — `1:` descreve a linha em branco,
 * que existe de verdade enquanto o autor escreve — e `*` marca a linha.
 */
function tree(...spec: string[]): CheckNode[] {
  return spec.map((entry, index) => {
    const checked = entry.endsWith('*');
    const [depth, title] = (checked ? entry.slice(0, -1) : entry).split(':');
    return {
      id: `n${index}`,
      title,
      depth: Number(depth),
      description: '',
      mediaUrl: '',
      checked
    };
  });
}

/** Um Módulo com dois Itens; o primeiro Item com dois Subitens. */
const COURSE = tree(
  '0:Fundamentos',
  '1:O que é',
  '2:Definição',
  '2:Exemplo',
  '1:Instalação',
  '0:Avançado'
);

describe('AC-check-10/11 — a subárvore é a unidade da cascata', () => {
  it('o Módulo carrega tudo o que está abaixo dele, e para no Módulo seguinte', () => {
    expect(subtreeEnd(COURSE, 0)).toBe(5);
    expect(subtreeIds(COURSE, 0)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4']);
  });

  it('o Item carrega só os Subitens dele', () => {
    expect(subtreeEnd(COURSE, 1)).toBe(4);
    expect(subtreeIds(COURSE, 1)).toEqual(['n1', 'n2', 'n3']);
  });

  it('a folha é a subárvore dela mesma: marcar uma linha é o mesmo caminho', () => {
    expect(subtreeIds(COURSE, 2)).toEqual(['n2']);
    expect(subtreeIds(COURSE, 5)).toEqual(['n5']);
  });
});

describe('AC-check-28 — linha sem conteúdo nenhum não é trabalho', () => {
  it('a linha sem título, descrição e mídia fica de fora', () => {
    const nodes = tree('0:Fundamentos', '1:Aula escrita', '1:');
    expect(isWorkLeaf(nodes, 2)).toBe(false);
  });

  it('a descrição ou a mídia sozinhas já fazem a linha ser trabalho', () => {
    const withDescription: CheckNode[] = [
      { id: 'a', title: '', depth: 0, description: 'O que o aluno faz', mediaUrl: '', checked: false }
    ];
    const withMedia: CheckNode[] = [
      { id: 'b', title: '', depth: 0, description: '', mediaUrl: 'https://youtu.be/x', checked: false }
    ];
    expect(isWorkLeaf(withDescription, 0)).toBe(true);
    expect(isWorkLeaf(withMedia, 0)).toBe(true);
  });

  it('título só de espaços não conta como conteúdo', () => {
    expect(isWorkLeaf(tree('0:   '), 0)).toBe(false);
  });

  it('a linha com descendentes nunca é folha, mesmo escrita', () => {
    expect(isWorkLeaf(COURSE, 0)).toBe(false);
    expect(isWorkLeaf(COURSE, 1)).toBe(false);
    expect(isWorkLeaf(COURSE, 4)).toBe(true);
  });
});

describe('RULE-check-14 — a caixa da linha-mãe depende de haver trabalho abaixo', () => {
  it('o Módulo com Itens escritos tem trabalho abaixo', () => {
    expect(hasWorkLeafBelow(COURSE, 0)).toBe(true);
    expect(hasWorkLeafBelow(COURSE, 1)).toBe(true);
  });

  it('o Módulo cujos filhos estão todos em branco não tem trabalho abaixo', () => {
    const nodes = tree('0:Módulo recém-aberto', '1:', '1:');
    expect(hasWorkLeafBelow(nodes, 0)).toBe(false);
  });

  it('a folha não tem nada abaixo dela', () => {
    expect(hasWorkLeafBelow(COURSE, 5)).toBe(false);
  });
});

describe('AC-check-16 — o progresso conta folha de trabalho, e só ela', () => {
  it('a linha-mãe fica de fora: um Módulo com 3 Itens vale 3, não 4', () => {
    const nodes = tree('0:Fundamentos', '1:Uma', '1:Outra', '1:Terceira');
    expect(checkProgress(nodes)).toEqual({ done: 0, total: 3 });
  });

  it('conta as marcadas e ignora a marcação guardada na linha-mãe', () => {
    // O Módulo carrega `checked` de quando era folha; ele não entra na conta
    // e o valor guardado continua intocado (RULE-check-01).
    const nodes = tree('0:Fundamentos*', '1:Uma*', '1:Outra', '2:Detalhe*');
    expect(checkProgress(nodes)).toEqual({ done: 2, total: 2 });
  });

  it('a linha em branco não entra no total, e preencher o título a traz', () => {
    const blank = tree('0:Fundamentos', '1:Aula escrita', '1:');
    expect(checkProgress(blank)).toEqual({ done: 0, total: 1 });

    const filled = tree('0:Fundamentos', '1:Aula escrita', '1:Aula nova');
    expect(checkProgress(filled)).toEqual({ done: 0, total: 2 });
  });

  it('o NoteOn sem nenhuma linha não tem o que contar', () => {
    expect(checkProgress([])).toEqual({ done: 0, total: 0 });
  });
});
