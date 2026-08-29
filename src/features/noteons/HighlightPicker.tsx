import { COPY } from '../../core/vocabulary';
import { HIGHLIGHT_LEVELS } from '../../../shared/types';
import type { HighlightLevel } from '../../../shared/types';

interface HighlightPickerProps {
  noteonId: string;
  title: string;
  level: HighlightLevel;
  onPick(level: HighlightLevel): void;
}

/**
 * O nível de destaque do NoteOn, escolhido na própria linha do catálogo. Conjunto
 * fechado de três estados (RULE-highlight-01), no mesmo desenho do seletor de
 * estilo da linha da estrutura.
 *
 * Marcar é ação de um clique e vive aqui, e não dentro do formulário de
 * renomear: quem destaca não está editando o NoteOn, está organizando a lista.
 */
export function HighlightPicker({ noteonId, title, level, onPick }: HighlightPickerProps) {
  return (
    <select
      className="highlight-picker"
      data-testid={`destaque-${noteonId}`}
      value={level}
      aria-label={COPY.highlight.picker(title)}
      title={COPY.highlight.pickerTitle}
      onChange={(event) => onPick(Number(event.target.value) as HighlightLevel)}
    >
      {HIGHLIGHT_LEVELS.map((option) => (
        <option key={option} value={option}>
          {COPY.highlight.levelNames[option]}
        </option>
      ))}
    </select>
  );
}
