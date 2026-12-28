const COLLECTION_URL = "https://api.scryfall.com/cards/collection";
const NAMED_URL = "https://api.scryfall.com/cards/named";
const BATCH_SIZE = 75;
// Scryfall allows 2 requests per second on the collection endpoint.
const BATCH_DELAY_MS = 500;
const REQUEST_TIMEOUT_MS = 8000;
// Scryfall rejects API requests without Accept and User-Agent.
const REQUEST_HEADERS = {
  Accept: "application/json",
  "Content-Type": "application/json",
  "User-Agent": "MTGAArtisan/1.0 (https://www.mtgaartisan.com)",
};

// "4 Lightning Strike (DMU) 137"
const PRINTED_LINE = /^\d+x?\s+(.+?)\s+\(([A-Za-z0-9]{2,6})\)\s+(\S+)$/;
// Arena set codes that differ from Scryfall's.
const SET_ALIASES = { dar: "dom" };

const TYPE_GROUPS = [
  ["Creature", "Creatures"],
  ["Land", "Lands"],
  ["Planeswalker", "Planeswalkers"],
  ["Instant", "Instants"],
  ["Sorcery", "Sorceries"],
  ["Artifact", "Artifacts"],
  ["Enchantment", "Enchantments"],
  ["Battle", "Battles"],
];
const GROUP_ORDER = [
  "Creatures",
  "Planeswalkers",
  "Instants",
  "Sorceries",
  "Artifacts",
  "Enchantments",
  "Battles",
  "Lands",
  "Other",
];
const CURVE_MAX = 7;

// Scryfall only matches the front face of "A // B" names and has no Arena "A-" rebalanced prefix.
function scryfallName(name) {
  return String(name)
    .replace(/^A-/, "")
    .split(/\s*\/{2,3}\s*/)[0];
}

function nameKey(name) {
  return scryfallName(name).toLowerCase();
}

function parsePrintings(arenaExport) {
  const printings = new Map();

  for (const line of String(arenaExport ?? "").split(/\r?\n/)) {
    const match = PRINTED_LINE.exec(line.trim());
    if (!match) continue;

    const [, name, set, number] = match;
    const code = set.toLowerCase();
    if (!printings.has(name.toLowerCase())) {
      printings.set(name.toLowerCase(), {
        set: SET_ALIASES[code] ?? code,
        collector_number: number,
      });
    }
  }

  return printings;
}

function matchesName(card, name) {
  const wanted = nameKey(name);
  return [card, ...(card.card_faces ?? [])].some((face) =>
    [face.name, face.printed_name, face.flavor_name].some(
      (candidate) => candidate && nameKey(candidate) === wanted,
    ),
  );
}

function waitForRateLimit() {
  return new Promise((resolve) => setTimeout(resolve, BATCH_DELAY_MS));
}

