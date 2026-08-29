import { useId, useState } from 'react';
import { ApiError, api } from '../../core/api';
import { COPY } from '../../core/vocabulary';
import { ErrorBanner } from '../../ui/ErrorBanner';
import { Modal } from '../../ui/Modal';
import { HighlightColorPicker } from './HighlightColorPicker';
import { HIGHLIGHT_LABEL_MAX_LENGTH } from '../../../shared/validation/highlight';
import type { HighlightColor, HighlightTier, NoteOnCatalog } from '../../../shared/types';

interface HighlightTiersFormProps {
  tiers: HighlightTier[];
  onSaved(catalog: NoteOnCatalog): void;
  onDismiss(): void;
}

/**
 * Nome e cor de cada nível de destaque, no modal do design system.
 *
 * O rótulo do nível vale por referência: renomeá-lo alcança todo NoteOn daquele
 * nível que não tenha rótulo próprio, e o servidor nunca copia o texto para
 * dentro de linha nenhuma (RULE-highlight-03).
 *
 * O campo nunca aparece em branco enquanto carrega, porque não há carregamento
 * próprio: os níveis chegam junto do catálogo, e o esqueleto e a faixa de erro
 * da lista já cobrem os dois estados (AC-highlight-17). Campo vazio aqui só
 * significa uma coisa: o autor apagou o texto, e isso é recusado antes de gravar.
 */
export function HighlightTiersForm({ tiers, onSaved, onDismiss }: HighlightTiersFormProps) {
  const fieldId = useId();
  const [draft, setDraft] = useState<HighlightTier[]>(tiers);
  const [errors, setErrors] = useState<Record<number, string>>({});
  const [writeError, setWriteError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const edit = (level: number, patch: Partial<HighlightTier>) =>
    setDraft((current) =>
      current.map((tier) => (tier.level === level ? { ...tier, ...patch } : tier))
    );

  const save = async () => {
    setSaving(true);
    setWriteError(null);
    setErrors({});
    try {
      // Os dois de uma vez: o servidor valida a lista inteira antes de escrever
      // qualquer coisa, então ou grava tudo ou nada fica no disco. Mandar um por
      // vez deixava o primeiro gravado com o segundo recusado, e a tela dizendo
      // que a gravação falhou (AC-highlight-14).
      onSaved(await api.put<NoteOnCatalog>('/api/highlight-tiers', { tiers: draft }));
      onDismiss();
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) {
        // A recusa nomeia o índice na lista enviada (`tiers.{index}.label`), e o
        // índice diz qual nível pintar — sem adivinhar qual campo era.
        const found: Record<number, string> = {};
        for (const entry of error.fields) {
          const index = Number(entry.field.split('.')[1]);
          const level = draft[index]?.level;
          if (level !== undefined && !(level in found)) found[level] = entry.message;
        }
        if (Object.keys(found).length) setErrors(found);
        else setWriteError(error);
      } else {
        setWriteError(error);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={COPY.highlight.tiersFormTitle}
      consequence={COPY.highlight.tiersFormBody}
      onDismiss={onDismiss}
      actions={[
        { label: COPY.common.cancel },
        {
          label: saving ? COPY.common.loading : COPY.highlight.save,
          intent: 'primary',
          keepOpen: true,
          onSelect: () => void save()
        }
      ]}
    >
      {writeError ? <ErrorBanner action="gravar os níveis de destaque" error={writeError} /> : null}

      {draft.map((tier) => {
        const levelName = COPY.highlight.levelNames[tier.level];
        const labelId = `${fieldId}-${tier.level}`;
        const errorId = `${labelId}-erro`;
        const error = errors[tier.level];
        return (
          <div className="highlight-tier" key={tier.level} data-testid={`nivel-${tier.level}`}>
            <div className={`campo${error ? ' invalido' : ''}`}>
              <label htmlFor={labelId}>{COPY.highlight.tierLabelField(levelName)}</label>
              <input
                id={labelId}
                type="text"
                value={tier.label}
                autoComplete="off"
                maxLength={HIGHLIGHT_LABEL_MAX_LENGTH}
                placeholder={COPY.highlight.tierLabelPlaceholder}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                onChange={(event) => edit(tier.level, { label: event.target.value })}
              />
              {error ? (
                <div className="erro-campo" id={errorId} role="alert">
                  {error}
                </div>
              ) : null}
            </div>

            <HighlightColorPicker
              levelName={levelName}
              color={tier.color}
              onPick={(color: HighlightColor) => edit(tier.level, { color })}
            />
          </div>
        );
      })}
    </Modal>
  );
}
