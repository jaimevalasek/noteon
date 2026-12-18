import { createElement, useMemo } from 'react';
import type { ReactNode } from 'react';
import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import './lineDescription.css';

/**
 * A gramática das descrições, usada na leitura e no campo: as duas telas têm de
 * reconhecer a mesma coisa no mesmo texto.
 *
 * Saem as construções que surpreendem quem escreve texto corrido: `---` logo
 * abaixo de um parágrafo o transformaria em título, e recuar com espaços viraria
 * bloco de código. Título se escreve com `#`, código com crases.
 */
export const descriptionMarkdown = markdown({
  base: markdownLanguage,
  extensions: { remove: ['SetextHeading', 'IndentedCode', 'Subscript', 'Superscript', 'Emoji'] },
  completeHTMLTags: false
});

const { parser } = descriptionMarkdown.language;

type MarkdownNode = ReturnType<typeof parser.parse>['topNode'];

/**
 * O endereço que um link pode abrir, ou `null` quando ele não é um. Só web e
 * e-mail: `javascript:` e parentes ficam como texto.
 */
export function linkHref(url: string): string | null {
  if (/^(https?:\/\/|mailto:)/i.test(url)) return url;
  if (/^[^\s/:@]+@[^\s/:@]+\.[^\s/:@]+$/.test(url)) return `mailto:${url}`;
  if (/^[\w-]+(\.[\w-]+)+([/?#:]|$)/.test(url)) return `https://${url}`;
  return null;
}

/** Sinais de Markdown: dizem o formato e não aparecem no texto lido. */
const SIGNS = new Set([
  'HeaderMark',
  'QuoteMark',
  'ListMark',
  'TaskMarker',
  'EmphasisMark',
  'StrikethroughMark',
  'CodeMark',
  'LinkMark'
]);

const INLINE_TAGS: Record<string, [tag: string, className: string]> = {
  StrongEmphasis: ['strong', 'md-strong'],
  Emphasis: ['em', 'md-emphasis'],
  Strikethrough: ['del', 'md-strikethrough'],
  InlineCode: ['code', 'md-code']
};

function element(tag: string, className: string | undefined, children: ReactNode[]): ReactNode {
  return createElement(tag, { className }, ...children);
}

function link(href: string, children: ReactNode[]): ReactNode {
  return createElement(
    'a',
    { className: 'md-link', href, target: '_blank', rel: 'noreferrer' },
    ...children
  );
}

/** O conteúdo de um nó entre duas posições, com os sinais fora. */
function renderInline(
  text: string,
  node: MarkdownNode,
  from = node.from,
  to = node.to
): ReactNode[] {
  const parts: ReactNode[] = [];
  let position = from;
  // O recuo que alinha a continuação de uma lista é do código, não do texto.
  const pushText = (end: number) => {
    if (end > position) parts.push(text.slice(position, end).replace(/\n[ \t]+/g, '\n'));
  };

  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.from < from || child.to > to) continue;
    pushText(child.from);
    position = child.to;
    if (!SIGNS.has(child.name)) {
      parts.push(renderInlineNode(text, child));
    } else if (/^(QuoteMark|TaskMarker)$/.test(child.name) && text[position] === ' ') {
      position += 1;
    }
  }
  pushText(to);
  return parts;
}

function renderInlineNode(text: string, node: MarkdownNode): ReactNode {
  const source = text.slice(node.from, node.to);
  const inline = INLINE_TAGS[node.name];
  if (inline) return element(inline[0], inline[1], renderInline(text, node));

  switch (node.name) {
    case 'HardBreak':
      return '\n';
    case 'Escape':
      return source.slice(1);
    case 'URL': {
      const href = linkHref(source);
      return href ? link(href, [source]) : source;
    }
    case 'Autolink':
      return createElement('span', null, ...renderInline(text, node));
    case 'Link':
    case 'Image': {
      // `[assim]`, sem endereço, é texto entre colchetes. A imagem fica como link:
      // carregá-la sozinha faria o app, que é local, chamar outro servidor.
      const url = node.getChild('URL');
      const href = url && linkHref(text.slice(url.from, url.to));
      if (!href) return source;
      const [open, close] = node.getChildren('LinkMark');
      return link(href, renderInline(text, node, open.to, close.from));
    }
    default:
      return source;
  }
}

function renderBlocks(text: string, parent: MarkdownNode): ReactNode[] {
  const elements: ReactNode[] = [];
  for (let child = parent.firstChild; child; child = child.nextSibling) {
    if (!SIGNS.has(child.name)) elements.push(renderBlock(text, child));
  }
  return elements;
}

function renderBlock(text: string, node: MarkdownNode): ReactNode {
  const heading = /^ATXHeading(\d)$/.exec(node.name);
  if (heading) {
    // O `h1` da página é o nome do NoteOn; os títulos da descrição ficam abaixo.
    const level = Number(heading[1]);
    return element(
      `h${Math.min(level + 2, 6)}`,
      `md-heading md-heading-${level}`,
      renderInline(text, node)
    );
  }

  switch (node.name) {
    case 'Paragraph':
      return element('p', undefined, renderInline(text, node));
    case 'BulletList':
      return element('ul', undefined, renderBlocks(text, node));
    case 'OrderedList': {
      const mark = node.firstChild?.getChild('ListMark');
      const start = mark ? Number.parseInt(text.slice(mark.from, mark.to), 10) : 1;
      return createElement('ol', { start }, ...renderBlocks(text, node));
    }
    case 'ListItem':
      return element(
        'li',
        node.getChild('Task') ? 'md-task-item' : undefined,
        renderBlocks(text, node)
      );
    case 'Task':
      return renderTask(text, node);
    case 'Blockquote':
      return element('blockquote', 'md-quote', renderBlocks(text, node));
    case 'FencedCode': {
      const code = node.getChildren('CodeText').map((part) => text.slice(part.from, part.to));
      return element('pre', 'md-code-block', [element('code', undefined, [code.join('')])]);
    }
    case 'HorizontalRule':
      return element('hr', 'md-rule', []);
    case 'Table':
      return renderTable(text, node);
    default:
      // HTML e o que mais a gramática separar continua sendo o texto do autor.
      return element('p', undefined, [text.slice(node.from, node.to)]);
  }
}

/** Na leitura a caixa só informa: marcar é editar, e isso acontece no campo. */
function renderTask(text: string, node: MarkdownNode): ReactNode {
  const marker = node.getChild('TaskMarker');
  const checked = marker !== null && /x/i.test(text.slice(marker.from, marker.to));
  return createElement(
    'p',
    null,
    createElement('span', {
      className: 'md-task',
      role: 'checkbox',
      'aria-checked': checked,
      'aria-disabled': true,
      'aria-label': text.slice(marker?.to ?? node.from, node.to).trim()
    }),
    element('span', checked ? 'md-done' : undefined, renderInline(text, node))
  );
}

function renderTable(text: string, node: MarkdownNode): ReactNode {
  const header = node.getChild('TableHeader');
  const divider = node.getChild('TableDelimiter');
  const alignments = (divider ? text.slice(divider.from, divider.to) : '')
    .replace(/^\s*\||\|\s*$/g, '')
    .split('|')
    .map((cell) => {
      const rule = cell.trim();
      if (!rule.endsWith(':')) return undefined;
      return rule.startsWith(':') ? ('center' as const) : ('right' as const);
    });

  const row = (line: MarkdownNode, tag: 'th' | 'td') => {
    // A célula vazia não gera nó: quem conta as colunas são os separadores.
    const cells: ReactNode[][] = alignments.map(() => []);
    let column = 0;
    for (let child = line.firstChild; child; child = child.nextSibling) {
      if (child.name === 'TableCell') cells[column] = renderInline(text, child);
      else if (child.from > line.from) column += 1;
    }
    return createElement(
      'tr',
      null,
      ...cells
        .slice(0, alignments.length)
        .map((cell, index) =>
          createElement(tag, { style: { textAlign: alignments[index] } }, ...cell)
        )
    );
  };

  return element('div', 'md-table', [
    element('table', undefined, [
      element('thead', undefined, header ? [row(header, 'th')] : []),
      element(
        'tbody',
        undefined,
        node.getChildren('TableRow').map((line) => row(line, 'td'))
      )
    ])
  ]);
}

/**
 * A descrição lida, com o Markdown que o autor escreveu já formatado. O texto
 * vira elementos do React, nunca HTML: uma tag digitada aparece como foi escrita.
 */
export function MarkdownView({ text }: { text: string }) {
  const elements = useMemo(() => renderBlocks(text, parser.parse(text).topNode), [text]);
  return createElement('div', { className: 'markdown-view' }, ...elements);
}
