import { describe, expect, it } from 'vitest';
import { parseArenaExport } from './arena.js';

describe('parseArenaExport', () => {
  it('reads an Arena export, dropping set codes and counting the companion once', () => {
    const result = parseArenaExport(
      [
        'About',
        'Name Boros Test',
        '',
        'Companion',
        '1 Lurrus of the Dream-Den (IKO) 226',
        '',
        'Deck',
        '4 Lightning Strike (DMU) 137',
        '2 Lightning Strike (XLN) 149',
        '54 Mountain',
        '',
        'Sideboard',
        '1 Lurrus of the Dream-Den (IKO) 226',
        "14 Witch's Oven",
      ].join('\r\n'),
    );

    expect(result.errors).toEqual([]);
    expect(result.deckName).toBe('Boros Test');
    expect(result.cards.mainboard).toEqual([
      { quantity: 6, name: 'Lightning Strike' },
      { quantity: 54, name: 'Mountain' },
    ]);
    expect(result.cards.sideboard).toEqual([{ quantity: 14, name: "Witch's Oven" }]);
    expect(result.cards.companion).toEqual([{ quantity: 1, name: 'Lurrus of the Dream-Den' }]);
  });

  it('uses the blank line as sideboard separator when there are no headers', () => {
    const result = parseArenaExport('60 Island\n\n2 Negate');

    expect(result.errors).toEqual([]);
    expect(result.counts).toEqual({ mainboard: 60, sideboard: 2, companion: 0 });
  });

  it('reports unreadable lines and database limits', () => {
    const result = parseArenaExport('Deck\n59 Island\nLightning Strike\n\nSideboard\n16 Negate');

    expect(result.errors).toEqual([
      'Line 3 is not a card: "Lightning Strike".',
      'The mainboard needs at least 60 cards (found 59).',
      'Sideboard and companion cannot exceed 15 cards (found 16).',
    ]);
  });
});
