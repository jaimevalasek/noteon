import { useId, useState } from 'react';
import { ApiError } from '../../core/api';
import { COPY } from '../../core/vocabulary';
import { ErrorBanner } from '../../ui/ErrorBanner';
import { Modal } from '../../ui/Modal';
import {
  WORKSPACE_DESCRIPTION_MAX_LENGTH,
  WORKSPACE_TITLE_MAX_LENGTH
} from '../../../shared/validation/workspace';

export interface WorkspaceFormInput {
  title: string;
  description: string;
}

interface WorkspaceFormProps {
  mode: 'create' | 'edit';
  initialTitle?: string;
  initialDescription?: string;
  onSubmit(input: WorkspaceFormInput): Promise<void>;
  onDismiss(): void;
}

const ACTION_LABEL: Record<WorkspaceFormProps['mode'], string> = {
  create: 'criar o workspace',
  edit: 'gravar o workspace'
};

/**
 * Formulário do workspace, no mesmo desenho do `NoteOnForm`: nome validado no
 * domínio (a rota rejeita antes de escrever) e erro de volta inline com
 * `aria-invalid`/`aria-describedby`.
 *
 * Os dois modos mostram os dois campos. É o que sustenta a paridade entre criar
 * e editar: uma descrição que só a criação aceitasse ficaria congelada no dia em
 * que o autor mudasse o critério do espaço.
 */
export function WorkspaceForm({
  mode,
  initialTitle = '',
  initialDescription = '',
  onSubmit,
  onDismiss
}: WorkspaceFormProps) {
  const titleId = useId();
  const descriptionId = useId();
  const titleErrorId = `${titleId}-erro`;
  const descriptionErrorId = `${descriptionId}-erro`;

  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [writeError, setWriteError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (saving) return;
    if (!title.trim()) {
      setTitleError('Dê um nome ao workspace.');
      document.getElementById(titleId)?.focus();
      return;
    }
    setSaving(true);
    setTitleError(null);
    setDescriptionError(null);
    setWriteError(null);
    try {
      await onSubmit({ title: title.trim(), description: description.trim() });
    } catch (error) {
      // Validação volta no campo; falha de escrita vira faixa dentro do próprio
      // formulário, com o que foi digitado intacto para reenviar.
      if (error instanceof ApiError && error.isValidation) {
        const forTitle = error.fieldMessage('title');
        const forDescription = error.fieldMessage('description');
        if (forDescription) setDescriptionError(forDescription);
        if (forTitle || !forDescription) setTitleError(forTitle ?? error.message);
      } else {
        setWriteError(error);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={
        mode === 'create' ? COPY.workspaces.formTitleCreate : COPY.workspaces.formTitleEdit
      }
      onDismiss={onDismiss}
      actions={[
        { label: COPY.common.cancel },
        {
          label: mode === 'create' ? COPY.workspaces.formCreate : COPY.workspaces.formSave,
          intent: 'primary',
          keepOpen: true,
          onSelect: submit
        }
      ]}
    >
      {/* `noValidate`: quem rejeita é a validação de domínio, com erro inline. */}
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {writeError ? <ErrorBanner action={ACTION_LABEL[mode]} error={writeError} /> : null}

        <div className={`campo${titleError ? ' invalido' : ''}`}>
          <label htmlFor={titleId}>{COPY.workspaces.fieldTitle}</label>
          <input
            id={titleId}
            name="title"
            type="text"
            maxLength={WORKSPACE_TITLE_MAX_LENGTH}
            autoComplete="off"
            value={title}
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? titleErrorId : undefined}
            placeholder={COPY.workspaces.fieldTitlePlaceholder}
            onChange={(event) => {
              setTitle(event.target.value);
              if (titleError) setTitleError(null);
            }}
          />
          {titleError ? (
            <div className="erro-campo" id={titleErrorId}>
              {titleError}
            </div>
          ) : null}
        </div>

        <div className={`campo${descriptionError ? ' invalido' : ''}`}>
          <label htmlFor={descriptionId}>{COPY.workspaces.fieldDescription}</label>
          {/* `textarea`: a descrição é uma frase de critério, não um rótulo. */}
          <textarea
            id={descriptionId}
            name="description"
            rows={3}
            maxLength={WORKSPACE_DESCRIPTION_MAX_LENGTH}
            value={description}
            aria-invalid={descriptionError ? true : undefined}
            aria-describedby={descriptionError ? descriptionErrorId : undefined}
            placeholder={COPY.workspaces.fieldDescriptionPlaceholder}
            onChange={(event) => {
              setDescription(event.target.value);
              if (descriptionError) setDescriptionError(null);
            }}
          />
          {descriptionError ? (
            <div className="erro-campo" id={descriptionErrorId}>
              {descriptionError}
            </div>
          ) : null}
        </div>

        {/* Enter no formulário grava; o botão de gate fica no rodapé do modal. */}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}
