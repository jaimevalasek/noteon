import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, api } from '../../core/api';
import { goBack, navigate, routes } from '../../core/router';
import { COPY, LEVEL_NAMES } from '../../core/vocabulary';
import { useOpenNoteOn } from '../../core/store';
import { ErrorBanner } from '../../ui/ErrorBanner';
import { LoadingSkeleton } from '../../ui/LoadingSkeleton';
import { Modal } from '../../ui/Modal';
import { LevelSchemesForm } from './LevelSchemesForm';
import { OutlineLine } from './OutlineLine';
import type { OutlineLineActions } from './OutlineLine';
import { CheckLine } from './CheckLine';
import type { CheckLineActions } from './CheckLine';
import { MediaModal } from './MediaModal';
import { useOutlineAutosave } from './useOutlineAutosave';
import {
  canIndent,
  canMoveDown,
  canMoveUp,
  canOutdent,
  descendantCount,
  insertAfterSubtree,
  isEmptyLine,
  moveNode,
  outlineNumbers,
  removeSubtree,
  shiftDepth
} from './outlineTree';
import { OUTLINE_MAX_NODES } from '../../../shared/validation/outline';
import { checkStates, markedBelow, workBelow } from '../../../shared/checkRollup';
import { checkProgress } from '../../../shared/checkTree';
import { VIEW_MODES } from '../../../shared/types';
import type { LevelSchemeSummary, OutlineNode, ViewMode } from '../../../shared/types';
import './outline.css';

interface OutlinePageProps {
  noteonId: string;
}

/**
 * Linha nova, sem id: quem cunha o id é o servidor. A linha só aparece na tela
 * quando a lista persistida volta, já com o id definitivo.
 */
function newLine(depth: number): OutlineNode {
  return {
    id: '',
    title: '',
    depth,
    // O estilo sai do nível no servidor (RULE-noteon-04); este é só o valor
    // que atravessa a validação até lá.
    style: 'text',
    styleLocked: false,
    description: '',
    mediaUrl: '',
    checked: false,
    position: 0
  };
}

/** Rótulo de cada modo, na ordem em que o cabeçalho os mostra. */
const MODE_LABELS: Record<ViewMode, { label: string; title: string }> = {
  outline: { label: COPY.check.outlineMode, title: COPY.check.outlineModeTitle },
  check: { label: COPY.check.checkMode, title: COPY.check.checkModeTitle }
};

/** Põe o cursor no título da linha recém-criada, onde quer que ela esteja. */
function focusLine(nodeId: string | null): void {
  const line = useOpenNoteOn.getState().nodes.findIndex((node) => node.id === nodeId) + 1;
  document
    .querySelector<HTMLInputElement>(`[data-testid="linha-${line}"] input.titulo-linha`)
    ?.focus();
}

/**
 * O NoteOn aberto. O `h1` da tela é o nome dele — por isso nenhuma linha da
 * estrutura nasce `h1` (RULE-noteon-04).
 */
