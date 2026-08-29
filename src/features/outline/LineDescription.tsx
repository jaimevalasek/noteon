import { useEffect, useRef, useState } from 'react';
import { COPY } from '../../core/vocabulary';
import { NODE_DESCRIPTION_MAX_LENGTH } from '../../../shared/validation/outline';
import './lineDescription.css';

interface LineDescriptionProps {
  nodeId: string;
  description: string;
  levelName: string;
  /** Posição na lista, para a âncora de teste. */
  line: number;
  /** Número de leitura da linha, que é como os controles a nomeiam. */
  number: string;
  /** Revelada nesta sessão. Descrição gravada começa escondida (BR-noteon-05). */
  open: boolean;
  onToggle(nodeId: string, open: boolean): void;
  onChange(nodeId: string, description: string): void;
  onDelete(nodeId: string): void;
}

/**
 * A descrição da linha. Linha sem descrição não mostra campo nenhum até o autor
 * pedir (AC-noteon-19); com descrição gravada, a linha passa a mostrar o
 * controle de mostrar e esconder, com a ação nomeada em texto, e a descrição
 * começa escondida para a estrutura continuar legível de cima a baixo.
 *
 * Esconder nunca altera nem apaga o que está gravado (RULE-noteon-06): apagar é
 * botão próprio, com rótulo distinto, e passa pelo modal por perder conteúdo.
 */
export function LineDescription({
  nodeId,
  description,
  levelName,
  line,
  number,
  open,
  onToggle,
  onChange,
  onDelete
}: LineDescriptionProps) {
  // O texto vive aqui enquanto o autor digita, como o título: assim a digitação
  // não passa pelo estado global a cada tecla.
  const [draft, setDraft] = useState(description);
  const field = useRef<HTMLTextAreaElement>(null);
  const hasDescription = description.trim() !== '';
  const painelId = `descricao-${nodeId}`;

  // Pedir a descrição põe o cursor nela; esconder não mexe no conteúdo.
  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  // A gravação pode voltar com o campo limpo (apagar) — aí o rascunho segue.
  useEffect(() => {
    if (!description) setDraft('');
  }, [description]);

  if (!hasDescription && !open) return null;

  return (
    <div className="linha-descricao" data-testid={`descricao-linha-${line}`}>
      {hasDescription ? (
        <div className="descricao-controles">
          <button
            type="button"
            className="btn btn-ghost alternar-descricao"
            data-testid={`alternar-descricao-${line}`}
            aria-expanded={open}
            aria-controls={painelId}
            onClick={() => onToggle(nodeId, !open)}
          >
            {open ? COPY.outline.hideDescription : COPY.outline.showDescription}
          </button>
          {open ? (
            <button
              type="button"
              className="btn btn-ghost apagar-descricao"
              data-testid={`apagar-descricao-${line}`}
              aria-label={COPY.outline.deleteDescription(levelName, number)}
              onClick={() => onDelete(nodeId)}
            >
              {COPY.outline.deleteDescriptionLabel}
            </button>
          ) : null}
        </div>
      ) : null}

      {open ? (
        <textarea
          ref={field}
          id={painelId}
          className="campo-descricao"
          rows={3}
          value={draft}
          maxLength={NODE_DESCRIPTION_MAX_LENGTH}
          placeholder={COPY.outline.descriptionPlaceholder(levelName)}
          aria-label={COPY.outline.descriptionField(levelName, number)}
          onChange={(event) => {
            setDraft(event.target.value);
            onChange(nodeId, event.target.value);
          }}
        />
      ) : null}
    </div>
  );
}
