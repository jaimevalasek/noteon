import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../../core/api';
import { useOpenNoteOn } from '../../core/store';
import type { NoteOnPayload } from '../../core/store';
import { subtreeIds } from '../../../shared/checkTree';
import { reconcileStructure } from './outlineTree';
import { COPY } from '../../core/vocabulary';
import type { OutlineNode, ViewMode } from '../../../shared/types';
import type { NodeContentPatch } from '../../../shared/validation/outline';

/** Espera entre a última tecla e a gravação do conteúdo da linha. */
const PATCH_DEBOUNCE_MS = 500;

export interface OutlineWriteError {
  /** A ação que falhou, no infinitivo: "gravar a estrutura". */
  action: string;
  error: unknown;
  /** Grava de novo o que falhou, como a tela o mostra agora. */
  retry(): void;
}

type OutlineChange = (outline: NoteOnPayload) => NoteOnPayload;

/** Uma escrita na fila do NoteOn. */
interface OutlineWrite {
  /** A ação no infinitivo, como o aviso a nomeia se ela falhar. */
  action: string;
  send(): Promise<NoteOnPayload>;
  /** Como ela aparece antes da resposta. Sem isto, é a resposta que a mostra. */
  paint?: OutlineChange;
  /**
   * Desfaz a pintura se a escrita falhar. A estrutura e o texto não têm: falhar
   * não pode limpar da tela o que o autor fez. A marcação tem, porque pinta um estado
   * que **ainda não existe no disco**, e deixá-lo na tela depois da falha seria
   * justamente a marca falsa que RULE-check-11 proíbe.
   */
  rollback?: OutlineChange;
  /** O conteúdo de linha que ela grava. */
  content?: { nodeId: string; changes: NodeContentPatch };
  /** Regrava a lista inteira, levando o que estava na tela e não no disco. */
  wholeOutline?: boolean;
}

/** A falha que o aviso mostra. Sem `write`, é a do que segue na tela sem gravar. */
interface WriteFailure {
  action: string;
  error: unknown;
  write?: OutlineWrite;
}

