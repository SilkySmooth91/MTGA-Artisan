// Limits mirror supabase/create-decks-table.sql.
export const MAINBOARD_MIN = 60;
export const SIDEBOARD_MAX = 15;
export const CARD_QUANTITY_MAX = 250;
export const CARD_NAME_MAX_LENGTH = 200;
export const EXPORT_MAX_LENGTH = 100000;

const HEADERS = { deck: 'mainboard', sideboard: 'sideboard', companion: 'companion', commander: 'commander', about: 'about' };

// "4 Lightning Strike" or "4 Lightning Strike (DMU) 137"
const CARD_LINE = /^(\d+)x?\s+(.+?)(?:\s+\([A-Za-z0-9]{2,6}\)(?:\s+\S+)?)?$/;

export function normalizeExport(text) {
  return String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .trim();
}

/**
 * Parses an MTG Arena deck export into the `cards` JSON stored in the database.
 * Returns the deck name (if the export has an "About" block), the cards and the blocking errors.
 */
export function parseArenaExport(text) {
  const source = normalizeExport(text);
  const sections = { mainboard: new Map(), sideboard: new Map(), companion: new Map() };
  const errors = [];
  let deckName = '';

  const lines = source ? source.split('\n').map((line) => line.trim()) : [];
  // Exports without headers separate the sideboard with a blank line.
  const hasHeaders = lines.some((line) => /^(deck|sideboard|companion)$/i.test(line));
  let section = 'mainboard';

  lines.forEach((line, index) => {
    if (!line) {
      if (!hasHeaders && section === 'mainboard' && sections.mainboard.size > 0) section = 'sideboard';
      return;
    }

    const header = HEADERS[line.toLowerCase()];
    if (header) {
      section = header;
      return;
    }

    if (section === 'about' && /^name\s/i.test(line)) {
      deckName = line.slice(5).trim();
      return;
    }

    const match = CARD_LINE.exec(line);
    if (!match) {
      errors.push(`Line ${index + 1} is not a card: "${line.slice(0, 80)}".`);
      return;
    }
    if (section === 'commander') {
      errors.push('Commander decks are not supported.');
      return;
    }
    if (section === 'about') section = 'mainboard';

    const quantity = Number(match[1]);
    const name = match[2].trim();
    if (quantity < 1 || quantity > CARD_QUANTITY_MAX) {
      errors.push(`Line ${index + 1}: quantity must be between 1 and ${CARD_QUANTITY_MAX}.`);
      return;
    }
    if (name.length > CARD_NAME_MAX_LENGTH) {
      errors.push(`Line ${index + 1}: card name is too long.`);
      return;
    }

    const key = name.toLowerCase();
    const card = sections[section].get(key);
    if (card) card.quantity += quantity;
    else sections[section].set(key, { quantity, name });
  });

  // Arena lists the companion both under "Companion" and inside the sideboard: count it once.
  for (const key of sections.companion.keys()) {
    const copy = sections.sideboard.get(key);
    if (!copy) continue;
    copy.quantity -= 1;
    if (copy.quantity === 0) sections.sideboard.delete(key);
  }

  const cards = {
    mainboard: [...sections.mainboard.values()],
    sideboard: [...sections.sideboard.values()],
    companion: [...sections.companion.values()],
  };
  const counts = {
    mainboard: countCards(cards.mainboard),
    sideboard: countCards(cards.sideboard),
    companion: countCards(cards.companion),
  };

  if (!source) {
    errors.push('Paste the Arena export.');
  } else {
    if (source.length > EXPORT_MAX_LENGTH) errors.push('The export is too long.');
    if (Object.values(cards).some((list) => list.some((card) => card.quantity > CARD_QUANTITY_MAX))) {
      errors.push(`A card cannot exceed ${CARD_QUANTITY_MAX} copies.`);
    }
    if (counts.mainboard < MAINBOARD_MIN) {
      errors.push(`The mainboard needs at least ${MAINBOARD_MIN} cards (found ${counts.mainboard}).`);
    }
    if (counts.companion > 1) errors.push('Only one companion is allowed.');
    if (counts.sideboard + counts.companion > SIDEBOARD_MAX) {
      errors.push(
        `Sideboard and companion cannot exceed ${SIDEBOARD_MAX} cards (found ${counts.sideboard + counts.companion}).`,
      );
    }
  }

  return { deckName, cards, counts, errors, text: source };
}

function countCards(list) {
  return list.reduce((total, card) => total + card.quantity, 0);
}
