import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { COPY, FORBIDDEN_TERMS, LEVEL_NAMES, VOCABULARY } from '../../src/core/vocabulary';

/** Varre recursivamente os fontes, ignorando build. */
function sourceFiles(dir: string, extensions: string[]): string[] {
  const found: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'dist' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...sourceFiles(full, extensions));
    else if (extensions.includes(path.extname(entry.name))) found.push(full);
  }
  return found;
}

/** Texto de interface: literais em JSX e strings de `vocabulary.ts`. */
function interfaceText(source: string): string {
  const jsxText = source.match(/>[^<>{}]+</g) ?? [];
  const quoted = source.match(/'[^'\n]{4,}'/g) ?? [];
  return [...jsxText, ...quoted].join('\n');
}

/**
 * Identificadores do domínio de live que não podem voltar ao código (AC-noteon-27).
 * `Block` e `Run` são conferidos só em caixa alta e nas formas camelCase/snake_case:
 * `block` sozinho e em caixa baixa é palavra-chave de CSS, não identificador.
 */
const FORBIDDEN_IDENTIFIERS = [
  /\bRundowns?\b/i,
  /\bBeats?\b/i,
  /\bRunSteps?\b/i,
  /\bLibraryItems?\b/i,
  /\blibrary_items?\b/,
  /\bAttachments?\b/i,
  /clave/i,
  /\bBlocks?\b/,
  /\bblock[A-Z_]/,
  /\bblocks\b/,
  /\bRuns?\b/,
  /\brun_(steps?|cuts?)\b/
];

describe('AC-noteon-27 — nenhum identificador do domínio de live sobrou no código', () => {
  it('src, server e shared não carregam Rundown, Block, Beat, Run, LibraryItem, Attachment nem clave', () => {
    const files = [
      ...sourceFiles(path.resolve('src'), ['.ts', '.tsx']),
      ...sourceFiles(path.resolve('server/src'), ['.ts', '.sql']),
      ...sourceFiles(path.resolve('shared'), ['.ts'])
    ]
      // O módulo de vocabulário declara a própria lista proibida: é a fonte da
      // varredura, não uma violação dela.
      .filter((file) => file !== path.resolve('src/core/vocabulary.ts'));

    expect(files.length).toBeGreaterThan(15);

    const offences: string[] = [];
    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8');
      for (const pattern of FORBIDDEN_IDENTIFIERS) {
        const hits = source.match(new RegExp(pattern, pattern.flags.includes('i') ? 'gi' : 'g'));
        if (hits) {
          offences.push(`${path.relative(process.cwd(), file)}: ${pattern} (${hits.length}×)`);
        }
      }
    }
    expect(offences).toEqual([]);
  });

  it('nenhum arquivo de banco, rota ou cabeçalho carrega o nome antigo do app', () => {
    const paths = fs.readFileSync(path.resolve('server/src/db/paths.ts'), 'utf8');
    expect(paths).toContain("'noteon.db'");

    const media = fs.readFileSync(path.resolve('server/src/routes/media.ts'), 'utf8');
    expect(media).toContain('x-noteon-filename');

    const manifest = JSON.parse(fs.readFileSync(path.resolve('manifest.json'), 'utf8'));
    expect(manifest.slug).toBe('noteon');

    const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
    expect(pkg.name).toBe('noteon');
  });
});

describe('AC-noteon-27 — a interface fala o vocabulário do NoteOn', () => {
  it('o módulo carrega os termos do produto', () => {
    expect(VOCABULARY.appName).toBe('NoteOn');
    expect(VOCABULARY.module).toBe('Módulo');
    expect(VOCABULARY.item).toBe('Item');
    expect(VOCABULARY.subitem).toBe('Subitem');
    expect(VOCABULARY.style).toBe('Estilo');
    expect(VOCABULARY.description).toBe('Descrição');
    expect(VOCABULARY.media).toBe('Mídia');
    expect(LEVEL_NAMES).toEqual(['Módulo', 'Item', 'Subitem']);
  });

  it('nenhum texto de interface cita o vocabulário de live', () => {
    const files = sourceFiles(path.resolve('src'), ['.tsx']);
    expect(files.length).toBeGreaterThan(3);

    const offences: string[] = [];
    for (const file of files) {
      const text = interfaceText(fs.readFileSync(file, 'utf8')).toLowerCase();
      for (const term of FORBIDDEN_TERMS) {
        const hits = text.match(new RegExp(`\\b${term}\\b`, 'g'));
        if (hits) offences.push(`${path.relative(process.cwd(), file)}: ${term} (${hits.length}×)`);
      }
    }
    expect(offences).toEqual([]);
  });

  it('as strings de tela saem do módulo de vocabulário, não de literais soltos', () => {
    expect(COPY.noteons.heading).toBe(VOCABULARY.noteonPlural);
    expect(COPY.noteons.create).toContain(VOCABULARY.noteon);
    expect(COPY.noteons.deleteConfirm).toContain(VOCABULARY.noteon);
  });
});

describe('AC-noteon-31 — as fontes são servidas localmente e o movimento respeita reduced-motion', () => {
  it('nenhuma folha de estilo busca fonte em host externo', () => {
    const files = sourceFiles(path.resolve('src'), ['.css']);
    for (const file of files) {
      const css = fs.readFileSync(file, 'utf8');
      expect(css, file).not.toMatch(/@import\s+url\(['"]?https?:/i);
      expect(css, file).not.toMatch(/src:\s*url\(['"]?https?:/i);
      expect(css, file).not.toContain('fonts.googleapis.com');
      expect(css, file).not.toContain('fonts.gstatic.com');
    }

    const index = fs.readFileSync(path.resolve('index.html'), 'utf8');
    expect(index).not.toMatch(/<link[^>]+https?:/i);
  });

  it('os dois arquivos de fonte existem em public/fonts', () => {
    for (const font of ['inter-variable.woff2', 'jetbrains-mono-variable.woff2']) {
      const file = path.resolve('public/fonts', font);
      expect(fs.existsSync(file), font).toBe(true);
      expect(fs.statSync(file).size).toBeGreaterThan(1000);
    }
  });

  it('o bloco de reduced-motion anula animação e transição', () => {
    const motion = fs.readFileSync(path.resolve('src/ui/motion.css'), 'utf8');
    expect(motion).toContain('prefers-reduced-motion: reduce');
    expect(motion).toMatch(/animation-duration:\s*0\.001s\s*!important/);
    expect(motion).toMatch(/transition-duration:\s*0\.001s\s*!important/);
  });
});
