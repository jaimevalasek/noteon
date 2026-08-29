import type { LineStyle } from '../types.js';
import type { OutlineNodeInput } from './outline.js';

/**
 * Estilo que o nível dá à linha: Módulo nasce h2, Item nasce h3, Subitem nasce
 * texto. Nenhuma linha nasce h1 porque o h1 da tela é o nome do NoteOn
 * (RULE-noteon-04) — h1 existe no conjunto só como escolha do autor.
 */
const STYLE_BY_DEPTH: LineStyle[] = ['h2', 'h3', 'text'];

export function defaultStyleForDepth(depth: number): LineStyle {
  return STYLE_BY_DEPTH[depth] ?? 'text';
}

/**
 * Aplica o estilo do nível, e só na linha que o autor não travou à mão
 * (RULE-noteon-05). A trava é campo explícito porque comparar o estilo com o
 * padrão do nível não distingue os dois casos: o autor pode ter escolhido à mão
 * exatamente o estilo que o nível já daria.
 */
export function applyLevelStyles<T extends Pick<OutlineNodeInput, 'depth' | 'style' | 'styleLocked'>>(
  nodes: T[]
): T[] {
  return nodes.map((node) => {
    if (node.styleLocked) return node;
    const style = defaultStyleForDepth(node.depth);
    return style === node.style ? node : { ...node, style };
  });
}
