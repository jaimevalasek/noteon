import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../core/api';
import { useOpenNoteOn } from '../../core/store';
import type { NoteOnPayload } from '../../core/store';
import { subtreeIds } from '../../../shared/checkTree';
import { COPY } from '../../core/vocabulary';
import type { OutlineNode, ViewMode } from '../../../shared/types';
import type { NodeContentPatch } from '../../../shared/validation/outline';

/** Espera entre a última tecla e a gravação do conteúdo da linha. */
const PATCH_DEBOUNCE_MS = 500;

export interface OutlineWriteError {
  /** A ação que falhou, no infinitivo: "gravar a estrutura". */
  action: string;
  error: unknown;
  /** Reenvia exatamente o mesmo trabalho que falhou. */
  retry(): void;
}

export interface OutlineAutosave {
  /** Há trabalho por gravar: digitação em espera ou escrita em voo. */
  saving: boolean;
  error: OutlineWriteError | null;
  /** Ação estrutural: criar, remover, avançar, recuar ou mover uma linha. */
  applyStructure(next: OutlineNode[]): Promise<void>;
  /** Conteúdo de uma linha, gravado depois da pausa na digitação. */
  patchNode(nodeId: string, changes: NodeContentPatch): void;
  /** Modo de leitura do NoteOn, pintado na hora e gravado em seguida. */
  setViewMode(viewMode: ViewMode): void;
  /** Vocabulário dos níveis do NoteOn, pintado na hora e gravado em seguida. */
  setLevelScheme(levelSchemeId: string): void;
  /** Marcação da linha e de toda a subárvore dela, numa gravação só. */
  setChecked(nodeId: string, checked: boolean): void;
}

/**
 * Gravação automática do NoteOn aberto, sem botão de salvar (RULE-noteon-13).
 *
 * As escritas do mesmo NoteOn andam numa fila só: a estrutural (`PUT`) reescreve
 * a lista inteira e a de conteúdo (`PATCH`) grava uma linha. O conteúdo pendente
 * é descarregado **dentro** do envio estrutural, e não numa escrita separada
 * antes dele: a lista estrutural é montada com o que está no estado global, que
 * pode estar até um debounce atrás do que o autor digitou, e mandar as duas
 * coisas juntas faz o `PUT` carregar o texto novo em vez de sobrescrevê-lo.
 *
 * Falha nunca limpa a tela: o estado local continua o que o autor vê, e a faixa
 * de erro oferece reenviar o mesmo trabalho.
 */
