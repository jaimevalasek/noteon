import { useCallback, useEffect, useState } from 'react';
import { api } from '../../core/api';
import { navigate, routes, useRoute } from '../../core/router';
import { COPY } from '../../core/vocabulary';
import { ErrorBanner } from '../../ui/ErrorBanner';
import { LoadingSkeleton } from '../../ui/LoadingSkeleton';
import { Modal } from '../../ui/Modal';
import { useToast } from '../../ui/Toast';
import { NoteOnForm } from './NoteOnForm';
import { CoverThumb } from './CoverThumb';
import { HighlightPicker } from './HighlightPicker';
import { HighlightBadge } from './HighlightBadge';
import { HighlightTiersForm } from './HighlightTiersForm';
import { WorkspaceBar } from '../workspaces/WorkspaceBar';
import { WorkspaceForm } from '../workspaces/WorkspaceForm';
import { WorkspacePicker } from '../workspaces/WorkspacePicker';
import { HIGHLIGHT_LABEL_MAX_LENGTH } from '../../../shared/validation/highlight';
import type {
  HighlightLevel,
  HighlightTier,
  NoteOnCatalog,
  NoteOnSummary,
  WorkspaceSummary
} from '../../../shared/types';
import './noteons.css';

type Dialog =
  | { kind: 'none' }
  | { kind: 'create' }
  | { kind: 'rename'; noteon: NoteOnSummary }
  | { kind: 'delete'; noteon: NoteOnSummary }
  | { kind: 'tiers' }
  | { kind: 'label'; noteon: NoteOnSummary }
  | { kind: 'workspace-create' }
  | { kind: 'workspace-edit'; workspace: WorkspaceSummary }
  | { kind: 'workspace-delete'; workspace: WorkspaceSummary };

/**
 * O rótulo que a linha mostra: o próprio do NoteOn quando existe, senão o padrão
 * do nível. A resolução mora aqui, e não no banco, porque copiar o rótulo do
 * nível para dentro do NoteOn faria a renomeação seguinte deixar de alcançar
 * quem já estava destacado (RULE-highlight-03).
 */
function resolveLabel(noteon: NoteOnSummary, tier: HighlightTier | undefined): string {
  return noteon.highlightLabel.trim() || tier?.label || '';
}

