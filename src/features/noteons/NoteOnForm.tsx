import { useId, useRef, useState } from 'react';
import { ApiError } from '../../core/api';
import { COPY } from '../../core/vocabulary';
import { ErrorBanner } from '../../ui/ErrorBanner';
import { Modal } from '../../ui/Modal';
import { NOTEON_TITLE_MAX_LENGTH } from '../../../shared/validation/noteon';

export interface NoteOnFormInput {
  title: string;
  coverPath: string;
}

interface NoteOnFormProps {
  mode: 'create' | 'rename';
  initialTitle?: string;
  initialCoverPath?: string;
  onSubmit(input: NoteOnFormInput): Promise<void>;
  onDismiss(): void;
}

const ACTION_LABEL: Record<NoteOnFormProps['mode'], string> = {
  create: 'criar o NoteOn',
  rename: 'renomear o NoteOn'
};

/**
 * Formulário real do NoteOn. O nome é validado no domínio (a rota rejeita antes
 * de escrever) e o erro volta inline com `aria-invalid`/`aria-describedby`. A
 * capa é opcional: arquivo enviado para a pasta de mídia do app, ou URL http(s).
 */
export function NoteOnForm({
  mode,
  initialTitle = '',
  initialCoverPath = '',
  onSubmit,
  onDismiss
}: NoteOnFormProps) {
  const titleId = useId();
  const coverId = useId();
  const titleErrorId = `${titleId}-erro`;
  const coverErrorId = `${coverId}-erro`;
  const fileInput = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(initialTitle);
  const [coverPath, setCoverPath] = useState(initialCoverPath);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [writeError, setWriteError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  /** A capa passa pela mesma pasta de mídia do app, com a mesma checagem. */
  const uploadCover = async (file: File) => {
    setUploading(true);
    setCoverError(null);
    try {
      const response = await fetch('/api/media', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'x-noteon-filename': encodeURIComponent(file.name)
        },
        body: file
      });
      const payload = (await response.json()) as {
        media?: { path: string };
        message?: string;
        code?: string;
      };
      if (!response.ok) {
        throw new ApiError(response.status, payload.code ?? 'upload_failed', payload.message ?? '');
      }
      setCoverPath(payload.media?.path ?? '');
    } catch (error) {
      setCoverError(
        error instanceof ApiError
          ? error.message
          : 'Não foi possível copiar a capa para a pasta de mídia do app.'
      );
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (saving) return;
    if (!title.trim()) {
      setTitleError('Dê um nome ao NoteOn.');
      document.getElementById(titleId)?.focus();
      return;
    }
    setSaving(true);
    setTitleError(null);
    setCoverError(null);
    setWriteError(null);
    try {
      await onSubmit({ title: title.trim(), coverPath: coverPath.trim() });
    } catch (error) {
      // Falha de validação volta no campo; falha de escrita vira faixa dentro do
      // próprio formulário, com o que foi digitado intacto para reenviar.
      if (error instanceof ApiError && error.isValidation) {
        const forTitle = error.fieldMessage('title');
        const forCover = error.fieldMessage('coverPath');
        if (forCover) setCoverError(forCover);
        if (forTitle || !forCover) setTitleError(forTitle ?? error.message);
      } else {
        setWriteError(error);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={mode === 'create' ? COPY.noteons.formTitleCreate : COPY.noteons.formTitleRename}
      onDismiss={onDismiss}
      actions={[
        { label: COPY.common.cancel },
        {
          label: mode === 'create' ? 'Criar' : COPY.noteons.rename,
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
          <label htmlFor={titleId}>{COPY.noteons.fieldTitle}</label>
          <input
            id={titleId}
            name="title"
            type="text"
            maxLength={NOTEON_TITLE_MAX_LENGTH}
            autoComplete="off"
            value={title}
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? titleErrorId : undefined}
            placeholder={COPY.noteons.fieldTitlePlaceholder}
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
        <div className={`campo${coverError ? ' invalido' : ''}`}>
          <label htmlFor={coverId}>{COPY.noteons.fieldCover}</label>
          <div className="linha-capa">
            <input
              id={coverId}
              name="coverPath"
              type="text"
              autoComplete="off"
              value={coverPath}
              aria-invalid={coverError ? true : undefined}
              aria-describedby={coverError ? coverErrorId : undefined}
              placeholder={COPY.noteons.fieldCoverPlaceholder}
              onChange={(event) => {
                setCoverPath(event.target.value);
                if (coverError) setCoverError(null);
              }}
            />
            <input
              type="file"
              hidden
              accept="image/*"
              data-testid="seletor-de-capa"
              ref={fileInput}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadCover(file);
                event.target.value = '';
              }}
            />
            <button
              type="button"
              className="btn btn-ghost"
              data-testid="escolher-capa"
              disabled={uploading}
              onClick={() => fileInput.current?.click()}
            >
              {uploading ? COPY.noteons.uploadingCover : COPY.noteons.chooseCover}
            </button>
          </div>
          {coverError ? (
            <div className="erro-campo" id={coverErrorId}>
              {coverError}
            </div>
          ) : null}
        </div>
        {/* Enter no formulário grava; o botão de gate fica no rodapé do modal. */}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Modal>
  );
}
