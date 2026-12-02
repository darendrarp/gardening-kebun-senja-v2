// KEBUN SENJA v2 — the six regulars of the evening market. Each has a story
// that unfolds with friendship, favourite produce, and a daily order the
// player can plan planting around. The hidden critic is separate (market.js).

/** The 6 regular customers: likes, story beats at friendship 0/2/4, portrait colours. */
export const CUSTOMERS = [
  {
    id: 'sari', name: 'Bu Sari', role: 'Warung owner', skin: '#c68642', cloth: '#d81b60', hat: '#8e24aa',
    likes: ['chili', 'tomato', 'sambal', 'sauce'],
    lines: [
      'My warung opens at dusk. Your chilies make my sambal sing!',
      'Word spread — my little warung now needs a second bench.',
      'We did it! Sari\u2019s Warung Senja is famous on this street.',
    ],
  },
  {
    id: 'darto', name: 'Pak Darto', role: 'Retired teacher', skin: '#8d5524', cloth: '#5d4037', hat: '#37474f',
    likes: ['carrot', 'pumpkin', 'soup', 'candy'],
    lines: [
      'My grandchildren visit on Sundays. Carrots keep them smiling.',
      'The little ones planted their first seeds today, thanks to you.',
      'Three generations in one garden now. You started this.',
    ],
  },
  {
    id: 'wulan', name: 'Nenek Wulan', role: 'Herbalist', skin: '#e0ac69', cloth: '#2e7d32', hat: '#6a1b9a',
    likes: ['spinach', 'shallot', 'salad', 'basket'],
    lines: [
      'Fresh greens for my jamu, dear. The old ways still work.',
      'Your spinach cured half the street\u2019s tired bones.',
      'I wrote your garden into my recipe book, in ink.',
    ],
  },
  {
    id: 'bimo', name: 'Mas Bimo', role: 'Young chef', skin: '#f1c27d', cloth: '#fb8c00', hat: '#263238',
    likes: ['eggplant', 'corn', 'grill', 'sambal'],
    lines: [
      'Saving for a food truck. Your eggplants are my secret menu.',
      'The truck has a name now: DAPUR SENJA. First stop, your gate.',
      'We won best street food! Your name is painted on the truck.',
    ],
  },
  {
    id: 'ratna', name: 'Mbak Ratna', role: 'Florist', skin: '#ffdbac', cloth: '#ec407a', hat: '#fdd835',
    likes: ['sunflower', 'bouquet', 'senjabouquet', 'strawberry'],
    lines: [
      'Sunflowers at dusk — my brides ask for nothing else.',
      'A wedding order for fifty bouquets. Fifty! From your beds.',
      'My shop window says: flowers grown at Kebun Senja.',
    ],
  },
  {
    id: 'laras', name: 'Chef Laras', role: 'Restaurant chef', skin: '#c68642', cloth: '#eceff1', hat: '#b71c1c',
    likes: ['melon', 'grape', 'juice', 'jam_grape'],
    lines: [
      'I plate only what I can trace to a garden. Yours, I trust.',
      'The tasting menu now opens with your melon course.',
      'Critics ask where it grows. I just smile and say: Senja.',
    ],
  },
];

const BY_ID = new Map(CUSTOMERS.map((c) => [c.id, c]));
const CRAFT_IDS = ['sambal', 'sauce', 'soup', 'candy', 'salad', 'basket', 'grill', 'bouquet', 'senjabouquet', 'juice', 'jam_grape', 'jam_berry'];

/** Look up a regular by id; null when unknown. */
export function customerById(id) {
  return BY_ID.get(id) ?? null;
}

/** The story line at the current friendship (0..5 hearts). */
export function storyLine(customer, friendship) {
  if (friendship >= 4) return customer.lines[2];
  if (friendship >= 2) return customer.lines[1];
  return customer.lines[0];
}

/**
 * Today's order from one regular: usually a favourite, sometimes a seasonal
 * crop, crafts once friendship grows. Deterministic via the engine stream.
 */
export function requestFor(customer, friendship, seasonCrops, rng) {
  const pool = [...customer.likes];
  if (friendship >= 2) pool.push(...customer.likes);
  for (const id of seasonCrops) if (rng() < 0.3) pool.push(id);
  const id = pool[Math.floor(rng() * pool.length)] ?? 'tomato';
  return { kind: CRAFT_IDS.includes(id) ? 'craft' : 'crop', id, qty: 1 + Math.floor(rng() * 2) };
}