export function OutlinePage({ noteonId }: OutlinePageProps) {
  const noteon = useOpenNoteOn((state) => state.noteon);
  const nodes = useOpenNoteOn((state) => state.nodes);
  const schemes = useOpenNoteOn((state) => state.schemes);
  const activeSchemeId = useOpenNoteOn((state) => state.noteon?.levelSchemeId ?? '');
  const setSchemes = useOpenNoteOn((state) => state.setSchemes);
  const status = useOpenNoteOn((state) => state.status);
  const error = useOpenNoteOn((state) => state.error);
  const open = useOpenNoteOn((state) => state.open);
  const clear = useOpenNoteOn((state) => state.clear);

  const {
    saving,
    error: writeError,
    applyStructure,
    patchNode,
    setViewMode,
    setLevelScheme,
    setChecked
  } = useOutlineAutosave(noteonId);
  const [confirmRemove, setConfirmRemove] = useState<number | null>(null);
  /**
   * A área de gerenciamento e a confirmação de apagar são irmãs, nunca aninhadas:
   * apagar troca um modal pelo outro e volta — modal dentro de modal prende o
   * foco em dois lugares ao mesmo tempo.
   */
  const [schemesOpen, setSchemesOpen] = useState(false);
  const [confirmSchemeRemove, setConfirmSchemeRemove] = useState<LevelSchemeSummary | null>(null);
  const [schemeError, setSchemeError] = useState<unknown>(null);
  const [confirmDeleteDescription, setConfirmDeleteDescription] = useState<number | null>(null);
  /** Linha cuja desmarcação está esperando confirmação, por índice na lista. */
  const [confirmUncheck, setConfirmUncheck] = useState<number | null>(null);
  // Descrições reveladas nesta sessão, por id de linha — nunca por índice, para
  // mover ou remover uma linha não transferir a revelação para a vizinha.
  const [openDescriptions, setOpenDescriptions] = useState<ReadonlySet<string>>(() => new Set());
  const [openMediaFields, setOpenMediaFields] = useState<ReadonlySet<string>>(() => new Set());
  // A mídia aberta é guardada pelo id da linha, não pela posição dela: mover ou
  // remover uma linha com o modal aberto não pode trocar o vídeo por baixo.
  const [playing, setPlaying] = useState<string | null>(null);

  // Recarregar na rota de um NoteOn reabre aquele NoteOn (AC-noteon-36).
  useEffect(() => {
    void open(noteonId);
    return () => clear();
  }, [noteonId, open, clear]);

  const removeLine = useCallback(
    (index: number) => {
      void applyStructure(removeSubtree(useOpenNoteOn.getState().nodes, index));
      setConfirmRemove(null);
    },
    [applyStructure]
  );

  const deleteDescription = useCallback(
    (index: number) => {
      const node = useOpenNoteOn.getState().nodes[index];
      if (node) {
        patchNode(node.id, { description: '' });
        // Apagar devolve a linha ao estado de quem nunca teve descrição. Deixar
        // o campo aberto e vazio faria apagar parecer esconder, que é a
        // confusão que RULE-noteon-06 existe para evitar.
        setOpenDescriptions((revealed) => {
          const next = new Set(revealed);
          next.delete(node.id);
          return next;
        });
      }
      setConfirmDeleteDescription(null);
    },
    [patchNode]
  );

  /**
   * As ações são criadas uma vez e leem a lista corrente no momento da chamada.
   * Fechar sobre `nodes` faria um objeto novo a cada render e derrubaria a
   * memoização da linha, que é o que mantém 300 linhas editáveis.
   */
  const actions = useMemo<OutlineLineActions>(() => {
    const current = () => useOpenNoteOn.getState().nodes;

    const addAt = async (afterIndex: number | null) => {
      const list = current();
      if (list.length >= OUTLINE_MAX_NODES) return;
      // A linha nova nasce irmã da última escrita: quem está listando subitens
      // não devia ter de recuar cada linha.
      const next =
        afterIndex === null
          ? [...list, newLine(0)]
          : insertAfterSubtree(list, afterIndex, newLine(list[afterIndex].depth));
      focusLine(await applyStructure(next));
    };

    return {
      onTitleChange: (nodeId, title) => patchNode(nodeId, { title }),
      // Escolher à mão trava o estilo: daí em diante trocar o nível não o
      // reescreve mais (RULE-noteon-05).
      onStylePick: (nodeId, style) => patchNode(nodeId, { style, styleLocked: true }),
      onAddBelow: (index) => void addAt(index),
      onIndent: (index) => void applyStructure(shiftDepth(current(), index, 1)),
      onOutdent: (index) => void applyStructure(shiftDepth(current(), index, -1)),
      onMoveUp: (index) => void applyStructure(moveNode(current(), index, -1)),
      onMoveDown: (index) => void applyStructure(moveNode(current(), index, 1)),
      onRemove: (index) => {
        // Linha vazia, sem filhos, descrição e link não perde conteúdo: sai na
        // hora, sem modal (AC-noteon-38).
        if (isEmptyLine(current(), index)) removeLine(index);
        else setConfirmRemove(index);
      },
      onLevelSchemePick: (levelSchemeId) => setLevelScheme(levelSchemeId),
      onManageLevelSchemes: () => setSchemesOpen(true),
      onDescriptionToggle: (nodeId, shouldOpen) =>
        setOpenDescriptions((revealed) => {
          const next = new Set(revealed);
          if (shouldOpen) next.add(nodeId);
          else next.delete(nodeId);
          return next;
        }),
      onDescriptionChange: (nodeId, description) => patchNode(nodeId, { description }),
      onDescriptionDelete: (nodeId) =>
        setConfirmDeleteDescription(current().findIndex((node) => node.id === nodeId)),
      onMediaToggle: (nodeId, shouldOpen) =>
        setOpenMediaFields((revealed) => {
          const next = new Set(revealed);
          if (shouldOpen) next.add(nodeId);
          else next.delete(nodeId);
          return next;
        }),
      onMediaChange: (nodeId, mediaUrl) => patchNode(nodeId, { mediaUrl }),
      onMediaOpen: (nodeId) => setPlaying(nodeId)
    };
  }, [applyStructure, patchNode, removeLine, setLevelScheme]);

  /**
   * As ações do modo Check, no mesmo desenho estável das da estrutura: elas leem
   * a lista corrente no momento do clique em vez de fechar sobre `nodes`.
   */
  const uncheck = useCallback(
    (index: number) => {
      const node = useOpenNoteOn.getState().nodes[index];
      if (node) setChecked(node.id, false);
      setConfirmUncheck(null);
    },
    [setChecked]
  );

  const checkActions = useMemo<CheckLineActions>(
    () => ({
      onToggleCheck: (index) => {
        const list = useOpenNoteOn.getState().nodes;
        const node = list[index];
        if (!node) return;

        const state = checkStates(list)[index];
        if (!state) return;

        // Marcar só avança, então nunca intercepta (BR-check-09). Desmarcar
        // apaga qual linha estava marcada, e marcar de novo marca a subárvore
        // inteira: com mais de uma marcação abaixo, pergunta antes de escrever.
        if (state !== 'checked') {
          setChecked(node.id, true);
          return;
        }
        if (markedBelow(list, index) > 1) setConfirmUncheck(index);
        else uncheck(index);
      },
      onMediaOpen: (nodeId) => setPlaying(nodeId)
    }),
    [setChecked, uncheck]
  );

  const addFirstLine = useCallback(async () => {
    focusLine(await applyStructure([newLine(0)]));
  }, [applyStructure]);

  /**
   * Como **este** NoteOn chama os três níveis. Resolvido uma vez por render da
   * página, e não por linha: com 300 linhas, procurar o vocabulário dentro de
   * cada uma seria 300 buscas na mesma lista.
   *
   * A identidade do array importa: ela desce para toda linha memoizada, e
   * `adoptSchemes` no store é o que a mantém estável entre gravações
   * (AC-noteon-37). Vocabulário desconhecido cai no primeiro, e lista vazia
   * (primeiro render, antes da resposta) cai no padrão do produto.
   */
  const levelNames = useMemo<readonly string[]>(() => {
    const chosen = schemes.find((scheme) => scheme.id === activeSchemeId);
    return chosen?.names ?? schemes[0]?.names ?? LEVEL_NAMES;
  }, [schemes, activeSchemeId]);

  const removeScheme = useCallback(
    async (scheme: LevelSchemeSummary) => {
      setSchemeError(null);
      try {
        const payload = await api.delete<{ schemes: LevelSchemeSummary[] }>(
          `/api/level-schemes/${scheme.id}`
        );
        setSchemes(payload.schemes);
      } catch (failure) {
        setSchemeError(failure);
      }
      setConfirmSchemeRemove(null);
      // Volta para a área de gerenciamento: quem apagou um vocabulário estava no
      // meio de organizá-los, não saindo da tela.
      setSchemesOpen(true);
    },
    [setSchemes]
  );

  if (status === 'error') {
    // Rota que aponta para um NoteOn apagado é caso nomeado, não tela em branco.
    if (error instanceof ApiError && error.status === 404) {
      return (
        <div className="pagina">
          <div className="vazio" data-testid="noteon-inexistente">
            <h2>{COPY.noteons.notFoundTitle}</h2>
            <p>{COPY.noteons.notFoundBody}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate(routes.noteons())}
            >
              {COPY.nav.backToNoteons}
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="pagina">
        <ErrorBanner
          action="carregar este NoteOn"
          error={error}
          onRetry={() => void open(noteonId)}
        />
      </div>
    );
  }

  if (status !== 'ready' || !noteon) return <LoadingSkeleton />;

  // Numeração de leitura e estado das caixas, calculados uma vez por render da
  // lista — a mesma lista pinta os dois.
  const numbers = outlineNumbers(nodes);
  const mode = noteon.viewMode;
  const states = mode === 'check' ? checkStates(nodes) : [];
  // O contador sai da mesma lista que pinta as caixas, então ele anda na mesma
  // interação da marcação, sem ida ao servidor.
  const progress = mode === 'check' ? checkProgress(nodes) : null;
  const removeTarget = confirmRemove === null ? null : nodes[confirmRemove];
  const uncheckTarget = confirmUncheck === null ? null : nodes[confirmUncheck];
  const descriptionTarget =
    confirmDeleteDescription === null ? null : nodes[confirmDeleteDescription];
  const playingIndex = playing === null ? -1 : nodes.findIndex((node) => node.id === playing);
  const playingTarget = playingIndex < 0 ? null : nodes[playingIndex];

  return (
    <div className="pagina" data-testid="noteon-estrutura">
      <nav className="outline-navigation" aria-label="Navegação deste NoteOn">
        <button
          type="button"
          className="voltar"
          onClick={() => goBack(routes.noteons(noteon.workspaceId))}
        >
          {COPY.nav.back}
        </button>
        <button type="button" className="voltar" onClick={() => navigate(routes.noteons())}>
          {COPY.nav.backToNoteons}
        </button>
      </nav>

      <div className="cabecalho-estrutura">
        <h1>{noteon.title}</h1>
        {/* Os dois modos de leitura do mesmo NoteOn. Nenhuma rota nova e
            nenhuma tela nova: o que muda é como esta lista é lida. */}
        <div
          className="modos-noteon"
          role="group"
          aria-label={COPY.check.modeGroup}
          data-testid="modos-noteon"
        >
          {VIEW_MODES.map((candidate) => (
            <button
              key={candidate}
              type="button"
              className="modo-noteon"
              data-testid={`modo-${candidate}`}
              aria-pressed={mode === candidate}
              title={MODE_LABELS[candidate].title}
              onClick={() => setViewMode(candidate)}
            >
              {MODE_LABELS[candidate].label}
            </button>
          ))}
        </div>
        {/* Quanto do curso já foi marcado. Sem linha de trabalho não há o que
            relatar, e um "0 de 0" seria ruído — a mesma disciplina do card do
            catálogo (RULE-check-08). */}
        {progress && progress.total ? (
          <span className="progresso-check" data-testid="progresso-check" aria-live="polite">
            {COPY.check.progress(progress.done, progress.total)}
          </span>
        ) : null}
        <span className="marca-gravacao" data-testid="estado-gravacao" aria-live="polite">
          {/* Com algo sem gravar, dizer "gravado" ao lado do aviso o desmentiria. */}
          {saving
            ? COPY.outline.saving
            : writeError
              ? COPY.outline.notSaved
              : COPY.outline.saved}
        </span>
      </div>

      {writeError ? (
        <ErrorBanner action={writeError.action} error={writeError.error} onRetry={writeError.retry} />
      ) : null}

      {mode === 'check' ? (
        nodes.length ? (
          <div className="lista-check" data-testid="lista-check">
            {nodes.map((node, index) => (
              <CheckLine
                key={node.id}
                node={node}
                index={index}
                number={numbers[index]}
                levelNames={levelNames}
                state={states[index]}
                actions={checkActions}
              />
            ))}
          </div>
        ) : (
          // Estrutura em branco: não há o que marcar, então a saída nomeada é o
          // modo Estrutura, e nenhuma caixa nem contador aparece (BR-check-11).
          <div className="vazio" data-testid="estado-vazio-check">
            <h2>{COPY.check.emptyTitle}</h2>
            <p>{COPY.check.emptyBody(levelNames[0])}</p>
            <button
              type="button"
              className="btn btn-primary"
              data-testid="ir-para-estrutura"
              onClick={() => setViewMode('outline')}
            >
              {COPY.check.emptyAction}
            </button>
          </div>
        )
      ) : nodes.length ? (
        <>
          <div className="lista-estrutura">
            {nodes.map((node, index) => (
              <OutlineLine
                key={node.id}
                node={node}
                index={index}
                number={numbers[index]}
                levelNames={levelNames}
                canIndent={canIndent(nodes, index)}
                canOutdent={canOutdent(nodes, index)}
                canMoveUp={canMoveUp(nodes, index)}
                canMoveDown={canMoveDown(nodes, index)}
                canAdd={nodes.length < OUTLINE_MAX_NODES}
                descriptionOpen={openDescriptions.has(node.id)}
                mediaOpen={openMediaFields.has(node.id)}
                actions={actions}
              />
            ))}
          </div>

          {nodes.length >= OUTLINE_MAX_NODES ? (
            <div className="erro-campo" role="status" data-testid="teto-linhas">
              {COPY.outline.limitReached(OUTLINE_MAX_NODES)}
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-ghost acao-nova-linha"
              data-testid="nova-linha"
              onClick={() => actions.onAddBelow(nodes.length - 1)}
            >
              + {COPY.outline.addLine}
            </button>
          )}
        </>
      ) : (
        <div className="vazio" data-testid="estado-vazio-estrutura">
          <h2>{COPY.outline.emptyTitle}</h2>
          <p>{COPY.outline.emptyBody(levelNames)}</p>
          <button
            type="button"
            className="btn btn-primary"
            data-testid="escrever-primeiro-modulo"
            onClick={() => void addFirstLine()}
          >
            {COPY.outline.createFirst(levelNames[0])}
          </button>
        </div>
      )}

      {/* Desmarcar perde qual linha estava marcada, então passa pelo modal do
          design system como toda ação destrutiva do produto (RULE-check-07). */}
      {uncheckTarget && confirmUncheck !== null ? (
        <Modal
          title={COPY.check.uncheckTitle(
            levelNames[uncheckTarget.depth] ?? levelNames[0],
            uncheckTarget.title.trim()
          )}
          consequence={COPY.check.uncheckConsequence(
            markedBelow(nodes, confirmUncheck),
            workBelow(nodes, confirmUncheck)
          )}
          onDismiss={() => setConfirmUncheck(null)}
          actions={[
            { label: COPY.common.cancel },
            {
              label: COPY.check.uncheckConfirm,
              intent: 'danger',
              onSelect: () => uncheck(confirmUncheck)
            }
          ]}
        />
      ) : null}

      {removeTarget && confirmRemove !== null ? (
        <Modal
          title={COPY.outline.removeTitle(
            levelNames[removeTarget.depth] ?? levelNames[0],
            removeTarget.title
          )}
          consequence={COPY.outline.removeConsequence(descendantCount(nodes, confirmRemove))}
          onDismiss={() => setConfirmRemove(null)}
          actions={[
            { label: COPY.common.cancel },
            {
              label: COPY.outline.removeConfirm,
              intent: 'danger',
              onSelect: () => removeLine(confirmRemove)
            }
          ]}
        />
      ) : null}

      {/* Apagar a descrição perde conteúdo, então passa pelo modal do design
          system como qualquer outra exclusão do produto (RULE-noteon-07). */}
      {descriptionTarget && confirmDeleteDescription !== null ? (
        <Modal
          title={COPY.outline.deleteDescriptionTitle(
            levelNames[descriptionTarget.depth] ?? levelNames[0],
            numbers[confirmDeleteDescription]
          )}
          consequence={COPY.outline.deleteDescriptionConsequence}
          onDismiss={() => setConfirmDeleteDescription(null)}
          actions={[
            { label: COPY.common.cancel },
            {
              label: COPY.outline.deleteDescriptionConfirm,
              intent: 'danger',
              onSelect: () => deleteDescription(confirmDeleteDescription)
            }
          ]}
        />
      ) : null}

      {/* Onde os vocabulários se gerenciam. Chega pelo popover da própria
          etiqueta, que é onde o autor percebe que falta um nome. */}
      {schemesOpen && !confirmSchemeRemove ? (
        <LevelSchemesForm
          schemes={schemes}
          removeError={schemeError}
          onSaved={setSchemes}
          onRemove={(scheme) => {
            setSchemesOpen(false);
            setConfirmSchemeRemove(scheme);
          }}
          onDismiss={() => {
            setSchemesOpen(false);
            setSchemeError(null);
          }}
        />
      ) : null}

      {/* Apagar um vocabulário perde os três nomes, então passa pelo modal do
          design system como toda exclusão do produto (RULE-noteon-07). */}
      {confirmSchemeRemove ? (
        <Modal
          title={COPY.levels.removeTitle(confirmSchemeRemove.names)}
          consequence={COPY.levels.removeConsequence}
          onDismiss={() => {
            setConfirmSchemeRemove(null);
            setSchemesOpen(true);
          }}
          actions={[
            { label: COPY.common.cancel },
            {
              label: COPY.levels.removeConfirm,
              intent: 'danger',
              // `keepOpen` porque quem devolve o autor à área de gerenciamento é
              // `removeScheme`, **depois** de a exclusão voltar. Sem isto o
              // modal fecharia primeiro, o formulário remontaria com a lista
              // ainda antiga, e o vocabulário apagado continuaria na tela até a
              // próxima abertura.
              keepOpen: true,
              onSelect: () => void removeScheme(confirmSchemeRemove)
            }
          ]}
        />
      ) : null}

      {/* A mídia toca por cima da estrutura, no modal do design system: `Esc` e
          clique fora fecham e devolvem o autor à mesma linha (AC-noteon-24). */}
      {playingTarget ? (
        <MediaModal
          mediaUrl={playingTarget.mediaUrl}
          lineName={
            playingTarget.title.trim() ||
            `${levelNames[playingTarget.depth] ?? levelNames[0]} ${numbers[playingIndex]}`
          }
          onClose={() => setPlaying(null)}
        />
      ) : null}
    </div>
  );
}