export function NoteOnListPage() {
  const route = useRoute();
  // O workspace pedido mora na rota; quem decide qual existe é o servidor, e a
  // tela adota o `workspaceId` que ele devolve.
  const requestedWorkspace = route?.params.workspace ?? '';

  const [noteons, setNoteons] = useState<NoteOnSummary[] | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceSummary[]>([]);
  const [workspaceId, setWorkspaceId] = useState('');
  const [tiers, setTiers] = useState<HighlightTier[]>([]);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [writeError, setWriteError] = useState<{ action: string; error: unknown } | null>(null);
  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' });
  /** Rascunho do rótulo próprio enquanto o modal daquele NoteOn está aberto. */
  const [ownLabel, setOwnLabel] = useState('');
  const toast = useToast();

  /** Uma resposta pinta a barra, a descrição, a lista e os níveis de uma vez. */
  const adopt = useCallback((payload: NoteOnCatalog) => {
    setWorkspaces(payload.workspaces);
    setWorkspaceId(payload.workspaceId);
    setNoteons(payload.noteons);
    setTiers(payload.tiers);
  }, []);

  const load = useCallback(async () => {
    try {
      // Catálogo inteiro numa resposta: sem os níveis a lista pintaria sem
      // destaque e se recolocaria depois (AC-highlight-18); sem os workspaces a
      // barra saltaria em seguida, pelo mesmo motivo.
      const query = requestedWorkspace
        ? `?workspace=${encodeURIComponent(requestedWorkspace)}`
        : '';
      adopt(await api.get<NoteOnCatalog>(`/api/noteons${query}`));
      setLoadError(null);
    } catch (error) {
      setLoadError(error);
    }
  }, [adopt, requestedWorkspace]);

  useEffect(() => {
    void load();
  }, [load]);

  const runWrite = async (action: string, work: () => Promise<void>) => {
    try {
      setWriteError(null);
      await work();
      await load();
    } catch (error) {
      setWriteError({ action, error });
      throw error;
    }
  };

  if (loadError) {
    return (
      <div className="pagina">
        <ErrorBanner action="carregar os NoteOns" error={loadError} onRetry={() => void load()} />
      </div>
    );
  }

  if (!noteons) return <LoadingSkeleton />;

  const tierOf = (noteon: NoteOnSummary) =>
    tiers.find((tier) => tier.level === noteon.highlight);

  /** O workspace que esta tela está mostrando, resolvido pelo servidor. */
  const active = workspaces.find((workspace) => workspace.id === workspaceId) ?? null;

  /**
   * Marcar grava e adota o catálogo reordenado que o servidor devolve, sem
   * recarregar: o NoteOn muda de faixa na hora (AC-highlight-01). Na falha, a
   * faixa de erro nomeia a ação e a lista continua exatamente como está.
   */
  const setHighlight = async (noteon: NoteOnSummary, level: HighlightLevel) => {
    try {
      setWriteError(null);
      // Só o nível: o rótulo próprio não vem no envio, então fica como está.
      // Reenviá-lo era o que escondia o buraco do servidor, onde campo ausente
      // apagava o rótulo em vez de preservá-lo (RULE-highlight-05).
      adopt(
        await api.patch<NoteOnCatalog>(`/api/noteons/${noteon.id}/highlight`, {
          highlight: level
        })
      );
    } catch (error) {
      setWriteError({ action: 'destacar o NoteOn', error });
    }
  };

  /**
   * Move o NoteOn de workspace. Grava direto, sem modal: é edição rotineira e
   * reversível, e a resposta é o catálogo da origem — o NoteOn some da lista
   * que o autor está olhando, que é exatamente o que acabou de acontecer.
   */
  const moveToWorkspace = async (noteon: NoteOnSummary, target: string) => {
    try {
      setWriteError(null);
      adopt(
        await api.patch<NoteOnCatalog>(`/api/noteons/${noteon.id}/workspace`, {
          workspaceId: target
        })
      );
      const destination = workspaces.find((workspace) => workspace.id === target);
      if (destination) toast.push(COPY.workspaces.moved(destination.title));
    } catch (error) {
      setWriteError({ action: 'mover o NoteOn de workspace', error });
    }
  };

  /** Trocar de aba é navegação: a rota guarda o lugar e o efeito recarrega. */
  const openWorkspace = (target: string) => navigate(routes.noteons(target));

  const removeWorkspace = async (workspace: WorkspaceSummary) => {
    try {
      setWriteError(null);
      adopt(await api.delete<NoteOnCatalog>(`/api/workspaces/${workspace.id}`));
      setDialog({ kind: 'none' });
      toast.push(COPY.workspaces.deleted);
      // A rota apontava para o workspace que acabou de sair: volta ao catálogo
      // sem query, para o servidor resolver a casa de novo.
      navigate(routes.noteons());
    } catch (error) {
      setDialog({ kind: 'none' });
      setWriteError({ action: 'apagar o workspace', error });
    }
  };

  /** O rótulo próprio grava pela mesma rota do destaque: é campo do NoteOn. */
  const saveOwnLabel = async (noteon: NoteOnSummary, label: string) => {
    try {
      setWriteError(null);
      adopt(
        await api.patch<NoteOnCatalog>(`/api/noteons/${noteon.id}/highlight`, {
          highlight: noteon.highlight,
          highlightLabel: label
        })
      );
      toast.push(COPY.highlight.ownLabelSaved);
    } catch (error) {
      setWriteError({ action: 'gravar o rótulo do NoteOn', error });
    }
  };

  return (
    <div className="pagina" data-testid="noteons-lista">
      <div className="eyebrow batuta">{COPY.noteons.eyebrow}</div>
      <h1>{COPY.noteons.heading}</h1>

      {writeError ? <ErrorBanner action={writeError.action} error={writeError.error} /> : null}

      <WorkspaceBar
        workspaces={workspaces}
        activeId={workspaceId}
        onSelect={openWorkspace}
        onCreate={() => setDialog({ kind: 'workspace-create' })}
      />

      {/* A descrição é o que distingue um workspace de um rótulo: ela fica onde
          o autor a lê antes de olhar a lista, e leva junto as ações do próprio
          workspace. Editar e apagar ficam aqui, e não na barra do catálogo,
          porque agem sobre este espaço — misturá-las com "Criar NoteOn" fazia
          quatro botões de mesmo peso disputarem a mesma fileira. */}
      {active ? (
        <div className="linha-workspace">
          <p
            className={`sub descricao-workspace${active.description ? '' : ' vazia'}`}
            data-testid="descricao-workspace"
          >
            {active.description || COPY.workspaces.noDescription}
          </p>
          <div className="acoes-workspace">
            <button
              type="button"
              data-testid="acao-editar-workspace"
              title={COPY.workspaces.editTitle}
              onClick={() => setDialog({ kind: 'workspace-edit', workspace: active })}
            >
              {COPY.workspaces.edit}
            </button>
            <button
              type="button"
              data-testid="acao-apagar-workspace"
              // Só workspace vazio é apagável, e o último nunca. O botão morto
              // diz o motivo: um controle desabilitado e mudo é o que faz o
              // autor achar que o app quebrou.
              disabled={active.noteonCount > 0 || workspaces.length <= 1}
              title={
                active.noteonCount
                  ? COPY.workspaces.removeBlocked(active.noteonCount)
                  : workspaces.length <= 1
                    ? COPY.workspaces.removeLastTitle
                    : COPY.workspaces.removeTitleShort
              }
              onClick={() => setDialog({ kind: 'workspace-delete', workspace: active })}
            >
              {COPY.workspaces.remove}
            </button>
          </div>
        </div>
      ) : null}

      <div className="acoes-topo">
        <button
          type="button"
          className="btn btn-primary"
          data-testid="acao-criar-noteon"
          onClick={() => setDialog({ kind: 'create' })}
        >
          {COPY.noteons.create}
        </button>
        <button
          type="button"
          className="btn btn-suave"
          data-testid="acao-niveis-destaque"
          title={COPY.highlight.configureTitle}
          onClick={() => setDialog({ kind: 'tiers' })}
        >
          {COPY.highlight.configure}
        </button>
      </div>

      {noteons.length ? (
        <div className="lista-noteons">
          {noteons.map((noteon) => (
            <div
              className="linha-noteon"
              key={noteon.id}
              data-testid={`noteon-${noteon.id}`}
              data-highlight={noteon.highlight}
              data-color={tierOf(noteon)?.color}
            >
              <CoverThumb coverPath={noteon.coverPath} title={noteon.title} />
              <div className="info">
                <div className="nome">{noteon.title}</div>
                <div className="meta">
                  {noteon.highlight ? (
                    <HighlightBadge
                      label={resolveLabel(noteon, tierOf(noteon))}
                      color={tierOf(noteon)?.color ?? 'smoke'}
                    />
                  ) : null}
                  <span>{COPY.noteons.lineCount(noteon.nodeCount)}</span>
                  {/* O progresso aparece só quando há algo a relatar: o card de
                      quem usa o NoteOn só como estrutura fica igual ao de hoje
                      (RULE-check-08). */}
                  {noteon.checkedCount ? (
                    <span data-testid={`progresso-${noteon.id}`}>
                      {COPY.check.progress(noteon.checkedCount, noteon.checkableCount)}
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="acoes">
                {workspaces.length > 1 ? (
                  <WorkspacePicker
                    noteonId={noteon.id}
                    title={noteon.title}
                    workspaceId={noteon.workspaceId}
                    workspaces={workspaces}
                    onPick={(target) => void moveToWorkspace(noteon, target)}
                  />
                ) : null}
                <HighlightPicker
                  noteonId={noteon.id}
                  title={noteon.title}
                  level={noteon.highlight}
                  onPick={(level) => void setHighlight(noteon, level)}
                />
                <button
                  type="button"
                  className="btn btn-suave"
                  data-testid={`abrir-${noteon.id}`}
                  onClick={() => navigate(routes.noteon(noteon.id))}
                >
                  {COPY.noteons.open}
                </button>
                {noteon.highlight ? (
                  <button
                    type="button"
                    data-testid={`rotulo-${noteon.id}`}
                    title={COPY.highlight.ownLabelTitle}
                    onClick={() => {
                      setOwnLabel(noteon.highlightLabel);
                      setDialog({ kind: 'label', noteon });
                    }}
                  >
                    {COPY.highlight.ownLabel}
                  </button>
                ) : null}
                <button type="button" onClick={() => setDialog({ kind: 'rename', noteon })}>
                  {COPY.noteons.rename}
                </button>
                <button type="button" onClick={() => setDialog({ kind: 'delete', noteon })}>
                  {COPY.noteons.remove}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="vazio" data-testid="estado-vazio-noteons">
          {/* Um workspace vazio ao lado de outros que têm cursos não é "nenhum
              NoteOn ainda": o texto tem de dizer qual dos dois é o caso. */}
          <h2>{workspaces.length > 1 ? COPY.workspaces.emptyTitle : COPY.noteons.emptyTitle}</h2>
          <p>{workspaces.length > 1 ? COPY.workspaces.emptyBody : COPY.noteons.emptyBody}</p>
          <button
            type="button"
            className="btn btn-primary"
            data-testid="criar-primeiro-noteon"
            onClick={() => setDialog({ kind: 'create' })}
          >
            {COPY.noteons.createFirst}
          </button>
        </div>
      )}

      {dialog.kind === 'create' ? (
        <NoteOnForm
          mode="create"
          onDismiss={() => setDialog({ kind: 'none' })}
          onSubmit={async (input) => {
            // O workspace aberto vai no envio: o servidor não guarda em qual
            // espaço o autor está, e sem isso o NoteOn nasceria no primeiro.
            const payload = await api.post<{ noteon: { id: string } }>('/api/noteons', {
              ...input,
              workspaceId
            });
            setDialog({ kind: 'none' });
            toast.push(COPY.noteons.created);
            navigate(routes.noteon(payload.noteon.id));
          }}
        />
      ) : null}

      {dialog.kind === 'rename' ? (
        <NoteOnForm
          mode="rename"
          initialTitle={dialog.noteon.title}
          initialCoverPath={dialog.noteon.coverPath}
          onDismiss={() => setDialog({ kind: 'none' })}
          onSubmit={async (input) => {
            await api.patch(`/api/noteons/${dialog.noteon.id}`, input);
            setDialog({ kind: 'none' });
            toast.push(COPY.noteons.renamed);
            await load();
          }}
        />
      ) : null}

      {dialog.kind === 'tiers' ? (
        <HighlightTiersForm
          tiers={tiers}
          onSaved={(catalog) => {
            adopt(catalog);
            toast.push(COPY.highlight.tiersSaved);
          }}
          onDismiss={() => setDialog({ kind: 'none' })}
        />
      ) : null}

      {/* Rótulo próprio deste NoteOn. Apagar é ação nomeada e distinta de tirar
          o destaque: tirar guarda o texto, apagar não (RULE-highlight-05). */}
      {dialog.kind === 'label' ? (
        <Modal
          title={COPY.highlight.ownLabelFormTitle(dialog.noteon.title)}
          consequence={COPY.highlight.ownLabelFormBody}
          onDismiss={() => setDialog({ kind: 'none' })}
          actions={[
            { label: COPY.common.cancel },
            {
              label: COPY.highlight.ownLabelDelete,
              intent: 'danger',
              onSelect: () => void saveOwnLabel(dialog.noteon, '')
            },
            {
              label: COPY.highlight.ownLabelSave,
              intent: 'primary',
              onSelect: () => void saveOwnLabel(dialog.noteon, ownLabel)
            }
          ]}
        >
          <div className="campo">
            <label htmlFor="rotulo-proprio">{COPY.highlight.ownLabelField}</label>
            <input
              id="rotulo-proprio"
              type="text"
              value={ownLabel}
              autoComplete="off"
              maxLength={HIGHLIGHT_LABEL_MAX_LENGTH}
              placeholder={COPY.highlight.ownLabelPlaceholder}
              onChange={(event) => setOwnLabel(event.target.value)}
            />
          </div>
        </Modal>
      ) : null}

      {dialog.kind === 'workspace-create' ? (
        <WorkspaceForm
          mode="create"
          onDismiss={() => setDialog({ kind: 'none' })}
          onSubmit={async (input) => {
            const payload = await api.post<NoteOnCatalog>('/api/workspaces', input);
            setDialog({ kind: 'none' });
            toast.push(COPY.workspaces.created);
            // O servidor devolve o catálogo já aberto no workspace novo; a rota
            // acompanha para recarregar reabrir nele.
            navigate(routes.noteons(payload.workspaceId));
          }}
        />
      ) : null}

      {dialog.kind === 'workspace-edit' ? (
        <WorkspaceForm
          mode="edit"
          initialTitle={dialog.workspace.title}
          initialDescription={dialog.workspace.description}
          onDismiss={() => setDialog({ kind: 'none' })}
          onSubmit={async (input) => {
            adopt(await api.patch<NoteOnCatalog>(`/api/workspaces/${dialog.workspace.id}`, input));
            setDialog({ kind: 'none' });
            toast.push(COPY.workspaces.saved);
          }}
        />
      ) : null}

      {/* Apagar workspace passa pelo modal do design system como toda exclusão
          do produto. Só chega aqui workspace vazio, então a consequência é
          exatamente essa: nenhum NoteOn vai junto. */}
      {dialog.kind === 'workspace-delete' ? (
        <Modal
          title={COPY.workspaces.removeTitle(dialog.workspace.title)}
          consequence={COPY.workspaces.removeConsequence}
          onDismiss={() => setDialog({ kind: 'none' })}
          actions={[
            { label: COPY.common.cancel },
            {
              label: COPY.workspaces.removeConfirm,
              intent: 'danger',
              onSelect: () => void removeWorkspace(dialog.workspace)
            }
          ]}
        />
      ) : null}

      {dialog.kind === 'delete' ? (
        <Modal
          title={COPY.noteons.deleteTitle(dialog.noteon.title)}
          consequence={COPY.noteons.deleteConsequence(dialog.noteon.nodeCount)}
          onDismiss={() => setDialog({ kind: 'none' })}
          actions={[
            { label: COPY.common.cancel },
            {
              label: COPY.noteons.deleteConfirm,
              intent: 'danger',
              onSelect: () =>
                void runWrite('apagar o NoteOn', async () => {
                  await api.delete(`/api/noteons/${dialog.noteon.id}`);
                  toast.push(COPY.noteons.deleted);
                })
            }
          ]}
        />
      ) : null}
    </div>
  );
}
