import { useEffect, useRef } from 'react';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { insertNewlineContinueMarkupCommand } from '@codemirror/lang-markdown';
import { ensureSyntaxTree, syntaxTree } from '@codemirror/language';
import { EditorState, Prec } from '@codemirror/state';
import type { Extension, Range, Text } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  keymap,
  placeholder as placeholderText
} from '@codemirror/view';
import type { DecorationSet, ViewUpdate } from '@codemirror/view';
import { descriptionMarkdown, linkHref } from './MarkdownView';
import './lineDescription.css';

interface MarkdownEditorProps {
  id: string;
  /** Texto inicial. Depois de montado, quem manda no texto é o campo. */
  value: string;
  maxLength: number;
  placeholder: string;
  label: string;
  onChange(value: string): void;
}

type SyntaxNode = ReturnType<typeof syntaxTree>['topNode'];

/** Recuo do texto de uma lista, e quanto cada espaço antes do sinal acrescenta. */
const LIST_INDENT_PX = 18;
const NESTED_SPACE_PX = 9;

const HIDDEN = Decoration.replace({});
const SIGN = Decoration.mark({ class: 'md-sign' });
const LINK = Decoration.mark({ class: 'md-link' });
const DONE = Decoration.mark({ class: 'md-done' });
const LIST_NUMBER = Decoration.mark({ class: 'md-list-number' });
const NESTED_SPACE = Decoration.mark({ class: 'md-nested-space' });

const INLINE_STYLES: Record<string, Decoration> = {
  StrongEmphasis: Decoration.mark({ class: 'md-strong' }),
  Emphasis: Decoration.mark({ class: 'md-emphasis' }),
  Strikethrough: Decoration.mark({ class: 'md-strikethrough' }),
  InlineCode: Decoration.mark({ class: 'md-code' })
};

class Ornament extends WidgetType {
  constructor(private readonly className: string) {
    super();
  }

  override eq(other: Ornament) {
    return other.className === this.className;
  }

  override toDOM() {
    const ornament = document.createElement('span');
    ornament.className = this.className;
    ornament.setAttribute('aria-hidden', 'true');
    return ornament;
  }

  // O clique no enfeite é do texto: põe o cursor na linha.
  override ignoreEvent() {
    return false;
  }
}

const BULLET = Decoration.replace({ widget: new Ornament('md-bullet') });
const RULE = Decoration.replace({ widget: new Ornament('md-rule') });

/** `- [ ]` como caixa. Clicar nela troca o `[ ]` do texto por `[x]`, e volta. */
class TaskBox extends WidgetType {
  constructor(
    private readonly checked: boolean,
    private readonly label: string
  ) {
    super();
  }

  override eq(other: TaskBox) {
    return other.checked === this.checked && other.label === this.label;
  }

  override toDOM(view: EditorView) {
    const box = document.createElement('span');
    box.className = 'md-task';
    box.setAttribute('role', 'checkbox');
    box.setAttribute('aria-checked', String(this.checked));
    box.setAttribute('aria-label', this.label);
    box.addEventListener('mousedown', (event) => {
      event.preventDefault();
      const start = view.posAtDOM(box);
      const line = view.state.doc.lineAt(start);
      const state = line.text.indexOf('[', start - line.from) + 1;
      if (state === 0) return;
      view.dispatch({
        changes: {
          from: line.from + state,
          to: line.from + state + 1,
          insert: this.checked ? ' ' : 'x'
        },
        userEvent: 'input'
      });
    });
    return box;
  }
}

/**
 * O formato de cada trecho, recalculado a cada tecla e a cada movimento do
 * cursor. O documento nunca muda aqui: um sinal de Markdown só some da vista, e
 * volta apagado quando o cursor entra no trecho, para o autor poder desfazê-lo.
 */
class PreviewBuilder {
  private readonly doc: Text;
  private readonly found: Range<Decoration>[] = [];

  constructor(private readonly view: EditorView) {
    this.doc = view.state.doc;
  }

  build(): DecorationSet {
    const { state } = this.view;
    const tree = ensureSyntaxTree(state, this.doc.length, 100) ?? syntaxTree(state);
    tree.iterate({
      enter: ({ node }) => {
        this.visit(node);
      }
    });
    return Decoration.set(this.found, true);
  }