export interface OutlineAutosave {
  /** Há trabalho por gravar: digitação em espera ou escrita em voo. */
  saving: boolean;
  error: OutlineWriteError | null;
  /**
   * Ação estrutural: criar, remover, avançar, recuar ou mover uma linha. `next`
   * parte da lista que está na tela. Devolve o id da linha criada, se criou.
   */
  applyStructure(next: OutlineNode[]): Promise<string | null>;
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
 * a lista inteira e a de conteúdo (`PATCH`) grava uma linha. Como o `PUT` apaga o
 * que não conhece, a lista dele é montada **na hora do envio**, e não no clique:
 * ali as escritas anteriores já voltaram, e o texto e a linha que elas gravaram
 * entram na lista em vez de serem sobrescritos por uma versão velha.
 *
 * Falha nunca limpa a tela: o que não gravou continua nela e na conta da fila, e a
 * faixa de erro fica até aquilo estar no disco. Outra escrita dar certo não a
 * apaga, a menos que tenha levado o que faltava.
 */
export function useOutlineAutosave(noteonId: string): OutlineAutosave {
  const applyOutline = useOpenNoteOn((state) => state.applyOutline);

  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<WriteFailure | null>(null);

  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const inFlight = useRef(0);
  /** Conteúdo digitado ainda não gravado, por id de linha. */
  const pending = useRef(new Map<string, NodeContentPatch>());
  const timer = useRef<number | null>(null);
  /** Escritas já pintadas que ainda não voltaram, na ordem da fila. */
  const unsaved = useRef<OutlineWrite[]>([]);
  /** O que falhou e segue na tela: conteúdo por linha, e a última estrutura. */
  const unwrittenContent = useRef(new Map<string, NodeContentPatch>());
  const unwrittenStructure = useRef<OutlineChange | null>(null);
  const unwrittenError = useRef<unknown>(null);
  /** A última estrutura deste NoteOn, que a fila usa se o autor já saiu dele. */
  const latest = useRef<NoteOnPayload | null>(null);

  /**
   * "Gravando" cobre o debounce, não só a requisição: entre a tecla e o envio
   * existe trabalho por gravar, e dizer "gravado" ali seria mentir (AC-noteon-32).
   */
  const refreshSaving = useCallback(() => {
    setSaving(inFlight.current > 0 || pending.current.size > 0);
  }, []);

  /** A estrutura deste NoteOn agora, com tudo o que o autor já fez nela. */
  const currentOutline = useCallback((): NoteOnPayload | null => {
    const { noteon, nodes } = useOpenNoteOn.getState();
    return noteon?.id === noteonId ? { noteon, nodes } : latest.current;
  }, [noteonId]);

  /**
   * Adota a estrutura. A tela só muda se ainda for a deste NoteOn: a resposta
   * pode chegar com o autor já em outro, e pintá-la misturaria os dois.
   */
  const adopt = useCallback(
    (outline: NoteOnPayload) => {
      latest.current = outline;
      if (useOpenNoteOn.getState().noteon?.id === noteonId) applyOutline(outline);
    },
    [applyOutline, noteonId]
  );

  /**
   * Pinta a estrutura com o que ainda não está no disco por cima: o que falhou e
   * o que está na fila, nesta ordem. Uma resposta só conhece as escritas que
   * deram certo antes dela, e adotá-la crua apagaria o resto da tela.
   */
  const show = useCallback(
    (outline: NoteOnPayload) => {
      const ordered = unwrittenStructure.current?.(outline) ?? outline;
      const base = {
        ...ordered,
        nodes: ordered.nodes.map((node) => {
          const changes = unwrittenContent.current.get(node.id);
          return changes ? { ...node, ...changes } : node;
        })
      };
      adopt(unsaved.current.reduce((shown, write) => write.paint?.(shown) ?? shown, base));
    },
    [adopt]
  );

  /** Uma escrita deu certo: o que ela levou não falta mais. */
  const settleWritten = ({ content, wholeOutline }: OutlineWrite) => {
    if (wholeOutline) {
      unwrittenContent.current.clear();
      unwrittenStructure.current = null;
      return;
    }
    if (!content) return;
    const missing = { ...unwrittenContent.current.get(content.nodeId) };
    for (const field of Object.keys(content.changes) as (keyof NodeContentPatch)[]) {
      delete missing[field];
    }
    if (Object.keys(missing).length) unwrittenContent.current.set(content.nodeId, missing);
    else unwrittenContent.current.delete(content.nodeId);
  };

  /** O aviso do que segue na tela sem estar no disco, ou `null` se nada falta. */
  const unwrittenFailure = useCallback((): WriteFailure | null => {
    const error = unwrittenError.current;
    if (unwrittenStructure.current) return { action: COPY.outline.saveStructureAction, error };
    if (!unwrittenContent.current.size) return null;
    const nodes = currentOutline()?.nodes ?? [];
    const titles = [...unwrittenContent.current.keys()].map(
      (nodeId) => nodes.find((node) => node.id === nodeId)?.title ?? ''
    );
    return { action: COPY.outline.saveLinesAction(titles), error };
  }, [currentOutline]);

  const enqueue = useCallback(
    (write: OutlineWrite): Promise<void> => {
      inFlight.current += 1;
      refreshSaving();
      unsaved.current.push(write);
      const shown = currentOutline();
      if (shown && write.paint) adopt(write.paint(shown));

      const leaveQueue = () => {
        unsaved.current = unsaved.current.filter((queued) => queued !== write);
      };
      const done = queue.current
        .then(() => write.send())
        .then((payload) => {
          leaveQueue();
          settleWritten(write);
          // O servidor é a autoridade: o cliente adota a lista persistida.
          show(payload);
          setFailure(unwrittenFailure());
        })
        .catch((error: unknown) => {
          leaveQueue();
          const { content, paint, rollback, wholeOutline } = write;
          if (!content && !(wholeOutline && paint)) {
            const current = currentOutline();
            if (rollback && current) show(rollback(current));
            setFailure({ action: write.action, error, write });
            return;
          }
          unwrittenError.current = error;
          if (content) {
            const missing = unwrittenContent.current.get(content.nodeId);
            unwrittenContent.current.set(content.nodeId, { ...missing, ...content.changes });
          } else {
            unwrittenStructure.current = paint ?? null;
          }
          setFailure(unwrittenFailure());
        })
        .finally(() => {
          inFlight.current -= 1;
          refreshSaving();
        });
      queue.current = done;
      return done;
    },
    [adopt, currentOutline, refreshSaving, show, unwrittenFailure]
  );

  const clearTimer = () => {
    if (timer.current === null) return;
    window.clearTimeout(timer.current);
    timer.current = null;
  };

  const saveContent = useCallback(
    (nodeId: string, changes: NodeContentPatch) =>
      enqueue({
        // Se falhar, o aviso nomeia todas as linhas que faltam (`unwrittenFailure`).
        action: COPY.outline.saveLinesAction([changes.title ?? '']),
        content: { nodeId, changes },
        send: () => api.patch<NoteOnPayload>(`/api/noteons/${noteonId}/nodes/${nodeId}`, changes),
        paint: (outline) => ({
          ...outline,
          nodes: outline.nodes.map((node) => (node.id === nodeId ? { ...node, ...changes } : node))
        })
      }),
    [enqueue, noteonId]
  );

  /** Manda o conteúdo pendente das linhas que já existem no servidor. */
  const flushPatches = useCallback(() => {
    clearTimer();
    const ready = [...pending.current.entries()];
    pending.current.clear();
    for (const [nodeId, changes] of ready) void saveContent(nodeId, changes);
    refreshSaving();
  }, [refreshSaving, saveContent]);

  const applyStructure = useCallback(
    async (next: OutlineNode[]): Promise<string | null> => {
      // O texto ainda em espera é gravado antes, na própria linha.
      flushPatches();

      const before = currentOutline();
      const seen = new Set(before?.nodes.map((node) => node.id));
      const paint: OutlineChange = (outline) => ({
        ...outline,
        nodes: reconcileStructure(next, seen, outline.nodes)
      });
      // Linha nova chega sem id: ela é pintada só quando o servidor devolve a
      // lista com o id definitivo. Pintar antes obrigaria a linha a remontar na
      // troca do id, e o que o autor digitasse no meio disso se perderia.
      const hasNewLine = next.some((node) => !node.id);
      let createdId: string | null = null;

      await enqueue({
        action: COPY.outline.saveStructureAction,
        wholeOutline: true,
        send: async () => {
          const outline = currentOutline();
          const nodes = outline ? paint(outline).nodes : next;
          const payload = await api.put<NoteOnPayload>(`/api/noteons/${noteonId}/outline`, {
            nodes
          });
          createdId = payload.nodes[nodes.findIndex((node) => !node.id)]?.id ?? null;
          return payload;
        },
        paint: hasNewLine ? undefined : paint
      });
      return createdId;
    },
    [currentOutline, enqueue, flushPatches, noteonId]
  );

  /**
   * Grava o que falhou e segue na tela. Vai o que a tela mostra agora, e não o
   * que falhou naquela hora: reenviar o velho apagaria o que veio depois.
   */
  const saveUnwritten = useCallback(() => {
    flushPatches();
    const nodes = currentOutline()?.nodes ?? [];
    if (unwrittenStructure.current) {
      void applyStructure(nodes);
      return;
    }
    for (const [nodeId, changes] of [...unwrittenContent.current]) {
      const node = nodes.find((candidate) => candidate.id === nodeId);
      if (!node) continue;
      const fields = Object.keys(changes) as (keyof NodeContentPatch)[];
      void saveContent(
        nodeId,
        Object.fromEntries(fields.map((field) => [field, node[field]])) as NodeContentPatch
      );
    }
  }, [applyStructure, currentOutline, flushPatches, saveContent]);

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
      const { noteon } = useOpenNoteOn.getState();
      if (!noteon || noteon.viewMode === viewMode) return;

      const previous = noteon.viewMode;
      const paintMode =
        (mode: ViewMode): OutlineChange =>
        (outline) => ({ ...outline, noteon: { ...outline.noteon, viewMode: mode } });

      void enqueue({
        action: COPY.check.modeAction,
        send: () => api.patch<NoteOnPayload>(`/api/noteons/${noteonId}/view-mode`, { viewMode }),
        paint: paintMode(viewMode),
        rollback: paintMode(previous)
      });
    },
    [enqueue, noteonId]
  );

  /**
   * Troca o vocabulário dos níveis. Pinta na hora e grava em seguida, pelo mesmo
   * desenho de `setViewMode`: os nomes já estão carregados na tela, então
   * esperar a resposta só somaria latência a uma escolha que não escreve
   * conteúdo nenhum.
   */
  const setLevelScheme = useCallback(
    (levelSchemeId: string) => {
      const { noteon } = useOpenNoteOn.getState();
      if (!noteon || noteon.levelSchemeId === levelSchemeId) return;

      const previous = noteon.levelSchemeId;
      const paintScheme =
        (schemeId: string): OutlineChange =>
        (outline) => ({ ...outline, noteon: { ...outline.noteon, levelSchemeId: schemeId } });

      void enqueue({
        action: COPY.levels.pickAction,
        send: () =>
          api.patch<NoteOnPayload>(`/api/noteons/${noteonId}/level-scheme`, { levelSchemeId }),
        paint: paintScheme(levelSchemeId),
        rollback: paintScheme(previous)
      });
    },
    [enqueue, noteonId]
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

      void enqueue({
        action: COPY.check.saveAction,
        send: () =>
          api.patch<NoteOnPayload>(`/api/noteons/${noteonId}/nodes/${nodeId}`, { checked }),
        paint: (outline) => ({
          ...outline,
          nodes: outline.nodes.map((node) => (touched.has(node.id) ? { ...node, checked } : node))
        }),
        rollback: (outline) => ({
          ...outline,
          nodes: outline.nodes.map((node) =>
            before.has(node.id) ? { ...node, checked: before.get(node.id) as boolean } : node
          )
        })
      });
    },
    [enqueue, noteonId]
  );

  // Sair da página não pode engolir a última tecla digitada.
  useEffect(() => flushPatches, [flushPatches]);

  const error: OutlineWriteError | null = failure && {
    action: failure.action,
    error: failure.error,
    retry: () => (failure.write ? void enqueue(failure.write) : saveUnwritten())
  };

  return { saving, error, applyStructure, patchNode, setViewMode, setLevelScheme, setChecked };
}
