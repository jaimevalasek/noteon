import { useId, useState } from 'react';
import { ApiError, api } from '../../core/api';
import { COPY } from '../../core/vocabulary';
import { ErrorBanner } from '../../ui/ErrorBanner';
import { Modal } from '../../ui/Modal';
import { LEVEL_NAME_MAX_LENGTH } from '../../../shared/validation/levelScheme';
import type { LevelNames, LevelSchemeSummary } from '../../../shared/types';
import './levelScheme.css';

interface LevelSchemesFormProps {
  schemes: LevelSchemeSummary[];
  /** Falha da exclusão, que acontece fora daqui e volta com o modal reaberto. */
  removeError?: unknown;
  onSaved(schemes: LevelSchemeSummary[]): void;
  onRemove(scheme: LevelSchemeSummary): void;
  onDismiss(): void;
}

interface Draft {
  /** Vazio na linha que ainda não existe no servidor. */
  id: string;
  names: LevelNames;
  noteonCount: number;
}

const KEY_NEW = 'novo';
const rowKey = (draft: Draft) => draft.id || KEY_NEW;

function toDraft(scheme: LevelSchemeSummary): Draft {
  return { id: scheme.id, names: [...scheme.names], noteonCount: scheme.noteonCount };
}

function changed(draft: Draft, schemes: LevelSchemeSummary[]): boolean {
  if (!draft.id) return true;
  const saved = schemes.find((scheme) => scheme.id === draft.id);
  return !saved || saved.names.some((name, level) => name !== draft.names[level]);
}

/**
 * Onde os vocabulários se gerenciam: cada linha é um vocabulário, com um campo
 * por nível.
 *
 * Cada ação é exatamente uma requisição — gravar uma linha, criar uma linha,
 * apagar uma linha. Não há botão único que grava a lista inteira de propósito:
 * a lista é variável, e um envio em lote deixaria metade dela no disco quando a
 * outra metade fosse recusada, que é o problema que `saveTiers` já resolve para
 * os dois níveis fixos do destaque (AC-highlight-14).
 *
 * Renomear vale por referência: o servidor nunca copia o texto para dentro de
 * NoteOn nenhum, então a renomeação alcança todo NoteOn que usa o vocabulário
 * (mesma disciplina de RULE-highlight-03).
 *
 * Apagar não acontece aqui: ele perde conteúdo e passa pelo modal do design
 * system, que a página monta no lugar deste — nenhum modal dentro de modal.
 */