  private visit(node: SyntaxNode) {
    const { name, from, to } = node;
    const heading = /^ATXHeading(\d)$/.exec(name);
    if (heading) return this.addHeading(node, heading[1]);
    if (INLINE_STYLES[name]) return this.addInline(node, INLINE_STYLES[name]);

    switch (name) {
      case 'Link':
      case 'Image':
        return this.addLink(node);
      case 'URL':
        if (/^(Link|Image)$/.test(node.parent?.name ?? '')) return;
        if (linkHref(this.read(from, to))) this.add(LINK, from, to);
        return;
      case 'Escape':
        return this.addSign(from, from + 1, this.touched(from, to));
      case 'Blockquote':
        return this.styleLines(from, to, 'md-quote');
      case 'QuoteMark':
        return this.addSign(from, this.pastSpace(to), this.lineTouched(from));
      case 'FencedCode':
        this.styleLines(from, to, 'md-code-block');
        for (const mark of [...node.getChildren('CodeMark'), ...node.getChildren('CodeInfo')]) {
          this.add(SIGN, mark.from, mark.to);
        }
        return;
      case 'HorizontalRule':
        return this.add(this.lineTouched(from) ? SIGN : RULE, from, to);
      case 'Table':
        return this.styleLines(from, to, 'md-table-line');
      case 'TableHeader':
        return this.add(INLINE_STYLES.StrongEmphasis, from, to);
      case 'TableDelimiter':
        return this.add(SIGN, from, to);
      case 'ListMark':
        return this.addListMark(node);
    }
  }

  private addHeading(node: SyntaxNode, level: string) {
    this.styleLines(node.from, node.to, `md-heading md-heading-${level}`);
    const revealed = this.lineTouched(node.from);
    for (const mark of node.getChildren('HeaderMark')) {
      this.addSign(mark.from, this.pastSpace(mark.to), revealed);
    }
  }

  private addInline(node: SyntaxNode, style: Decoration) {
    this.add(style, node.from, node.to);
    const revealed = this.touched(node.from, node.to);
    for (let mark = node.firstChild; mark; mark = mark.nextSibling) {
      if (/^(Emphasis|Strikethrough|Code)Mark$/.test(mark.name)) {
        this.addSign(mark.from, mark.to, revealed);
      }
    }
  }

  private addLink(node: SyntaxNode) {
    const url = node.getChild('URL');
    if (!url || !linkHref(this.read(url.from, url.to))) return;
    const [open, close] = node.getChildren('LinkMark');
    const revealed = this.touched(node.from, node.to);
    this.addSign(open.from, open.to, revealed);
    this.add(LINK, open.to, close.from);
    this.addSign(close.from, node.to, revealed);
  }

  private addListMark(mark: SyntaxNode) {
    this.alignListLine(mark.from);
    const item = mark.parent;
    const task = item?.getChild('Task');
    const marker = task?.getChild('TaskMarker');
    if (task && marker) {
      const checked = /x/i.test(this.read(marker.from, marker.to));
      const label = this.read(marker.to, task.to).trim();
      const box = Decoration.replace({ widget: new TaskBox(checked, label) });
      this.add(this.touched(mark.from, marker.to) ? SIGN : box, mark.from, marker.to);
      if (checked) this.add(DONE, this.pastSpace(marker.to), task.to);
    } else if (item?.parent?.name === 'OrderedList') {
      this.add(LIST_NUMBER, mark.from, mark.to);
    } else {
      this.add(this.touched(mark.from, mark.to) ? SIGN : BULLET, mark.from, mark.to);
    }
  }

  /** A linha que quebra continua alinhada com o texto do item, não com o sinal. */
  private alignListLine(markFrom: number) {
    const line = this.doc.lineAt(markFrom);
    const indent = markFrom - line.from;
    if (line.text.slice(0, indent).trim()) return;
    const hang = LIST_INDENT_PX + indent * NESTED_SPACE_PX;
    const alignment = Decoration.line({
      class: 'md-list-line',
      attributes: { style: `--md-hang: ${hang}px` }
    });
    this.found.push(alignment.range(line.from));
    this.add(NESTED_SPACE, line.from, markFrom);
  }

  private add(decoration: Decoration, from: number, to: number) {
    if (to > from) this.found.push(decoration.range(from, to));
  }

