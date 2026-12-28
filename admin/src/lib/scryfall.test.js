import { describe, expect, it, vi } from 'vitest';
import { detectColors } from './scryfall.js';

describe('detectColors', () => {
  it('ignores lands, uses the front face and reports unknown names as written', async () => {
    const fetchImpl = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        data: [
          { type_line: 'Basic Land — Forest', colors: ['G'] },
          { type_line: 'Sorcery // Land', card_faces: [{ colors: ['R'] }, { colors: [] }] },
          { type_line: 'Instant', colors: ['W'] },
        ],
        not_found: [{ name: 'Typo' }],
      }),
    }));

    const result = await detectColors(['Forest', 'Front // Back', 'A-Typo'], { fetchImpl });

    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).identifiers).toEqual([
      { name: 'Forest' },
      { name: 'Front' },
      { name: 'Typo' },
    ]);
    expect(result).toEqual({ colors: ['W', 'R'], notFound: ['A-Typo'] });
  });

  it('throws when Scryfall fails, so no colors are assumed', async () => {
    const fetchImpl = async () => ({ ok: false, status: 429 });

    await expect(detectColors(['Opt'], { fetchImpl })).rejects.toThrow('429');
  });
});
