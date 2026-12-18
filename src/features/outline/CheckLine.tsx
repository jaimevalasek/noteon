import { memo } from 'react';
import { COPY, LEVEL_NAMES } from '../../core/vocabulary';
import { MarkdownView } from './MarkdownView';
import type { CheckState } from '../../../shared/checkTree';
import type { OutlineNode } from '../../../shared/types';

/**
 * Ações da linha em leitura, num objeto estável criado uma vez pela página —
 * mesma disciplina de `OutlineLineActions`, e pelo mesmo motivo: passar funções
 * novas a cada render anularia a memoização e com ela o isolamento que mantém
 * 300 linhas respondendo (AC-check-21).
 */
export interface CheckLineActions {
  onToggleCheck(index: number): void;
  onMediaOpen(nodeId: string): void;
}

export interface CheckLineProps {
  node: OutlineNode;
  /** Posição na lista, contada de zero. */
  index: number;
  /** Número de leitura da linha: `2` para Item, `2.1` para Subitem. */
  number: string;
  /** Nome de cada nível neste NoteOn, indexado por `depth`. */
  levelNames: readonly string[];
  /**
   * O que a caixa mostra, ou `null` quando esta linha não tem caixa — linha sem
   * título, descrição e mídia não é trabalho e não se marca (RULE-check-14).
   */
  state: CheckState | null;
  actions: CheckLineActions;
}

/** `aria-checked` fala três valores; o parcial é misto, nunca marcado (AC-check-20). */
const ARIA_CHECKED: Record<CheckState, 'true' | 'false' | 'mixed'> = {
  checked: 'true',
  partial: 'mixed',
  empty: 'false'
};

/** O glifo é decoração: quem anuncia o estado é `aria-checked`. */
const GLYPH: Record<CheckState, string> = {
  checked: '✓',
  partial: '–',
  empty: ''
};

/**
 * A mesma linha da estrutura, lida em vez de editada. Título como texto, nenhum
 * campo e nenhum controle de estrutura (RULE-check-05): quem acompanha não está
 * escrevendo, e um clique errado no lugar de uma caixa não pode apagar uma aula.
 *
 * Descrição e mídia continuam visíveis, porque são o conteúdo que se acompanha,
 * e a mídia continua abrindo no mesmo modal de hoje (AC-check-05).
 *
 * Memoizada e com chave no id persistido, como `OutlineLine`.
 */
function CheckLineComponent({ node, index, number, levelNames, state, actions }: CheckLineProps) {
  const line = index + 1;
  // Aqui o nome é texto, não controle: quem acompanha não está escrevendo, e
  // trocar o vocabulário é edição da estrutura (RULE-check-05).
  const levelName = levelNames[node.depth] ?? levelNames[0] ?? LEVEL_NAMES[0];
  const hasDescription = node.description.trim() !== '';
  const hasMedia = node.mediaUrl.trim() !== '';

  return (
    <div
      className="linha-check"
      data-level={node.depth}
      data-testid={`check-linha-${line}`}
      data-style={node.style}
      data-state={state ?? 'none'}
    >
      <div className="linha-controles-nivel">
        <span className={`rotulo-nivel${node.depth ? ' numero-linha' : ''}`} aria-hidden="true">
          {node.depth === 0 ? levelName : number}
        </span>
      </div>

      {/* A caixa é controle de verdade, alcançável e acionável pelo teclado.
          `button` com `role="checkbox"` porque o estado parcial precisa de
          `aria-checked="mixed"`, que o `input` nativo não grava. */}
      {state ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={ARIA_CHECKED[state]}
          className="caixa-check"
          data-state={state}
          data-testid={`check-caixa-${line}`}
          aria-label={COPY.check.box(levelName, number, node.title.trim())}
          onClick={() => actions.onToggleCheck(index)}
        >
          <span aria-hidden="true">{GLYPH[state]}</span>
        </button>
      ) : (
        // Sem caixa a linha continua alinhada com as irmãs: o recuo é o desenho
        // do nível e não pode saltar por causa de uma linha em branco.
        <span className="caixa-check-vazia" aria-hidden="true" />
      )}

      <div className="linha-corpo">
        <span className={`titulo-check estilo-${node.style}`}>{node.title}</span>

        {hasDescription ? (
          <div className="descricao-check">
            <MarkdownView text={node.description} />
          </div>
        ) : null}

        {hasMedia ? (
          <div className="midia-controles">
            <button
              type="button"
              className="btn btn-ghost abrir-midia"
              data-testid={`check-abrir-midia-${line}`}
              aria-label={COPY.outline.openMedia(levelName, number)}
              title={COPY.outline.openMediaTitle}
              onClick={() => actions.onMediaOpen(node.id)}
            >
              ▶ {COPY.outline.watchMedia}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export const CheckLine = memo(CheckLineComponent);