export function useOutlineAutosave(noteonId: string): OutlineAutosave {
  const setNodes = useOpenNoteOn((state) => state.setNodes);
  const applyOutline = useOpenNoteOn((state) => state.applyOutline);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<OutlineWriteError | null>(null);

  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const inFlight = useRef(0);
  /** Conteúdo digitado ainda não gravado, por id de linha. */
  const pending = useRef(new Map<string, NodeContentPatch>());
  const timer = useRef<number | null>(null);

  /**
   * "Gravando" cobre o debounce, não só a requisição: entre a tecla e o envio
   * existe trabalho por gravar, e dizer "gravado" ali seria mentir (AC-noteon-32).
   */
  const refreshSaving = useCallback(() => {
    setSaving(inFlight.current > 0 || pending.current.size > 0);
  }, []);

  /**
   * `rollback` existe para a escrita otimista: a estrutura e a digitação pintam
   * o que o autor já vê e falhar não pode limpar a tela, mas a marcação pinta um
   * estado que **ainda não existe no disco**, e deixá-lo na tela depois da falha
   * seria justamente a marca falsa que RULE-check-11 proíbe.
   */
  const enqueue = useCallback(
    (action: string, work: () => Promise<NoteOnPayload>, rollback?: () => void): Promise<void> => {
      inFlight.current += 1;
      refreshSaving();
      const done = queue.current
        .then(() => work())
        .then((payload) => {
          // O servidor é a autoridade: o cliente adota a lista persistida.
          applyOutline(payload);
          setError(null);
        })
        .catch((failure: unknown) => {
          rollback?.();
          setError({ action, error: failure, retry: () => void enqueue(action, work, rollback) });
        })
        .finally(() => {
          inFlight.current -= 1;
          refreshSaving();
        });
      queue.current = done;
      return done;
    },
    [applyOutline, refreshSaving]
  );

  const clearTimer = () => {
    if (timer.current === null) return;
    window.clearTimeout(timer.current);
    timer.current = null;
  };

  /** Manda o conteúdo pendente das linhas que já existem no servidor. */
  const flushPatches = useCallback(() => {
    clearTimer();
    const ready = [...pending.current.entries()];
    pending.current.clear();
    for (const [nodeId, changes] of ready) {
      void enqueue('gravar esta linha', () =>
        api.patch<NoteOnPayload>(`/api/noteons/${noteonId}/nodes/${nodeId}`, changes)
      );
    }
    refreshSaving();
  }, [enqueue, noteonId, refreshSaving]);

  const applyStructure = useCallback(
    (next: OutlineNode[]): Promise<void> => {
      clearTimer();
      const merged = next.map((node) => {
        const typed = pending.current.get(node.id);
        if (!typed) return node;
        pending.current.delete(node.id);
        return { ...node, ...typed };
      });

      // Linha nova chega sem id: ela é pintada só quando o servidor devolve a
      // lista com o id definitivo. Pintar antes obrigaria a linha a remontar na
      // troca do id, e o que o autor digitasse no meio disso se perderia.
      const hasNewLine = merged.some((node) => !node.id);
      if (!hasNewLine) setNodes(merged);

      return enqueue('gravar a estrutura', () =>
        api.put<NoteOnPayload>(`/api/noteons/${noteonId}/outline`, { nodes: merged })
      );
    },
    [enqueue, noteonId, setNodes]
  );

  const patchNode = useCallback(
    (nodeId: string, changes: NodeContentPatch) => {
      if (!nodeId) return;
      pending.current.set(nodeId, { ...pending.current.get(nodeId), ...changes });
      clearTimer();
      timer.current = window.setTimeout(flushPatches, PATCH_DEBOUNCE_MS);
      refreshSaving();
    },
    [flushPatches, refreshSaving]
  );

  /**
   * Troca o modo do NoteOn. Pinta na hora e grava em seguida: a troca é leitura
   * do que já está carregado, então esperar a resposta só somaria latência a uma
   * mudança que não escreve conteúdo nenhum (AC-check-02).
   */
  const setViewMode = useCallback(
    (viewMode: ViewMode) => {
      const { noteon, nodes } = useOpenNoteOn.getState();
      if (!noteon || noteon.viewMode === viewMode) return;

      const previous = noteon.viewMode;
      applyOutline({ noteon: { ...noteon, viewMode }, nodes });

      void enqueue(
        COPY.check.modeAction,
        () => api.patch<NoteOnPayload>(`/api/noteons/${noteonId}/view-mode`, { viewMode }),
        () => {
          const current = useOpenNoteOn.getState();
          if (!current.noteon) return;
          applyOutline({
            noteon: { ...current.noteon, viewMode: previous },
            nodes: current.nodes
          });
        }
      );
    },
    [applyOutline, enqueue, noteonId]
  );

  /**
   * Troca o vocabulário dos níveis. Pinta na hora e grava em seguida, pelo mesmo
   * desenho de `setViewMode`: os nomes já estão carregados na tela, então
   * esperar a resposta só somaria latência a uma escolha que não escreve
   * conteúdo nenhum.
   */
  const setLevelScheme = useCallback(
    (levelSchemeId: string) => {
      const { noteon, nodes } = useOpenNoteOn.getState();
      if (!noteon || noteon.levelSchemeId === levelSchemeId) return;

      const previous = noteon.levelSchemeId;
      applyOutline({ noteon: { ...noteon, levelSchemeId }, nodes });

      void enqueue(
        COPY.levels.pickAction,
        () =>
          api.patch<NoteOnPayload>(`/api/noteons/${noteonId}/level-scheme`, { levelSchemeId }),
        () => {
          const current = useOpenNoteOn.getState();
          if (!current.noteon) return;
          applyOutline({
            noteon: { ...current.noteon, levelSchemeId: previous },
            nodes: current.nodes
          });
        }
      );
    },
    [applyOutline, enqueue, noteonId]
  );

  /**
   * Marca ou desmarca a linha e toda a subárvore dela. A subárvore é resolvida
   * aqui só para pintar; quem a grava é o servidor, numa requisição só
   * (RULE-check-03).
   *
   * O `rollback` devolve ao estado anterior apenas as linhas que esta escrita
   * tocou, e sobre a lista corrente: restaurar a lista inteira desfaria por
   * tabela uma escrita posterior que já tivesse voltado.
   */
  const setChecked = useCallback(
    (nodeId: string, checked: boolean) => {
      const { noteon, nodes } = useOpenNoteOn.getState();
      if (!noteon || !nodeId) return;
      const index = nodes.findIndex((node) => node.id === nodeId);
      if (index < 0) return;

      const touched = new Set(subtreeIds(nodes, index));
      const before = new Map(
        nodes.filter((node) => touched.has(node.id)).map((node) => [node.id, node.checked])
      );

      applyOutline({
        noteon,
        nodes: nodes.map((node) => (touched.has(node.id) ? { ...node, checked } : node))
      });

      void enqueue(
        COPY.check.saveAction,
        () => api.patch<NoteOnPayload>(`/api/noteons/${noteonId}/nodes/${nodeId}`, { checked }),
        () => {
          const current = useOpenNoteOn.getState();
          if (!current.noteon) return;
          applyOutline({
            noteon: current.noteon,
            nodes: current.nodes.map((node) =>
              before.has(node.id) ? { ...node, checked: before.get(node.id) as boolean } : node
            )
          });
        }
      );
    },
    [applyOutline, enqueue, noteonId]
  );

  // Sair da página não pode engolir a última tecla digitada.
  useEffect(() => flushPatches, [flushPatches]);

  return { saving, error, applyStructure, patchNode, setViewMode, setLevelScheme, setChecked };
}