export function LevelSchemesForm({
  schemes,
  removeError,
  onSaved,
  onRemove,
  onDismiss
}: LevelSchemesFormProps) {
  const fieldId = useId();
  const [drafts, setDrafts] = useState<Draft[]>(() => schemes.map(toDraft));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [writeError, setWriteError] = useState<unknown>(null);
  const [saving, setSaving] = useState<string | null>(null);

  const hasNewRow = drafts.some((draft) => !draft.id);

  const edit = (key: string, level: number, value: string) =>
    setDrafts((current) =>
      current.map((draft) => {
        if (rowKey(draft) !== key) return draft;
        const names = [...draft.names] as LevelNames;
        names[level] = value;
        return { ...draft, names };
      })
    );

  const addRow = () =>
    setDrafts((current) => [
      ...current,
      { id: '', names: [...COPY.levels.createNames] as LevelNames, noteonCount: 0 }
    ]);

  const save = async (draft: Draft) => {
    const key = rowKey(draft);
    setSaving(key);
    setWriteError(null);
    setErrors((current) => ({ ...current, [key]: '' }));
    try {
      const body = { names: draft.names };
      const payload = draft.id
        ? await api.patch<{ schemes: LevelSchemeSummary[] }>(`/api/level-schemes/${draft.id}`, body)
        : await api.post<{ schemes: LevelSchemeSummary[] }>('/api/level-schemes', body);

      // O servidor é a autoridade: a lista dele substitui os rascunhos, e com
      // ela chega o id da linha que acabou de nascer.
      setDrafts(payload.schemes.map(toDraft));
      onSaved(payload.schemes);
    } catch (error) {
      if (error instanceof ApiError && error.isValidation) {
        setErrors((current) => ({ ...current, [key]: error.message }));
      } else {
        setWriteError(error);
      }
    } finally {
      setSaving(null);
    }
  };

  return (
    <Modal
      title={COPY.levels.formTitle}
      consequence={COPY.levels.formBody}
      onDismiss={onDismiss}
      actions={[{ label: COPY.common.close }]}
    >
      {writeError ? <ErrorBanner action={COPY.levels.saveAction} error={writeError} /> : null}
      {removeError ? <ErrorBanner action={COPY.levels.removeAction} error={removeError} /> : null}

      <div className="lista-vocabularios">
        {drafts.map((draft) => {
          const key = rowKey(draft);
          const error = errors[key];
          const dirty = changed(draft, schemes);
          const errorId = `${fieldId}-${key}-erro`;
          // Só vocabulário sem uso é apagável, e nunca o último: o botão morto
          // diz o motivo, em vez de deixar o autor achar que o app quebrou.
          const blocked = draft.noteonCount
            ? COPY.levels.removeBlocked(draft.noteonCount)
            : schemes.length <= 1
              ? COPY.levels.removeLastTitle
              : '';

          return (
            <div
              className={`vocabulario-linha${error ? ' invalido' : ''}`}
              key={key}
              data-testid={`vocabulario-linha-${key}`}
            >
              <div className="vocabulario-campos">
                {draft.names.map((name, level) => (
                  <input
                    key={level}
                    type="text"
                    className="campo-nome-nivel"
                    data-testid={`nome-nivel-${key}-${level}`}
                    value={name}
                    autoComplete="off"
                    maxLength={LEVEL_NAME_MAX_LENGTH}
                    placeholder={COPY.levels.namePlaceholder(level + 1)}
                    aria-label={COPY.levels.nameField(level + 1, draft.names)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? errorId : undefined}
                    onChange={(event) => edit(key, level, event.target.value)}
                  />
                ))}
              </div>

              <div className="vocabulario-acoes">
                {/* O botão de gravar só aparece na linha que mudou: uma fileira
                    de botões idênticos sempre acesos não diz o que falta fazer. */}
                {dirty ? (
                  <button
                    type="button"
                    className="btn btn-suave gravar-vocabulario"
                    data-testid={`gravar-vocabulario-${key}`}
                    aria-label={COPY.levels.saveField(draft.names)}
                    disabled={saving === key}
                    onClick={() => void save(draft)}
                  >
                    {saving === key ? COPY.common.loading : COPY.levels.save}
                  </button>
                ) : null}

                <button
                  type="button"
                  className="btn btn-ghost apagar-vocabulario"
                  data-testid={`apagar-vocabulario-${key}`}
                  aria-label={COPY.levels.removeField(draft.names)}
                  title={blocked || COPY.levels.removeTitleShort}
                  disabled={Boolean(blocked) || !draft.id}
                  onClick={() => {
                    const saved = schemes.find((scheme) => scheme.id === draft.id);
                    if (saved) onRemove(saved);
                  }}
                >
                  {COPY.levels.remove}
                </button>
              </div>

              {error ? (
                <div className="erro-campo" id={errorId} role="alert">
                  {error}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        className="btn btn-ghost criar-vocabulario"
        data-testid="criar-vocabulario"
        title={COPY.levels.createTitle}
        // Um rascunho por vez: dois em branco ao mesmo tempo deixariam o autor
        // sem saber qual deles o `Gravar` da linha vizinha vai criar.
        disabled={hasNewRow}
        onClick={addRow}
      >
        {COPY.levels.create}
      </button>
    </Modal>
  );
}
