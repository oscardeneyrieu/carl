import { chunkText, countWords, deriveTitle } from '@/lib/chunk-text';
import { MAX_CHUNK_CHARS } from '@/server/schemas';

function words(count: number, word = 'mot'): string {
  return Array.from({ length: count }, () => word).join(' ');
}

/** Phrase de `count` mots qui se termine par un point. */
function sentence(count: number): string {
  return `${words(count - 1)} fin.`;
}

function allWords(chunks: readonly string[]): string[] {
  return chunks.join(' ').split(/\s+/).filter(Boolean);
}

describe('countWords', () => {
  it('counts words separated by any whitespace', () => {
    expect(countWords('  un deux\n\ttrois  ')).toBe(3);
    expect(countWords('   ')).toBe(0);
  });
});

describe('chunkText', () => {
  it('returns no chunk for empty text', () => {
    expect(chunkText('')).toEqual([]);
    expect(chunkText(' \n\n  ')).toEqual([]);
  });

  it('keeps a short text as a single trimmed chunk', () => {
    expect(chunkText('  Bonjour.\r\n\r\nSecond paragraphe.  ')).toEqual(['Bonjour.\n\nSecond paragraphe.']);
  });

  it('cuts between paragraphs, never inside one, and respects the limit', () => {
    const paragraphs = Array.from({ length: 6 }, (_, i) => `${words(39, `p${i}`)} fin.`);
    const chunks = chunkText(paragraphs.join('\n\n'), { maxWords: 100 });

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(countWords(chunk)).toBeLessThanOrEqual(100);
      for (const part of chunk.split('\n\n')) expect(paragraphs).toContain(part);
    }
    expect(allWords(chunks)).toEqual(allWords(paragraphs));
  });

  it('prefers to cut before a heading once the chunk is half full', () => {
    const text = [words(60), '## Nouveau titre', words(20), words(30)].join('\n\n');

    const chunks = chunkText(text, { maxWords: 100 });

    expect(chunks).toHaveLength(2);
    expect(chunks[1].startsWith('## Nouveau titre')).toBe(true);
  });

  it('treats a heading glued to its paragraph as a boundary', () => {
    const text = `${words(60)}\n# Titre\n${words(50)}`;

    const chunks = chunkText(text, { maxWords: 100 });

    expect(chunks[1].startsWith('# Titre')).toBe(true);
  });

  it('splits an oversized paragraph at sentence ends', () => {
    const paragraph = Array.from({ length: 10 }, () => sentence(30)).join(' ');

    const chunks = chunkText(paragraph, { maxWords: 100 });

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(countWords(chunk)).toBeLessThanOrEqual(100);
      expect(chunk.endsWith('fin.')).toBe(true);
    }
    expect(allWords(chunks)).toEqual(allWords([paragraph]));
  });

  it('handles ! ? … and closing quotes as sentence ends', () => {
    const paragraph = `${words(40)} vraiment ! ${words(40)} pourquoi ? ${words(40)} « fin… » ${words(40)} dernier.`;

    const chunks = chunkText(paragraph, { maxWords: 50 });

    expect(chunks.map((chunk) => chunk.slice(-1))).toEqual(['!', '?', '»', '.']);
    expect(allWords(chunks)).toEqual(allWords([paragraph]));
  });

  it('falls back to cutting by words for a sentence with no punctuation', () => {
    const chunks = chunkText(words(250), { maxWords: 100 });

    expect(chunks.map(countWords)).toEqual([100, 100, 50]);
  });

  it('uses about 1500 words per chunk by default', () => {
    const paragraphs = Array.from({ length: 40 }, () => sentence(100));
    const chunks = chunkText(paragraphs.join('\n\n'));

    expect(chunks).toHaveLength(3);
    expect(countWords(chunks[0])).toBe(1500);
  });

  it('also caps chunks by characters, down to text without any space', () => {
    const blob = 'x'.repeat(25);
    const chunks = chunkText(`Court.\n\n${blob}`, { maxChars: 10 });

    expect(chunks.every((chunk) => chunk.length <= 10)).toBe(true);
    expect(chunks.join('')).toBe(`Court.${blob}`);
  });

  it('keeps every default chunk under the server limit', () => {
    const longWords = Array.from({ length: 3000 }, () => 'anticonstitutionnellement').join(' ');

    expect(chunkText(longWords).every((chunk) => chunk.length <= MAX_CHUNK_CHARS)).toBe(true);
  });
});

describe('deriveTitle', () => {
  it('uses the first heading', () => {
    expect(deriveTitle('Intro sans titre\n\n## La photosynthèse\n\nTexte')).toBe('La photosynthèse');
  });

  it('falls back to the first line, shortened', () => {
    const title = deriveTitle(`${words(30, 'longmot')}\n\nsuite`);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(title.endsWith('…')).toBe(true);
  });

  it('keeps a short first line as is and strips markdown markers', () => {
    expect(deriveTitle('**Notes de cours**\nsuite')).toBe('Notes de cours');
  });

  it('has a default for empty text', () => {
    expect(deriveTitle('  ')).toBe('Texte importé');
  });
});