  private addSign(from: number, to: number, revealed: boolean) {
    this.add(revealed ? SIGN : HIDDEN, from, to);
  }

  private styleLines(from: number, to: number, className: string) {
    const last = this.doc.lineAt(to).number;
    for (let number = this.doc.lineAt(from).number; number <= last; number += 1) {
      this.found.push(Decoration.line({ class: className }).range(this.doc.line(number).from));
    }
  }

  private read(from: number, to: number) {
    return this.doc.sliceString(from, to);
  }

  private pastSpace(position: number) {
    return this.read(position, position + 1) === ' ' ? position + 1 : position;
  }

  /** O cursor está no trecho, ou encostado nele. */
  private touched(from: number, to: number) {
    const { ranges } = this.view.state.selection;
    return this.view.hasFocus && ranges.some((range) => range.from <= to && range.to >= from);
  }

  private lineTouched(position: number) {
    const line = this.doc.lineAt(position);
    return this.touched(line.from, line.to);
  }
}

const continueMarkup = insertNewlineContinueMarkupCommand({ nonTightLists: false });

/**
 * `Enter` continua a lista ou a citação, e num item vazio sai dela. Sair deixa
 * uma linha em branco: sem ela, o Markdown ainda lê o texto seguinte como parte
 * do item, e o card o mostraria dentro da lista.
 */
const continueOrLeaveMarkup = Prec.highest(
  keymap.of([
    {
      key: 'Enter',
      run: (view) => {
        if (!continueMarkup(view)) return false;
        const { doc, selection } = view.state;
        const line = doc.lineAt(selection.main.head);
        const left = !line.text && line.number > 1 && doc.line(line.number - 1).text.trim();
        if (left) view.dispatch(view.state.replaceSelection('\n'), { userEvent: 'input' });
        return true;
      }
    }
  ])
);

const livePreview = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = new PreviewBuilder(view).build();
    }

    update(update: ViewUpdate) {
      const parsed = syntaxTree(update.startState) !== syntaxTree(update.state);
      if (update.docChanged || update.selectionSet || update.focusChanged || parsed) {
        this.decorations = new PreviewBuilder(update.view).build();
      }
    }
  },
  { decorations: (plugin) => plugin.decorations }
);

/** O teto do campo, com o comportamento do `maxLength` nativo: entra o que couber. */
function limitLength(maxLength: number): Extension {
  return EditorState.transactionFilter.of((transaction) => {
    const excess = transaction.newDoc.length - maxLength;
    if (excess <= 0 || transaction.newDoc.length <= transaction.startState.doc.length) {
      return transaction;
    }
    const inserted: { from: number; to: number; text: string }[] = [];
    transaction.changes.iterChanges((from, to, _fromNew, _toNew, text) =>
      inserted.push({ from, to, text: text.toString() })
    );
    if (inserted.length !== 1) return [];
    const [{ from, to, text }] = inserted;
    const insert = text.slice(0, text.length - excess);
    return {
      changes: { from, to, insert },
      selection: { anchor: from + insert.length },
      scrollIntoView: true
    };
  });
}

/**
 * O campo da descrição. Reconhece Markdown enquanto o autor digita e mostra o
 * formato ali mesmo; o que se grava é o texto Markdown, tal como foi escrito.
 */
export function MarkdownEditor({
  id,
  value,
  maxLength,
  placeholder,
  label,
  onChange
}: MarkdownEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const latestOnChange = useRef(onChange);

  useEffect(() => {
    latestOnChange.current = onChange;
  }, [onChange]);

  // Monta uma vez só. Recriar o editor quando `value` volta da gravação perderia
  // o cursor e o desfazer no meio da digitação.
  useEffect(() => {
    if (!host.current) return;
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        selection: { anchor: EditorState.create({ doc: value }).doc.length },
        extensions: [
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          continueOrLeaveMarkup,
          descriptionMarkdown,
          livePreview,
          limitLength(maxLength),
          placeholderText(placeholder),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            id,
            class: 'campo-descricao',
            'aria-label': label,
            spellcheck: 'true',
            autocorrect: 'on',
            autocapitalize: 'sentences'
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) latestOnChange.current(update.state.doc.toString());
          })
        ]
      })
    });
    view.focus();
    return () => view.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div className="markdown-editor" ref={host} />;
}