async function requestCollection(identifiers, fetchImpl) {
  const cards = [];

  for (let start = 0; start < identifiers.length; start += BATCH_SIZE) {
    if (start > 0) await waitForRateLimit();

    const response = await fetchImpl(COLLECTION_URL, {
      method: "POST",
      headers: REQUEST_HEADERS,
      body: JSON.stringify({
        identifiers: identifiers.slice(start, start + BATCH_SIZE),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Scryfall error ${response.status}`);

    const body = await response.json();
    cards.push(...(body.data ?? []));
  }

  return cards;
}

/** Looks up each name, preferring the printing written in the Arena export. */
async function findCards(names, printings, fetchImpl) {
  const found = new Map();
  const exact = names.filter((name) => printings.has(name.toLowerCase()));
  const identifiers = names.map(
    (name) =>
      printings.get(name.toLowerCase()) ?? { name: scryfallName(name) },
  );

  for (const card of await requestCollection(identifiers, fetchImpl)) {
    for (const name of names) {
      const printing = printings.get(name.toLowerCase());
      const samePrinting =
        !printing ||
        (card.set === printing.set &&
          card.collector_number === printing.collector_number);
      if (samePrinting && matchesName(card, name)) found.set(name, card);
    }
  }

  // Arena set codes or numbers Scryfall does not know: retry by name.
  const retry = exact.filter((name) => !found.has(name));
  if (retry.length) {
    await waitForRateLimit();
    const fallback = await requestCollection(
      retry.map((name) => ({ name: scryfallName(name) })),
      fetchImpl,
    );
    for (const name of retry) {
      const card = fallback.find((candidate) => matchesName(candidate, name));
      if (card) found.set(name, card);
    }
  }

  return found;
}

function typeGroup(card) {
  const typeLine = card.type_line ?? card.card_faces?.[0]?.type_line ?? "";
  const frontType = typeLine.split("//")[0];
  return (
    TYPE_GROUPS.find(([type]) => frontType.includes(type))?.[1] ?? "Other"
  );
}

function describeCard({ name, quantity }, card) {
  const faceImages = card?.image_uris
    ? [card.image_uris.normal]
    : (card?.card_faces ?? [])
        .map((face) => face.image_uris?.normal)
        .filter(Boolean);
  const manaCost = card?.mana_cost ?? card?.card_faces?.[0]?.mana_cost ?? "";

  return {
    name,
    quantity,
    images: faceImages.length
      ? faceImages
      : [
          `${NAMED_URL}?exact=${encodeURIComponent(scryfallName(name))}&format=image&version=normal`,
        ],
    manaCost: manaCost.match(/\{[^}]+\}|\/\//g) ?? [],
    manaValue: card?.cmc ?? 0,
    group: card ? typeGroup(card) : "Other",
  };
}

function byManaValue(a, b) {
  return a.manaValue - b.manaValue || a.name.localeCompare(b.name);
}

function countCards(cards) {
  return cards.reduce((total, card) => total + card.quantity, 0);
}

function createSection(title, cards) {
  return { title, count: countCards(cards), cards };
}

function buildCurve(cards) {
  const curve = Array.from({ length: CURVE_MAX + 1 }, (_, value) => ({
    label: value === CURVE_MAX ? `${CURVE_MAX}+` : String(value),
    count: 0,
  }));

  for (const card of cards) {
    if (card.group === "Lands") continue;
    curve[Math.min(Math.floor(card.manaValue), CURVE_MAX)].count +=
      card.quantity;
  }

  return curve;
}

/**
 * Turns a stored deck into the sections shown on its page. If Scryfall is
 * unreachable the lists stay in export order and `complete` is false.
 */
export async function buildDeckView(deck, { fetchImpl = fetch } = {}) {
  const lists = {
    mainboard: deck.cards?.mainboard ?? [],
    sideboard: deck.cards?.sideboard ?? [],
    companion: deck.cards?.companion ?? [],
  };
  const names = [
    ...new Set(Object.values(lists).flatMap((list) => list.map((c) => c.name))),
  ];

  let found = new Map();
  let complete = true;
  try {
    found = await findCards(
      names,
      parsePrintings(deck.arena_export),
      fetchImpl,
    );
  } catch (error) {
    console.error("Error fetching card details:", error?.message ?? error);
    complete = false;
  }

  const describe = (list) =>
    list.map((entry) => describeCard(entry, found.get(entry.name)));
  const mainboard = describe(lists.mainboard);
  const sideboard = describe(lists.sideboard);

  if (complete) {
    mainboard.sort(byManaValue);
    sideboard.sort(byManaValue);
  }

  return {
    complete,
    mainboardCount: countCards(mainboard),
    mainboard: complete
      ? GROUP_ORDER.map((title) =>
          createSection(
            title,
            mainboard.filter((card) => card.group === title),
          ),
        ).filter((section) => section.count > 0)
      : [createSection("Cards", mainboard)],
    sideboard: createSection("Sideboard", sideboard),
    companion: createSection("Companion", describe(lists.companion)),
    curve: complete ? buildCurve(mainboard) : [],
  };
}
