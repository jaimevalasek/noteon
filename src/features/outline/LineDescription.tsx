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
 * Revelada, ela é **texto lido num card**, não um campo de formulário. A
 * estrutura é para ser lida de cima a baixo, e uma caixa de edição com borda e
 * cursor no meio dela pede para ser preenchida — além de convidar a digitar por
 * cima do que já estava escrito, sem querer. O campo aparece quando o autor diz
 * que vai escrever: duplo clique no card, ou o botão nomeado ao lado. Clicar
 * fora, ou `Esc`, devolve o card.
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
  /** O campo está aberto. Fechado, o mesmo texto aparece no card de leitura. */
  const [writing, setWriting] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const hasDescription = description.trim() !== '';
  const painelId = `descricao-${nodeId}`;

  /**
   * Revelar decide em qual dos dois estados a descrição abre: com texto gravado
   * abre no card, e sem texto abre direto no campo — não há o que ler ali, e um
   * card vazio pediria um segundo clique só para começar a escrever.
   *
   * Depende só de `open` de propósito. Incluir `description` faria a gravação
   * que volta do servidor recalcular isto no meio da digitação e fechar o campo
   * por baixo do cursor.
   */
  useEffect(() => {
    setWriting(open && !description.trim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Entrar no campo põe o cursor nele; voltar ao card não mexe no conteúdo.
  useEffect(() => {
    if (writing) field.current?.focus();
  }, [writing]);

  // A gravação pode voltar com o campo limpo (apagar) — aí o rascunho segue.
  useEffect(() => {
    if (!description) setDraft('');
  }, [description]);

  /**
   * Clicar fora fecha o campo, e `Esc` também. O `mousedown` é escutado na fase
   * de captura para o card voltar antes de o clique chegar ao alvo: sem isso,
   * clicar no título da linha de baixo fecharia o campo e perderia o foco no
   * mesmo gesto.
   */
  useEffect(() => {
    if (!writing) return;

    const onPointerDown = (event: MouseEvent) => {
      if (root.current?.contains(event.target as Node)) return;
      setWriting(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setWriting(false);
    };

    document.addEventListener('mousedown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [writing]);

  if (!hasDescription && !open) return null;

  // Enquanto a gravação não voltou, o card mostra o que o autor acabou de
  // escrever: cair para o texto do servidor aqui pareceria perda de conteúdo.
  const readable = description || draft;

  return (
    <div className="linha-descricao" data-testid={`descricao-linha-${line}`} ref={root}>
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
          {/* O duplo clique é atalho, não a única porta: sozinho ele seria
              invisível e inalcançável pelo teclado, e a ação do produto é
              nomeada em texto (AC-noteon-20). */}
          {open && !writing ? (
            <button
              type="button"
              className="btn btn-ghost editar-descricao"
              data-testid={`editar-descricao-${line}`}
              aria-label={COPY.outline.editDescription(levelName, number)}
              title={COPY.outline.editDescriptionTitle}
              onClick={() => setWriting(true)}
            >
              {COPY.outline.editDescriptionLabel}
            </button>
          ) : null}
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

      {open && !writing ? (
        <div
          className="cartao-descricao"
          id={painelId}
          data-testid={`cartao-descricao-${line}`}
          title={COPY.outline.editDescriptionTitle}
          onDoubleClick={() => setWriting(true)}
        >
          {readable}
        </div>
      ) : null}

      {writing ? (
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
