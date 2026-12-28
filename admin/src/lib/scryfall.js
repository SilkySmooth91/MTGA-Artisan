const COLLECTION_URL = 'https://api.scryfall.com/cards/collection';
const BATCH_SIZE = 75;
// Scryfall allows 2 requests per second on this endpoint.
const BATCH_DELAY_MS = 500;

export const COLOR_ORDER = ['W', 'U', 'B', 'R', 'G'];

// Scryfall only matches the front face of "A // B" names and has no Arena "A-" rebalanced prefix.
export function scryfallName(name) {
  return name.replace(/^A-/, '').split(/\s*\/{2,3}\s*/)[0];
}

/**
 * Colors of the non-land cards among `names`, as printed on their front face.
 * `notFound` lists the names Scryfall does not know. Throws on network or API errors.
 */
export async function detectColors(names, { signal, fetchImpl = fetch } = {}) {
  const originals = new Map(names.map((name) => [scryfallName(name), name]));
  const queries = [...originals.keys()];
  const colors = new Set();
  const notFound = [];

  for (let start = 0; start < queries.length; start += BATCH_SIZE) {
    if (start > 0) await new Promise((resolve) => setTimeout(resolve, BATCH_DELAY_MS));

    const response = await fetchImpl(COLLECTION_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ identifiers: queries.slice(start, start + BATCH_SIZE).map((name) => ({ name })) }),
      signal,
    });
    if (!response.ok) throw new Error(`Scryfall error ${response.status}`);
    const body = await response.json();

    for (const card of body.data ?? []) {
      const frontType = String(card.type_line ?? card.card_faces?.[0]?.type_line ?? '').split('//')[0];
      if (frontType.includes('Land')) continue;
      for (const color of card.colors ?? card.card_faces?.[0]?.colors ?? []) colors.add(color);
    }
    for (const missing of body.not_found ?? []) notFound.push(originals.get(missing.name) ?? missing.name);
  }

  return { colors: COLOR_ORDER.filter((color) => colors.has(color)), notFound };
}
