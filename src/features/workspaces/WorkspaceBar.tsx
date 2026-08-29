import { COPY } from '../../core/vocabulary';
import type { WorkspaceSummary } from '../../../shared/types';
import './workspaces.css';

interface WorkspaceBarProps {
  workspaces: WorkspaceSummary[];
  /** Id do workspace que o catálogo está mostrando. */
  activeId: string;
  onSelect(workspaceId: string): void;
  onCreate(): void;
}

/**
 * A divisão do catálogo, numa faixa de abas. Mesmo desenho dos modos do NoteOn
 * aberto — `role="group"` e `aria-pressed` no botão da aba corrente —, porque é
 * a mesma pergunta: qual leitura desta lista estou vendo.
 *
 * A contagem entra na aba de propósito: é o número que decide se dá para apagar
 * o workspace, e escondê-lo obrigaria o autor a entrar em cada um para descobrir
 * onde os cursos estão.
 */
export function WorkspaceBar({ workspaces, activeId, onSelect, onCreate }: WorkspaceBarProps) {
  return (
    <div
      className="barra-workspaces"
      role="group"
      aria-label={COPY.workspaces.barLabel}
      data-testid="barra-workspaces"
    >
      {workspaces.map((workspace) => (
        <button
          key={workspace.id}
          type="button"
          className="aba-workspace"
          data-testid={`workspace-${workspace.id}`}
          aria-pressed={workspace.id === activeId}
          title={COPY.workspaces.tabTitle}
          aria-label={COPY.workspaces.tab(workspace.title, workspace.noteonCount)}
          onClick={() => onSelect(workspace.id)}
        >
          <span className="nome-workspace">{workspace.title}</span>
          <span className="contagem-workspace" aria-hidden="true">
            {workspace.noteonCount}
          </span>
        </button>
      ))}

      <button
        type="button"
        className="aba-workspace criar-workspace"
        data-testid="acao-criar-workspace"
        title={COPY.workspaces.createTitle}
        onClick={onCreate}
      >
        {COPY.workspaces.create}
      </button>
    </div>
  );
}
