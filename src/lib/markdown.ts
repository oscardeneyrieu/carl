/**
 * Markdown minimal pour la lecture : titres, paragraphes, listes, citations, gras, italique.
 * Le texte est rendu en <Text>, jamais en HTML : aucun risque d'injection.
 */

export interface Inline {
  text: string;
  bold?: boolean;
  italic?: boolean;
}

export type MarkdownBlock =
  | { type: 'heading'; level: number; inlines: Inline[] }
  | { type: 'paragraph'; inlines: Inline[] }
  | { type: 'quote'; inlines: Inline[] }
  | { type: 'list'; ordered: boolean; items: Inline[][] };

const HEADING = /^(#{1,6})\s+(.*)$/;
const BULLET = /^\s*[-*+]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;
const INLINE = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;

export function parseInline(text: string): Inline[] {
  const inlines: Inline[] = [];
  let cursor = 0;
  for (const match of text.matchAll(INLINE)) {
    const index = match.index ?? 0;
    if (index > cursor) inlines.push({ text: text.slice(cursor, index) });
    const token = match[0];
    const strong = token.startsWith('**') || token.startsWith('__');
    inlines.push(strong ? { text: token.slice(2, -2), bold: true } : { text: token.slice(1, -1), italic: true });
    cursor = index + token.length;
  }
  if (cursor < text.length) inlines.push({ text: text.slice(cursor) });
  return inlines;
}

function listItem(line: string): { ordered: boolean; text: string } | null {
  const bullet = BULLET.exec(line);
  if (bullet) return { ordered: false, text: bullet[1] };
  const numbered = NUMBERED.exec(line);
  if (numbered) return { ordered: true, text: numbered[1] };
  return null;
}

function parseParagraphLines(lines: readonly string[]): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let prose: string[] = [];
  const flushProse = () => {
    if (prose.length > 0) blocks.push({ type: 'paragraph', inlines: parseInline(prose.join(' ')) });
    prose = [];
  };

  for (const line of lines) {
    const heading = HEADING.exec(line);
    const item = listItem(line);
    const quote = QUOTE.exec(line);
    if (heading) {
      flushProse();
      blocks.push({ type: 'heading', level: heading[1].length, inlines: parseInline(heading[2]) });
    } else if (item) {
      flushProse();
      const last = blocks[blocks.length - 1];
      if (last?.type === 'list' && last.ordered === item.ordered) last.items.push(parseInline(item.text));
      else blocks.push({ type: 'list', ordered: item.ordered, items: [parseInline(item.text)] });
    } else if (quote) {
      flushProse();
      blocks.push({ type: 'quote', inlines: parseInline(quote[1]) });
    } else {
      prose.push(line.trim());
    }
  }
  flushProse();
  return blocks;
}

export function parseMarkdown(markdown: string): MarkdownBlock[] {
  return markdown
    .replace(/\r\n?/g, '\n')
    .split(/\n[ \t]*\n/)
    .map((paragraph) => paragraph.split('\n').filter((line) => line.trim().length > 0))
    .filter((lines) => lines.length > 0)
    .flatMap(parseParagraphLines);
}
