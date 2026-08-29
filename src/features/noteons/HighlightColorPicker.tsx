import { COPY } from '../../core/vocabulary';
import { HIGHLIGHT_COLORS } from '../../../shared/types';
import type { HighlightColor } from '../../../shared/types';

interface HighlightColorPickerProps {
  levelName: string;
  color: HighlightColor;
  onPick(color: HighlightColor): void;
}

/**
 * A cor do nível, escolhida de um conjunto fechado (RULE-highlight-06). Não há
 * campo de cor livre nem entrada de hexadecimal: o conjunto existe para a lista
 * continuar legível sobre o fundo escuro do app.
 *
 * Cada opção diz o nome da cor em texto além de mostrá-la. Escolher cor por cor
 * é justamente o caso em que quem não distingue as duas fica sem saber o que
 * escolheu.
 */
export function HighlightColorPicker({ levelName, color, onPick }: HighlightColorPickerProps) {
  return (
    <div
      className="highlight-colors"
      role="radiogroup"
      aria-label={COPY.highlight.tierColorField(levelName)}
    >
      {HIGHLIGHT_COLORS.map((option) => (
        <button
          key={option}
          type="button"
          role="radio"
          aria-checked={option === color}
          className="highlight-color"
          data-color={option}
          data-testid={`cor-${option}`}
          onClick={() => onPick(option)}
        >
          <span className="highlight-color-dot" aria-hidden="true" />
          {COPY.highlight.colorNames[option]}
        </button>
      ))}
    </div>
  );
}
