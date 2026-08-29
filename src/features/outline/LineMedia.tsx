import { useEffect, useState } from 'react';
import { COPY } from '../../core/vocabulary';
import { isMediaOrigin, MEDIA_ORIGIN_MESSAGE } from '../../../shared/validation/noteon';

interface LineMediaProps {
  nodeId: string;
  mediaUrl: string;
  levelName: string;
  /** Posição na lista, para a âncora de teste. */
  line: number;
  /** Número de leitura da linha, que é como o campo a nomeia. */
  number: string;
  /** O campo de link está aberto nesta sessão. */
  open: boolean;
  onChange(nodeId: string, mediaUrl: string): void;
  onToggle(nodeId: string, open: boolean): void;
  onOpen(nodeId: string): void;
}

/**
 * O link de mídia da linha: um só (RULE-noteon-10). Com o link gravado, a linha
 * mostra o acesso à mídia o tempo todo (AC-noteon-22) — ele é o sinal de que
 * aquela linha tem vídeo, então mora no corpo da linha, junto do conteúdo, e não
 * no grupo de controles, que só aparece no hover. É a mesma disciplina do
 * controle de mostrar e esconder a descrição.
 *
 * O campo de link em si é edição, não sinal: só existe quando o autor pede pelo
 * controle da linha ou enquanto está aberto nesta sessão.
 *
 * Link de origem inválida é recusado ao gravar, com o erro na própria linha
 * (AC-noteon-25). O servidor recusa de novo, por conta própria: esta checagem
 * é a que nomeia o problema onde o autor está olhando, não a única que existe.
 */
export function LineMedia({
  nodeId,
  mediaUrl,
  levelName,
  line,
  number,
  open,
  onChange,
  onToggle,
  onOpen
}: LineMediaProps) {
  const [draft, setDraft] = useState(mediaUrl);
  const [error, setError] = useState<string | null>(null);
  const fieldId = `midia-${nodeId}`;
  const errorId = `${fieldId}-erro`;
  const hasMedia = mediaUrl.trim() !== '';

  useEffect(() => {
    if (!mediaUrl) setDraft('');
  }, [mediaUrl]);

  if (!open && !hasMedia) return null;

  return (
    <div className="linha-midia-bloco" data-testid={`midia-linha-${line}`}>
      {hasMedia ? (
        <div className="midia-controles">
          {/* A ação é nomeada em texto, como o controle da descrição: ícone
              sozinho não diz o que a linha guarda. */}
          <button
            type="button"
            className="btn btn-ghost abrir-midia"
            data-testid={`abrir-midia-${line}`}
            aria-label={COPY.outline.openMedia(levelName, number)}
            title={COPY.outline.openMediaTitle}
            onClick={() => onOpen(nodeId)}
          >
            ▶ {COPY.outline.watchMedia}
          </button>
        </div>
      ) : null}

      {open ? (
        <div className={`linha-midia campo${error ? ' invalido' : ''}`}>
          <input
            id={fieldId}
            type="url"
            inputMode="url"
            className="campo-midia"
            value={draft}
            autoComplete="off"
            placeholder={COPY.outline.mediaPlaceholder}
            aria-label={COPY.outline.mediaField(levelName, number)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(event) => {
              const value = event.target.value;
              setDraft(value);
              const trimmed = value.trim();
              // Link vazio é o jeito de tirar a mídia da linha, e não um erro.
              if (trimmed && !isMediaOrigin(trimmed)) {
                setError(MEDIA_ORIGIN_MESSAGE);
                return;
              }
              setError(null);
              onChange(nodeId, trimmed);
            }}
          />
          <button
            type="button"
            className="btn btn-ghost fechar-midia"
            data-testid={`fechar-midia-${line}`}
            onClick={() => onToggle(nodeId, false)}
          >
            {COPY.common.close}
          </button>
          {error ? (
            <div className="erro-campo" id={errorId} role="alert">
              {error}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
