import { memo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { COPY, LEVEL_NAMES } from '../../core/vocabulary';
import { NODE_TITLE_MAX_LENGTH } from '../../../shared/validation/outline';
import { LevelNamePicker } from './LevelNamePicker';
import { LineStylePicker } from './LineStylePicker';
import { LineDescription } from './LineDescription';
import { LineMedia } from './LineMedia';
import type { LineStyle, OutlineNode } from '../../../shared/types';

/**
 * Ações da linha, num objeto estável criado uma vez pela página. Passar funções
 * novas a cada render anularia a memoização abaixo, e com ela o isolamento que
 * mantém 300 linhas editáveis (AC-noteon-37). Por isso elas recebem o alvo por
 * parâmetro em vez de fechar sobre ele.
 */
export interface OutlineLineActions {
  onTitleChange(nodeId: string, title: string): void;
  onStylePick(nodeId: string, style: LineStyle): void;
  onAddBelow(index: number): void;
  onIndent(index: number): void;
  onOutdent(index: number): void;
  onMoveUp(index: number): void;
  onMoveDown(index: number): void;
  onRemove(index: number): void;
  onLevelSchemePick(levelSchemeId: string): void;
  onManageLevelSchemes(): void;
  onDescriptionToggle(nodeId: string, open: boolean): void;
  onDescriptionChange(nodeId: string, description: string): void;
  onDescriptionDelete(nodeId: string): void;
  onMediaToggle(nodeId: string, open: boolean): void;
  onMediaChange(nodeId: string, mediaUrl: string): void;
  onMediaOpen(nodeId: string): void;
}

export interface OutlineLineProps {
  node: OutlineNode;
  /** Posição na lista, contada de zero. */
  index: number;
  /** Número de leitura da linha: `2` para Item, `2.1` para Subitem. */
  number: string;
  /**
   * Nome de cada nível neste NoteOn, indexado por `depth`. Vem pronto da página,
   * num array só para a lista inteira: resolvê-lo por linha faria 300 buscas na
   * mesma lista de vocabulários a cada render.
   */
  levelNames: readonly string[];
  canIndent: boolean;
  canOutdent: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  /** Falso no teto de linhas do NoteOn. */
  canAdd: boolean;
  /** A descrição está revelada nesta sessão. */
  descriptionOpen: boolean;
  /** O campo de link de mídia está aberto nesta sessão. */
  mediaOpen: boolean;
  actions: OutlineLineActions;
}

/**
 * Marca de link, desenhada em vez de escrita: o emoji de corrente não tem glifo
 * nas duas fontes que o app serve localmente e sairia como caixa vazia.
 */
function LinkMark() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6.6 9.4a2.8 2.8 0 0 0 4 0l2.4-2.4a2.8 2.8 0 0 0-4-4l-1 1" />
        <path d="M9.4 6.6a2.8 2.8 0 0 0-4 0L3 9a2.8 2.8 0 0 0 4 4l1-1" />
      </g>
    </svg>
  );
}

/**
 * Uma linha da estrutura. Memoizada e com chave no id persistido: editar uma
 * linha não pode custar o re-render das outras 299 (AC-noteon-37).
 *
 * O texto digitado mora aqui até a pausa que dispara a gravação — assim a
 * digitação não passa pelo estado global a cada tecla.
 */
