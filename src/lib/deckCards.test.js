import assert from "node:assert/strict";
import { test } from "node:test";
import { buildDeckView } from "./deckCards.js";

function scryfallCard(name, set, number, extra = {}) {
  return {
    name,
    set,
    collector_number: number,
    type_line: "Instant",
    cmc: 1,
    mana_cost: "{R}",
    image_uris: { normal: `https://img.test/${set}/${number}.jpg` },
    ...extra,
  };
}

test("uses the exported printing, falls back by name and groups by type", async () => {
  const requests = [];
  const responses = [
    [
      scryfallCard("Lightning Strike", "dmu", "137", { cmc: 2 }),
      scryfallCard("Mountain", "neo", "290", {
        type_line: "Basic Land — Mountain",
        cmc: 0,
        mana_cost: "",
      }),
    ],
    [scryfallCard("Shock", "m21", "159")],
  ];
  const fetchImpl = async (url, options) => {
    requests.push(JSON.parse(options.body).identifiers);
    const data = responses.shift();
    return { ok: true, json: async () => ({ data }) };
  };

  const view = await buildDeckView(
    {
      cards: {
        mainboard: [
          { quantity: 20, name: "Mountain" },
          { quantity: 4, name: "Lightning Strike" },
          { quantity: 4, name: "Shock" },
        ],
        sideboard: [],
        companion: [],
      },
      arena_export:
        "Deck\r\n20 Mountain\r\n4 Lightning Strike (DMU) 137\r\n4 Shock (XYZ) 9",
    },
    { fetchImpl },
  );

  assert.deepEqual(requests, [
    [
      { name: "Mountain" },
      { set: "dmu", collector_number: "137" },
      { set: "xyz", collector_number: "9" },
    ],
    [{ name: "Shock" }],
  ]);
  assert.deepEqual(
    view.mainboard.map((section) => [
      section.title,
      section.count,
      section.cards.map((card) => card.name),
    ]),
    [
      ["Instants", 8, ["Shock", "Lightning Strike"]],
      ["Lands", 20, ["Mountain"]],
    ],
  );
  assert.deepEqual(view.mainboard[0].cards[0].images, [
    "https://img.test/m21/159.jpg",
  ]);
  assert.equal(view.curve[1].count, 4);
  assert.equal(view.curve[2].count, 4);
  assert.equal(view.curve[0].count, 0);
});

test("handles double-faced cards with Arena names", async () => {
  const fetchImpl = async () => ({
    ok: true,
    json: async () => ({
      data: [
        {
          name: "Fable of the Mirror-Breaker // Reflection of Kiki-Jiki",
          cmc: 3,
          card_faces: [
            {
              name: "Fable of the Mirror-Breaker",
              type_line: "Enchantment — Saga",
              mana_cost: "{2}{R}",
              image_uris: { normal: "front.jpg" },
            },
            {
              name: "Reflection of Kiki-Jiki",
              type_line: "Enchantment Creature",
              image_uris: { normal: "back.jpg" },
            },
          ],
        },
      ],
    }),
  });

  const view = await buildDeckView(
    {
      cards: {
        mainboard: [
          {
            quantity: 4,
            name: "Fable of the Mirror-Breaker /// Reflection of Kiki-Jiki",
          },
        ],
      },
    },
    { fetchImpl },
  );

  const [section] = view.mainboard;
  assert.equal(section.title, "Enchantments");
  assert.deepEqual(section.cards[0].images, ["front.jpg", "back.jpg"]);
  assert.deepEqual(section.cards[0].manaCost, ["{2}", "{R}"]);
});

test("keeps the list and image links when Scryfall fails", async (t) => {
  t.mock.method(console, "error", () => {});

  const view = await buildDeckView(
    {
      cards: {
        mainboard: [
          { quantity: 4, name: "Shock" },
          { quantity: 4, name: "Opt" },
        ],
      },
    },
    { fetchImpl: async () => ({ ok: false, status: 503 }) },
  );

  assert.equal(view.complete, false);
  assert.deepEqual(
    view.mainboard[0].cards.map((card) => card.name),
    ["Shock", "Opt"],
  );
  assert.match(view.mainboard[0].cards[0].images[0], /exact=Shock&format=image/);
  assert.deepEqual(view.curve, []);
});
