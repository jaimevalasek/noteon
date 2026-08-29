import { COPY } from '../../core/vocabulary';
import type { WorkspaceSummary } from '../../../shared/types';

interface WorkspacePickerProps {
  noteonId: string;
  title: string;
  workspaceId: string;
  workspaces: WorkspaceSummary[];
  onPick(workspaceId: string): void;
}

/**
 * O workspace do NoteOn, escolhido na própria linha do catálogo — o mesmo
 * seletor de um clique do `HighlightPicker`, e pelo mesmo motivo: quem move um
 * curso de gaveta não está editando o curso, está organizando a lista.
 *
 * Sem modal de confirmação de propósito: mover é edição rotineira e reversível,
 * e interceptar toda ação reversível ensina o autor a clicar sem ler
 * (`status-change-confirmation`).
 */
export function WorkspacePicker({
  noteonId,
  title,
  workspaceId,
  workspaces,
  onPick
}: WorkspacePickerProps) {
  return (
    <select
      className="workspace-picker"
      data-testid={`workspace-de-${noteonId}`}
      value={workspaceId}
      aria-label={COPY.workspaces.picker(title)}
      title={COPY.workspaces.pickerTitle}
      onChange={(event) => {
        if (event.target.value !== workspaceId) onPick(event.target.value);
      }}
    >
      {workspaces.map((workspace) => (
        <option key={workspace.id} value={workspace.id}>
          {workspace.title}
        </option>
      ))}
    </select>
  );
}
