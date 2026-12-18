import { useEffect, useId, useRef, useState } from 'react';
import { COPY } from '../../core/vocabulary';
import { useOpenNoteOn } from '../../core/store';
import './levelScheme.css';

interface LevelNamePickerProps {
  /** O nome que a etiqueta mostra: o nível 0 do vocabulário deste NoteOn. */
  name: string;
  /** Posição na lista, para a âncora de teste. */
  line: number;
  onPick(levelSchemeId: string): void;
  onManage(): void;
}

/** Seta desenhada, e não escrita: nem toda fonte servida localmente tem o glifo. */
function Chevron() {
  return (
    <svg width="7" height="7" viewBox="0 0 8 8" aria-hidden="true" className="seta-vocabulario">
      <path
        d="M1 2.6 L4 5.6 L7 2.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * A etiqueta do nível 0, que agora escolhe como este NoteOn chama os níveis.
 *
 * `Módulo` só se lê em curso, e o NoteOn serve para qualquer material: a mesma
 * lista de cima para baixo é um livro, um projeto ou uma anotação, e é o nome
 * que muda. A escolha vale para os três níveis de uma vez — trocar só o de cima
 * deixaria `Capítulo → Item → Subitem`.
 *
 * O controle não é um `<select>`: a etiqueta é tipografia de sumário, com 10px
 * em caixa alta e espaçamento largo, e a caixa do sistema traria borda, seta e
 * altura próprias no meio da estrutura. O que muda no hover é uma seta de 7px; o
 * resto continua sendo a etiqueta que já estava ali.
 *
 * Os vocabulários vêm do store, e não por propriedade: passá-los por `OutlineLine`
 * obrigaria a linha a receber um array a cada gravação e derrubaria a memoização
 * que mantém 300 linhas editáveis (AC-noteon-37).
 */
export function LevelNamePicker({ name, line, onPick, onManage }: LevelNamePickerProps) {
  const schemes = useOpenNoteOn((state) => state.schemes);
  const activeId = useOpenNoteOn((state) => state.noteon?.levelSchemeId ?? '');
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const listId = useId();

  /**
   * Fechar por clique fora e por `Esc`. O `mousedown` é escutado na fase de
   * captura para o popover sumir antes de o clique chegar ao alvo — sem isso,
   * clicar num título de linha atrás dele fecharia o popover e perderia o foco
   * no mesmo gesto.
   */
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (root.current?.contains(event.target as Node)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setOpen(false);
      trigger.current?.focus();
    };

    document.addEventListener('mousedown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  return (
    <div className="vocabulario-nivel" ref={root}>
      <button
        type="button"
        ref={trigger}
        className="rotulo-nivel etiqueta-nivel"
        data-testid={`vocabulario-${line}`}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={COPY.levels.picker(name)}
        title={COPY.levels.pickerTitle}
        onClick={() => setOpen((current) => !current)}
      >
        {name}
        <Chevron />
      </button>

      {open ? (
        <div
          className="popover-vocabulario"
          id={listId}
          role="group"
          aria-label={COPY.levels.listLabel}
          data-testid="popover-vocabulario"
        >
          {schemes.map((scheme) => {
            const current = scheme.id === activeId;
            return (
              <button
                key={scheme.id}
                type="button"
                className="opcao-vocabulario"
                data-testid={`opcao-vocabulario-${scheme.id}`}
                data-current={current ? 'true' : undefined}
                // O nome acessível já diz os três nomes; o "em uso" é o que
                // falta para quem não vê a marca ao lado.
                aria-label={current ? `${scheme.names.join(' · ')}, ${COPY.levels.current}` : undefined}
                onClick={() => {
                  setOpen(false);
                  if (!current) onPick(scheme.id);
                }}
              >
                <span className="marca-vocabulario" aria-hidden="true">
                  {current ? '✓' : ''}
                </span>
                <span className="nomes-vocabulario">{COPY.levels.option(scheme.names)}</span>
              </button>
            );
          })}

          <button
            type="button"
            className="opcao-vocabulario gerenciar-vocabulario"
            data-testid="gerenciar-vocabularios"
            title={COPY.levels.manageTitle}
            onClick={() => {
              setOpen(false);
              onManage();
            }}
          >
            {COPY.levels.manage}
          </button>
        </div>
      ) : null}
    </div>
  );
}
