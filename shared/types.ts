// Modelo de domínio do NoteOn, compartilhado entre servidor e interface.
// Vocabulário do produto (pt-BR) → identificadores (en):
// NoteOn=NoteOn · Módulo/Item/Subitem=OutlineNode (por `depth`) · Estilo=LineStyle

/**
 * Conjunto fechado de estilos de linha. `h1` existe como escolha do autor, mas
 * nunca como padrão: o `h1` da tela é o nome do NoteOn (RULE-noteon-04).
 */
export const LINE_STYLES = ['h1', 'h2', 'h3', 'text', 'bold'] as const;
export type LineStyle = (typeof LINE_STYLES)[number];

/**
 * Uma linha da estrutura do curso. A árvore mora na lista plana: `depth` diz o
 * nível (0 Módulo, 1 Item, 2 Subitem) e o pai é a linha anterior mais próxima
 * com `depth` menor. A ordem de leitura é `position`.
 */
export interface OutlineNode {
  id: string;
  title: string;
  /** 0 Módulo · 1 Item · 2 Subitem. Não existe quarto nível (RULE-noteon-03). */
  depth: number;
  style: LineStyle;
  /** O autor escolheu o estilo à mão: trocar o nível não o reescreve (RULE-noteon-05). */
  styleLocked: boolean;
  /** Descrição opcional da linha. Vazio = sem descrição (RULE-noteon-06). */
  description: string;
  /** Link de mídia da linha: caminho na pasta de mídia do app ou URL http(s). Vazio = sem mídia. */
  mediaUrl: string;
  /**
   * Marcação própria da linha no modo Check. Toda linha guarda a dela; o que a
   * linha **mostra** é derivado da árvore, e a derivação nunca reescreve este
   * valor — é o que faz avançar e recuar nível serem ida e volta sem perda
   * (RULE-check-01).
   */
  checked: boolean;
  position: number;
}

/**
 * Destaque do NoteOn no catálogo: 0 normal, 1 destaque, 2 super destaque. Não
 * existe quarto estado (RULE-highlight-01), e o normal é a ausência de destaque,
 * não um terceiro destaque (RULE-highlight-07).
 */
export const HIGHLIGHT_LEVELS = [0, 1, 2] as const;
export type HighlightLevel = (typeof HIGHLIGHT_LEVELS)[number];

/** Níveis que carregam rótulo e cor. O normal fica de fora por definição. */
export const HIGHLIGHT_TIER_LEVELS = [1, 2] as const;
export type HighlightTierLevel = (typeof HIGHLIGHT_TIER_LEVELS)[number];

/**
 * Conjunto fechado de cores do destaque (RULE-highlight-06). O que grava é o
 * nome do token, nunca o hexadecimal: `src/ui/tokens.css` continua sendo a única
 * fonte da cor. `danger` fica fora de propósito — ele já significa exclusão em
 * todo modal do produto.
 */
export const HIGHLIGHT_COLORS = ['gold', 'green', 'sky', 'lilac', 'smoke'] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

/** Rótulo e cor de um nível, valendo para todo NoteOn que não sobrescreve. */
export interface HighlightTier {
  level: HighlightTierLevel;
  label: string;
  color: HighlightColor;
}

/**
 * Quantos níveis a estrutura nomeia: os mesmos 0, 1 e 2 de `OutlineNode.depth`.
 * Não existe quarto nível (RULE-noteon-03), então não existe quarto nome.
 */
export const LEVEL_COUNT = 3;

/** Nome de cada nível, indexado por `depth`. */
export type LevelNames = [string, string, string];

/**
 * O vocabulário dos níveis de um NoteOn: como esta estrutura chama o nível 0, o
 * 1 e o 2.
 *
 * `Módulo` só se lê em curso. A mesma lista de cima para baixo serve um livro
 * (`Capítulo · Seção · Tópico`), um projeto (`Fase · Tarefa · Subtarefa`) ou uma
 * anotação qualquer, e é o nome que muda, não a estrutura. Os três andam juntos:
 * trocar só o nível 0 deixaria `Capítulo → Item → Subitem`, que não se lê.
 */
export interface LevelScheme {
  id: string;
  names: LevelNames;
  createdAt: string;
  updatedAt: string;
}

/**
 * O vocabulário com quantos NoteOns o usam. A contagem não é enfeite: é o número
 * que decide se dá para apagá-lo, então precisa vir junto da lista que o desenha
 * — mesmo desenho de `WorkspaceSummary`.
 */
export interface LevelSchemeSummary extends LevelScheme {
  noteonCount: number;
}

/**
 * Modos de leitura do mesmo NoteOn: `outline` escreve a estrutura, `check`
 * acompanha o que já foi feito. Não existe terceiro modo, e o modo é
 * propriedade do NoteOn, não da sessão (RULE-check-06).
 */
export const VIEW_MODES = ['outline', 'check'] as const;
export type ViewMode = (typeof VIEW_MODES)[number];

/**
 * Divisão do catálogo com nome e propósito escrito. Um workspace não é um
 * rótulo: a descrição é o que ele guarda, e é por ela que o autor lembra o
 * critério meses depois. Todo NoteOn mora em exatamente um workspace.
 */
export interface Workspace {
  id: string;
  title: string;
  /** O que este workspace guarda, escrito pelo autor. Vazio = sem descrição. */
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceSummary extends Workspace {
  /** NoteOns dentro dele. É o número que decide se dá para apagá-lo. */
  noteonCount: number;
}

export interface NoteOn {
  id: string;
  title: string;
  /** Capa opcional: caminho relativo na pasta de mídia do app ou URL http(s). Vazio = sem capa. */
  coverPath: string;
  /** Workspace em que este NoteOn mora. Nunca vazio depois da migração 5. */
  workspaceId: string;
  /** Vocabulário dos níveis deste NoteOn. Nunca vazio depois da migração 6. */
  levelSchemeId: string;
  /** 0 normal · 1 destaque · 2 super destaque. */
  highlight: HighlightLevel;
  /** Rótulo próprio deste NoteOn. Vazio = usa o padrão do nível (RULE-highlight-04). */
  highlightLabel: string;
  /** Modo em que este NoteOn foi deixado, e em que ele reabre (RULE-check-06). */
  viewMode: ViewMode;
  createdAt: string;
  updatedAt: string;
}

export interface NoteOnSummary extends NoteOn {
  nodeCount: number;
  /** Linhas de trabalho marcadas neste NoteOn (RULE-check-04). */
  checkedCount: number;
  /** Linhas de trabalho no NoteOn: o total contra o qual o progresso é lido. */
  checkableCount: number;
}

/** O catálogo chega numa resposta só: sem isto a lista pintaria sem destaque. */
export interface NoteOnCatalog {
  /** Todos os workspaces, com a contagem de cada um, na ordem de criação. */
  workspaces: WorkspaceSummary[];
  /** O workspace que esta resposta lista. O servidor o resolve; a tela o adota. */
  workspaceId: string;
  /** Só os NoteOns de `workspaceId`. */
  noteons: NoteOnSummary[];
  tiers: HighlightTier[];
}
