import { COPY } from '../../core/vocabulary';
import type { HighlightColor } from '../../../shared/types';

interface HighlightBadgeProps {
  /** Rótulo já resolvido: o próprio do NoteOn, ou o padrão do nível. */
  label: string;
  color: HighlightColor;
}

/**
 * A marca de destaque na linha do catálogo: rótulo em texto mais a cor.
 *
 * O texto vem sempre junto da cor de propósito (AC-highlight-13). Cor sozinha
 * não diz qual nível é para quem não distingue as duas, e não diz nada sobre
 * *por que* aquele NoteOn está no topo — que é justamente o que o rótulo existe
 * para dizer.
 *
 * No nível normal esta marca não é montada: normal é a ausência de destaque, não
 * um terceiro destaque (RULE-highlight-07).
 */
export function HighlightBadge({ label, color }: HighlightBadgeProps) {
  return (
    <span
      className="highlight-badge"
      data-color={color}
      data-testid="marca-destaque"
      aria-label={COPY.highlight.badge(label)}
    >
      {label}
    </span>
  );
}
