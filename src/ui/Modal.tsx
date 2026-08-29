import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import './modal.css';

export interface ModalAction {
  label: string;
  /** `primary` é o gate (decisão humana); `danger` é a confirmação destrutiva. */
  intent?: 'primary' | 'danger' | 'ghost';
  onSelect?: () => void;
  /** Ação que valida antes de fechar mantém o modal aberto e fecha por conta própria. */
  keepOpen?: boolean;
}

interface ModalProps {
  title: string;
  consequence?: ReactNode;
  children?: ReactNode;
  actions: ModalAction[];
  onDismiss: () => void;
}

const INTENT_CLASS: Record<NonNullable<ModalAction['intent']>, string> = {
  primary: 'btn-primary',
  danger: 'btn-danger',
  ghost: 'btn-ghost'
};

/**
 * Modal do design system. O produto nunca usa `alert`, `confirm` ou `prompt`
 * nativos: toda confirmação destrutiva passa por aqui, com título nomeando o
 * alvo, uma linha de consequência e `Esc` cancelando.
 */
export function Modal({ title, consequence, children, actions, onDismiss }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onDismiss();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [onDismiss]);

  useEffect(() => {
    // Guardar quem abriu o modal e devolver o foco a ele no fim: fechar tem de
    // deixar o usuário exatamente onde estava, não no começo da página.
    const opener = document.activeElement as HTMLElement | null;
    const focusable = dialogRef.current?.querySelector<HTMLElement>(
      'input, textarea, select, button'
    );
    focusable?.focus();
    return () => {
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  return (
    <div
      className="modal-fundo"
      data-testid="modal"
      onMouseDown={(event) => {
        if (event.target !== event.currentTarget) return;
        // Sem `preventDefault`, o próprio `mousedown` no fundo joga o foco no
        // `body` depois de o modal já ter devolvido o foco a quem o abriu, e o
        // usuário perde o lugar onde estava.
        event.preventDefault();
        onDismiss();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={dialogRef}>
        <h2>{title}</h2>
        {consequence ? <p className="consequencia">{consequence}</p> : null}
        {children}
        <div className="acoes-modal">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className={`btn ${INTENT_CLASS[action.intent ?? 'ghost']}`}
              onClick={() => {
                if (action.keepOpen) {
                  action.onSelect?.();
                  return;
                }
                onDismiss();
                action.onSelect?.();
              }}
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
