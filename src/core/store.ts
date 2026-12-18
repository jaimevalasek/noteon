import { create } from 'zustand';
import { api } from './api';
import type { LevelSchemeSummary, NoteOnSummary, OutlineNode } from '../../shared/types';

export interface NoteOnPayload {
  noteon: NoteOnSummary;
  nodes: OutlineNode[];
  /** Ausente numa resposta que não os carrega: a lista guardada continua valendo. */
  schemes?: LevelSchemeSummary[];
}

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * Adota a lista do servidor preservando o objeto das linhas que não mudaram.
 * Sem isso, cada gravação de uma linha trocaria a identidade das 300, e a
 * memoização da linha não seguraria nada (AC-noteon-37).
 */
function adoptNodes(current: OutlineNode[], incoming: OutlineNode[]): OutlineNode[] {
  const byId = new Map(current.map((node) => [node.id, node]));
  let changed = current.length !== incoming.length;
  const merged = incoming.map((node, index) => {
    const previous = byId.get(node.id);
    const same =
      previous &&
      previous.title === node.title &&
      previous.depth === node.depth &&
      previous.style === node.style &&
      previous.styleLocked === node.styleLocked &&
      previous.description === node.description &&
      previous.mediaUrl === node.mediaUrl &&
      // A marcação entra na comparação: sem ela, a linha cuja única mudança é
      // ter sido marcada seria julgada igual, o objeto antigo seria preservado
      // e a linha memoizada não repintaria (RULE-check-13).
      previous.checked === node.checked &&
      previous.position === node.position;
    if (!same || current[index] !== previous) changed = true;
    return same ? previous : node;
  });
  return changed ? merged : current;
}

/**
 * Adota os vocabulários preservando a lista quando nada mudou, pelo mesmo motivo
 * de `adoptNodes`: eles chegam em **toda** resposta de escrita, e trocar a
 * identidade do array a cada tecla digitada faria a etiqueta de cada linha de
 * nível 0 repintar junto (AC-noteon-37).
 */
function adoptSchemes(
  current: LevelSchemeSummary[],
  incoming: LevelSchemeSummary[]
): LevelSchemeSummary[] {
  if (current.length !== incoming.length) return incoming;
  const same = incoming.every((scheme, index) => {
    const previous = current[index];
    return (
      previous &&
      previous.id === scheme.id &&
      previous.noteonCount === scheme.noteonCount &&
      previous.names.every((name, level) => name === scheme.names[level])
    );
  });
  return same ? current : incoming;
}

/**
 * O NoteOn aberto e a estrutura dele. O nome diz exatamente isso desde que o
 * catálogo ganhou workspaces de verdade: um `useWorkspace` aqui seria lido como
 * "o workspace ativo", que é outra coisa e mora no catálogo.
 */
interface OpenNoteOnState {
  /** NoteOn aberto no momento — o que a estrutura e a barra superior leem. */
  noteon: NoteOnSummary | null;
  nodes: OutlineNode[];
  /** Vocabulários gravados, para o popover do rótulo abrir sem ir ao servidor. */
  schemes: LevelSchemeSummary[];
  status: LoadStatus;
  error: unknown;
  /** Carrega o NoteOn e a estrutura dele. */
  open(noteonId: string): Promise<void>;
  /** Recarrega o NoteOn aberto. */
  refresh(): Promise<void>;
  /** Aplica uma resposta de escrita que já devolveu NoteOn e linhas. */
  applyOutline(payload: NoteOnPayload): void;
  /** Troca a lista de linhas localmente, sem tocar no NoteOn. */
  setNodes(nodes: OutlineNode[]): void;
  /** Adota a lista de vocabulários que a área de gerenciamento acabou de gravar. */
  setSchemes(schemes: LevelSchemeSummary[]): void;
  clear(): void;
}

export const useOpenNoteOn = create<OpenNoteOnState>((set, get) => ({
  noteon: null,
  nodes: [],
  schemes: [],
  status: 'idle',
  error: null,

  async open(noteonId) {
    set({ status: 'loading', error: null });
    try {
      const payload = await api.get<NoteOnPayload>(`/api/noteons/${noteonId}`);
      set({
        noteon: payload.noteon,
        nodes: payload.nodes,
        schemes: payload.schemes ?? [],
        status: 'ready',
        error: null
      });
    } catch (error) {
      set({ noteon: null, nodes: [], schemes: [], status: 'error', error });
    }
  },

  async refresh() {
    const current = get().noteon;
    if (!current) return;
    try {
      const payload = await api.get<NoteOnPayload>(`/api/noteons/${current.id}`);
      set({
        noteon: payload.noteon,
        nodes: payload.nodes,
        schemes: payload.schemes ?? [],
        status: 'ready',
        error: null
      });
    } catch (error) {
      set({ status: 'error', error });
    }
  },

  applyOutline(payload) {
    set((state) => ({
      noteon: payload.noteon,
      nodes: adoptNodes(state.nodes, payload.nodes),
      // Resposta sem vocabulários é escrita otimista montada na própria tela
      // (`setViewMode`, `setChecked`): ela não sabe deles, e engoli-los aqui
      // apagaria o popover de toda linha até a próxima leitura do servidor.
      schemes: payload.schemes ? adoptSchemes(state.schemes, payload.schemes) : state.schemes,
      status: 'ready',
      error: null
    }));
  },

  setNodes(nodes) {
    set({ nodes });
  },

  setSchemes(schemes) {
    set((state) => ({ schemes: adoptSchemes(state.schemes, schemes) }));
  },

  clear() {
    set({ noteon: null, nodes: [], schemes: [], status: 'idle', error: null });
  }
}));
