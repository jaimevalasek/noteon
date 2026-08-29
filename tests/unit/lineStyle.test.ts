import { describe, expect, it } from 'vitest';
import {
  applyLevelStyles,
  defaultStyleForDepth
} from '../../shared/validation/lineStyle';
import { LINE_STYLES } from '../../shared/types';
import type { LineStyle } from '../../shared/types';

interface Line {
  depth: number;
  style: LineStyle;
  styleLocked: boolean;
}

const line = (depth: number, style: LineStyle, styleLocked = false): Line => ({
  depth,
  style,
  styleLocked
});

describe('AC-noteon-16 — o estilo padrão vem do nível, e nenhuma linha nasce h1', () => {
  it('Módulo nasce Título 2, Item nasce Título 3, Subitem nasce texto', () => {
    expect(defaultStyleForDepth(0)).toBe('h2');
    expect(defaultStyleForDepth(1)).toBe('h3');
    expect(defaultStyleForDepth(2)).toBe('text');
  });

  it('nenhum nível produz h1: o h1 da tela é o nome do NoteOn', () => {
    for (let depth = 0; depth <= 2; depth += 1) {
      expect(defaultStyleForDepth(depth), `nível ${depth}`).not.toBe('h1');
    }
  });

  it('h1 continua no conjunto fechado, como escolha do autor', () => {
    expect(LINE_STYLES).toEqual(['h1', 'h2', 'h3', 'text', 'bold']);
  });

  it('nível fora da faixa cai no texto, sem quebrar', () => {
    expect(defaultStyleForDepth(9)).toBe('text');
  });

  it('a lista inteira nasce com o estilo do nível de cada linha', () => {
    const nodes = applyLevelStyles([
      line(0, 'text'),
      line(1, 'text'),
      line(2, 'text')
    ]);
    expect(nodes.map((node) => node.style)).toEqual(['h2', 'h3', 'text']);
  });
});

describe('AC-noteon-17 — trocar o nível não reescreve estilo escolhido à mão', () => {
  it('a linha destravada segue o nível', () => {
    // O Item volta a ser Módulo: o estilo acompanha.
    const [node] = applyLevelStyles([line(0, 'h3')]);
    expect(node.style).toBe('h2');
  });

  it('a linha travada preserva o estilo mesmo mudando de nível', () => {
    const [node] = applyLevelStyles([line(0, 'text', true)]);
    expect(node.style).toBe('text');
    expect(node.styleLocked).toBe(true);
  });

  it('travar no mesmo estilo que o nível daria também sobrevive', () => {
    // O autor escolheu Título 2 à mão num Módulo — que já daria Título 2. Ao
    // virar Subitem, a escolha continua valendo. É por isso que a trava é campo
    // explícito: comparar estilo com o padrão do nível não distinguiria os dois.
    const handPicked = line(0, 'h2', true);
    const [asSubitem] = applyLevelStyles([{ ...handPicked, depth: 2 }]);
    expect(asSubitem.style).toBe('h2');

    const [unlocked] = applyLevelStyles([{ ...handPicked, depth: 2, styleLocked: false }]);
    expect(unlocked.style).toBe('text');
  });

  it('travar uma linha não contamina as vizinhas', () => {
    const nodes = applyLevelStyles([
      line(0, 'text'),
      line(1, 'bold', true),
      line(1, 'text')
    ]);
    expect(nodes.map((node) => node.style)).toEqual(['h2', 'bold', 'h3']);
  });

  it('a linha que já está no estilo certo sai como o mesmo objeto', () => {
    const nodes = [line(0, 'h2'), line(1, 'h3')];
    const derived = applyLevelStyles(nodes);
    derived.forEach((node, index) => expect(node).toBe(nodes[index]));
  });
});