function OutlineLineComponent({
  node,
  index,
  number,
  levelNames,
  canIndent,
  canOutdent,
  canMoveUp,
  canMoveDown,
  canAdd,
  descriptionOpen,
  mediaOpen,
  actions
}: OutlineLineProps) {
  // O texto vive aqui enquanto o autor digita. Não há efeito de sincronia com
  // `node.title` de propósito: a página monta a linha com chave no id, então
  // trocar de linha já remonta e resemeia. Um efeito aqui faria o eco da própria
  // gravação voltar por cima do que ainda está sendo digitado.
  const [title, setTitle] = useState(node.title);
  // Digitando: os controles saem da frente do cursor até o mouse se mexer.
  const [typing, setTyping] = useState(false);
  const line = index + 1;
  const levelName = levelNames[node.depth] ?? levelNames[0] ?? LEVEL_NAMES[0];
  const hasDescription = node.description.trim() !== '';

  /**
   * Montar a estrutura sem tirar a mão do teclado: `Enter` escreve a linha irmã
   * abaixo e `Alt` com as setas laterais muda o nível. As três chamam as mesmas
   * ações dos botões da linha — o teclado é uma segunda porta, não um caminho
   * paralelo.
   *
   * `Tab` fica de fora de propósito. Ele é a convenção de outliner, mas a ordem
   * do DOM põe estilo, descrição, mídia, `+` e `✕` depois do título: capturá-lo
   * aqui deixaria todos eles fora do alcance do teclado, e o `Shift+Tab` da
   * linha seguinte tampouco chegaria neles. `Alt` com seta espelha os botões
   * `←` `→` que a linha já mostra e não custa nada disso.
   */
  const onTitleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.ctrlKey || event.metaKey) return;

    if (event.key === 'Enter' && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      if (canAdd) actions.onAddBelow(index);
      return;
    }

    if (event.altKey && event.key === 'ArrowRight') {
      event.preventDefault();
      if (canIndent) actions.onIndent(index);
      return;
    }

    if (event.altKey && event.key === 'ArrowLeft') {
      event.preventDefault();
      if (canOutdent) actions.onOutdent(index);
      return;
    }

    // Saída nomeada do campo, para quem entrou nele só de teclado.
    if (event.key === 'Escape') event.currentTarget.blur();
  };

  return (
    <div
      className="linha-estrutura"
      data-level={node.depth}
      data-testid={`linha-${line}`}
      data-style={node.style}
      data-typing={typing ? 'true' : undefined}
      // Mover o mouse é sempre o que antecede um clique: é o sinal de que o
      // autor parou de escrever e quer agir na linha.
      onMouseMove={typing ? () => setTyping(false) : undefined}
    >
      <div className="linha-controles-nivel">
        {/* O nível 0 é a seção e continua nomeado; os de baixo são numerados
            dentro dela, que é como se lê um sumário. O leitor de tela ouve
            nível e número pelo `aria-label` da própria linha.
            O nome é também o controle que o troca: é a palavra que o autor
            quer mudar, então é nela que ele clica (`LevelNamePicker`). */}
        {node.depth === 0 ? (
          <LevelNamePicker
            name={levelName}
            line={line}
            onPick={actions.onLevelSchemePick}
            onManage={actions.onManageLevelSchemes}
          />
        ) : (
          <span className="rotulo-nivel numero-linha" aria-hidden="true">
            {number}
          </span>
        )}
      </div>

      <div
        className="linha-corpo"
        // `input` borbulha: o título, a descrição e o link avisam por aqui.
        onInput={() => setTyping(true)}
        onBlur={() => setTyping(false)}
      >
        <input
          type="text"
          className={`titulo-linha estilo-${node.style}`}
          value={title}
          autoComplete="off"
          maxLength={NODE_TITLE_MAX_LENGTH}
          placeholder={COPY.outline.linePlaceholder(levelName)}
          aria-label={`${levelName} ${number}`}
          title={COPY.outline.lineKeys}
          onKeyDown={onTitleKeyDown}
          onChange={(event) => {
            setTitle(event.target.value);
            actions.onTitleChange(node.id, event.target.value);
          }}
        />

        <LineDescription
          nodeId={node.id}
          description={node.description}
          levelName={levelName}
          line={line}
          number={number}
          open={descriptionOpen}
          onToggle={actions.onDescriptionToggle}
          onChange={actions.onDescriptionChange}
          onDelete={actions.onDescriptionDelete}
        />

        <LineMedia
          nodeId={node.id}
          mediaUrl={node.mediaUrl}
          levelName={levelName}
          line={line}
          number={number}
          open={mediaOpen}
          onChange={actions.onMediaChange}
          onToggle={actions.onMediaToggle}
          onOpen={actions.onMediaOpen}
        />
      </div>

      <div className="linha-acoes">
        {/* O estilo é controle da linha, não conteúdo dela: fica no grupo de
            controles, e não abaixo do título. Embaixo ele reservaria altura em
            todas as 300 linhas e apareceria no meio da leitura da estrutura. */}
        <LineStylePicker
          style={node.style}
          levelName={levelName}
          line={line}
          number={number}
          onPick={(style) => actions.onStylePick(node.id, style)}
        />
        {/* Pedir a descrição é controle, pelo mesmo motivo. Linha que já tem
            descrição gravada não mostra este botão: ali o controle de mostrar e
            esconder já vive no corpo da linha, sempre visível. */}
        {hasDescription ? null : (
          <button
            type="button"
            className="btn btn-ghost botao-descricao"
            data-testid={`pedir-descricao-${line}`}
            aria-label={COPY.outline.addDescription(levelName, number)}
            title={COPY.outline.addDescriptionTitle}
            aria-expanded={descriptionOpen}
            onClick={() => actions.onDescriptionToggle(node.id, !descriptionOpen)}
          >
            ¶
          </button>
        )}
        {/* O acesso à mídia NÃO vive aqui: este grupo é transparente até o
            hover, e um sinal de estado que só aparece com o mouse em cima não
            diz ao autor que a linha tem vídeo (AC-noteon-22). Ele mora no corpo
            da linha, em `LineMedia`. Aqui fica só o controle de prender o link,
            que some com os irmãos. */}
        <button
          type="button"
          className="btn btn-ghost botao-midia"
          data-testid={`pedir-midia-${line}`}
          aria-label={COPY.outline.addMedia(levelName, number)}
          title={COPY.outline.addMediaTitle}
          aria-expanded={mediaOpen}
          onClick={() => actions.onMediaToggle(node.id, !mediaOpen)}
        >
          <LinkMark />
        </button>
        {/* Escrever no meio da estrutura sem descer até o fim da lista. Fica
            antes dos controles de nível, longe do ✕: acrescentar e apagar não
            podem ficar a um clique errado de distância. */}
        <button
          type="button"
          className="btn btn-ghost botao-adicionar"
          data-testid={`adicionar-abaixo-${line}`}
          aria-label={COPY.outline.addBelow(levelName, number)}
          title={COPY.outline.addBelowTitle}
          disabled={!canAdd}
          onClick={() => actions.onAddBelow(index)}
        >
          +
        </button>
        <button
          type="button"
          className="btn btn-ghost botao-mover"
          data-testid={`recuar-${line}`}
          aria-label={COPY.outline.outdent(levelName, number)}
          title={COPY.outline.outdentTitle}
          disabled={!canOutdent}
          onClick={() => actions.onOutdent(index)}
        >
          ←
        </button>
        <button
          type="button"
          className="btn btn-ghost botao-mover"
          data-testid={`avancar-${line}`}
          aria-label={COPY.outline.indent(levelName, number)}
          title={COPY.outline.indentTitle}
          disabled={!canIndent}
          onClick={() => actions.onIndent(index)}
        >
          →
        </button>
        <button
          type="button"
          className="btn btn-ghost botao-mover"
          data-testid={`subir-${line}`}
          aria-label={COPY.outline.moveUp(levelName, number)}
          disabled={!canMoveUp}
          onClick={() => actions.onMoveUp(index)}
        >
          ↑
        </button>
        <button
          type="button"
          className="btn btn-ghost botao-mover"
          data-testid={`descer-${line}`}
          aria-label={COPY.outline.moveDown(levelName, number)}
          disabled={!canMoveDown}
          onClick={() => actions.onMoveDown(index)}
        >
          ↓
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          data-testid={`remover-${line}`}
          aria-label={COPY.outline.remove(levelName, number)}
          onClick={() => actions.onRemove(index)}
        >
          ✕
        </button>
      </div>
    </div>
  );
}

export const OutlineLine = memo(OutlineLineComponent);
