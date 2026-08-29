import { COPY } from '../../core/vocabulary';
import { LINE_STYLES } from '../../../shared/types';
import type { LineStyle } from '../../../shared/types';
import './lineStyle.css';

interface LineStylePickerProps {
  style: LineStyle;
  levelName: string;
  /** Posição na lista, para a âncora de teste. */
  line: number;
  /** Número de leitura da linha, que é como o seletor nomeia o que governa. */
  number: string;
  onPick(style: LineStyle): void;
}

/**
 * Escolher o peso visual da linha. A escolha não mexe no nível: estilo e
 * hierarquia são decisões separadas (AC-noteon-17). Escolher à mão trava o
 * estilo, e a partir daí trocar o nível não o reescreve mais.
 *
 * O resultado aparece no próprio campo de título da linha — não há tela de
 * pré-visualização (AC-noteon-15).
 */
export function LineStylePicker({ style, levelName, line, number, onPick }: LineStylePickerProps) {
  return (
    <select
      className="seletor-estilo"
      data-testid={`estilo-${line}`}
      value={style}
      aria-label={COPY.outline.stylePicker(levelName, number)}
      onChange={(event) => onPick(event.target.value as LineStyle)}
    >
      {LINE_STYLES.map((option) => (
        <option key={option} value={option}>
          {COPY.outline.styleNames[option]}
        </option>
      ))}
    </select>
  );
}
