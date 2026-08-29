import { useState } from 'react';
import { COPY } from '../../core/vocabulary';
import { resolveFileSource } from '../media/videoSource';

interface CoverThumbProps {
  coverPath: string;
  title: string;
}

/**
 * Capa da lista. Sem capa, e também quando a imagem falha ao carregar, o lugar
 * neutro ocupa exatamente o mesmo tamanho (BR-noteon-02): a lista nunca mostra
 * imagem quebrada nem salta de layout.
 */
export function CoverThumb({ coverPath, title }: CoverThumbProps) {
  const [failed, setFailed] = useState(false);
  const source = coverPath ? resolveFileSource(coverPath) : null;
  const usable = !failed && source && source.kind !== 'unknown';

  if (!usable) {
    return (
      <div className="capa capa-vazia" data-testid="capa-vazia" aria-label={COPY.noteons.noCover}>
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
          <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" fill="none">
            <line x1="3" y1="5" x2="15" y2="5" />
            <line x1="3" y1="11" x2="19" y2="11" />
            <line x1="3" y1="17" x2="12" y2="17" />
          </g>
        </svg>
      </div>
    );
  }

  return (
    <img
      className="capa"
      src={source.url}
      alt={COPY.noteons.coverAlt(title)}
      data-testid="capa-imagem"
      onError={() => setFailed(true)}
    />
  );
}
