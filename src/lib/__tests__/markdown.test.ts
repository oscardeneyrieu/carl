import { parseInline, parseMarkdown } from '@/lib/markdown';

describe('parseInline', () => {
  it('splits bold and italic runs', () => {
    expect(parseInline('Un **mot fort** et un *mot penché*, puis __gras__ et _italique_.')).toEqual([
      { text: 'Un ' },
      { text: 'mot fort', bold: true },
      { text: ' et un ' },
      { text: 'mot penché', italic: true },
      { text: ', puis ' },
      { text: 'gras', bold: true },
      { text: ' et ' },
      { text: 'italique', italic: true },
      { text: '.' },
    ]);
  });

  it('leaves plain text and lone stars alone', () => {
    expect(parseInline('2 * 3 = 6')).toEqual([{ text: '2 * 3 = 6' }]);
  });
});

describe('parseMarkdown', () => {
  it('reads headings, paragraphs, lists and quotes', () => {
    const blocks = parseMarkdown(
      '## Titre\nPremière ligne\nsuite de la ligne.\r\n\r\n- un\n- deux\n\n1. premier\n2) second\n\n> Citation',
    );

    expect(blocks).toEqual([
      { type: 'heading', level: 2, inlines: [{ text: 'Titre' }] },
      { type: 'paragraph', inlines: [{ text: 'Première ligne suite de la ligne.' }] },
      { type: 'list', ordered: false, items: [[{ text: 'un' }], [{ text: 'deux' }]] },
      { type: 'list', ordered: true, items: [[{ text: 'premier' }], [{ text: 'second' }]] },
      { type: 'quote', inlines: [{ text: 'Citation' }] },
    ]);
  });

  it('returns nothing for blank text', () => {
    expect(parseMarkdown(' \n\n ')).toEqual([]);
  });

  it('starts a new list when the kind changes', () => {
    const blocks = parseMarkdown('- a\n1. b');
    expect(blocks.map((block) => block.type === 'list' && block.ordered)).toEqual([false, true]);
  });
});
