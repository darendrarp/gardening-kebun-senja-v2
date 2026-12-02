// KEBUN SENJA v2 — the evening market: 12 crafts, seasonal prices (in-season
// produce pays x1.5), today's orders from the regulars, SELL ALL for the
// basket, and the hidden critic who grades the stall in secret.
import { cropById } from './crops.js';
import { customerById, storyLine } from './customers.js';
import { hashOf } from './seasons.js';

/** Seasonal bonus: produce the season rewards sells for 1.5x. */
export const SEASONAL_BONUS = 1.5;

/** The 12 crafts: jams, sambals, bouquets and juices from raw harvest. */
export const CRAFTS = [
  { id: 'jam_berry', name: 'Strawberry Jam', short: 'JAM', needs: { strawberry: 2 }, sell: 68, blurb: 'Two berries, one glowing jar.' },
  { id: 'jam_grape', name: 'Grape Jam', short: 'GJAM', needs: { grape: 2 }, sell: 92, blurb: 'Senja grapes, slow-cooked.' },
  { id: 'sauce', name: 'Chili Sauce', short: 'SAUCE', needs: { chili: 2, tomato: 1 }, sell: 64, blurb: 'Bu Sari\u2019s signature heat.' },
  { id: 'soup', name: 'Pumpkin Soup', short: 'SOUP', needs: { pumpkin: 1, carrot: 1 }, sell: 74, blurb: 'Autumn in a bowl.' },
  { id: 'salad', name: 'Garden Salad', short: 'SALAD', needs: { spinach: 2, tomato: 1 }, sell: 44, blurb: 'Picked at dusk, eaten by dark.' },
  { id: 'bouquet', name: 'Sunflower Bouquet', short: 'BOUQUET', needs: { sunflower: 2 }, sell: 56, blurb: 'Ratna\u2019s wedding bestseller.' },
  { id: 'senjabouquet', name: 'Senja Bouquet', short: 'SENJA BQ', needs: { sunflower: 1, strawberry: 1 }, sell: 78, blurb: 'Sunset colours, tied with twine.' },
  { id: 'juice', name: 'Melon Juice', short: 'JUICE', needs: { melon: 1 }, sell: 66, blurb: 'Honey melon, pressed fresh.' },
  { id: 'grill', name: 'Grilled Corn', short: 'GRILL', needs: { corn: 2 }, sell: 58, blurb: 'Charred, buttered, gone in minutes.' },
  { id: 'sambal', name: 'Sambal Terong', short: 'SAMBAL', needs: { eggplant: 1, chili: 1 }, sell: 72, blurb: 'Bimo\u2019s secret menu item.' },
  { id: 'candy', name: 'Carrot Candy', short: 'CANDY', needs: { carrot: 3 }, sell: 48, blurb: 'Darto\u2019s grandchildren approve.' },
  { id: 'basket', name: 'Harvest Basket', short: 'BASKET', needs: { carrot: 1, spinach: 1, shallot: 1 }, sell: 62, blurb: 'A little of everything, woven.' },
];

const CRAFT_BY_ID = new Map(CRAFTS.map((c) => [c.id, c]));

/** Look up a craft recipe by id; null when unknown. */
export function craftById(id) {
  return CRAFT_BY_ID.get(id) ?? null;
}

/** True when a crop (or a craft's main ingredient) is rewarded this season. */
export function isInSeason(state, kind, id) {
  if (kind === 'crop') return cropById(id)?.seasons.includes(state.season) ?? false;
  const craft = craftById(id);
  if (!craft) return false;
  return Object.keys(craft.needs).some((cropId) => cropById(cropId)?.seasons.includes(state.season));
}

/**
 * The seasonal price of a crop or craft today: base price, a seeded daily
 * swing, and the x1.5 IN SEASON bonus. Planting with the season pays visibly
 * more — the seed pouch and bed labels print this number.
 */
export function seasonalPrice(state, kind, id) {
  const base = kind === 'craft' ? craftById(id)?.sell : cropById(id)?.sell;
  if (!base) return 0;
  const swing = 0.85 + hashOf(state.seed, state.dayCount, id.length * 13 + id.charCodeAt(0)) * 0.4;
  const bonus = isInSeason(state, kind, id) ? SEASONAL_BONUS : 1;
  return Math.max(1, Math.round(base * swing * bonus));
}

/** Today's price (the seasonal price; one name for older callers). */
export function priceOf(state, kind, id) {
  return seasonalPrice(state, kind, id);
}

/** How many of a craft the harvest can make right now. */
export function craftableCount(state, craft) {
  let n = Infinity;
  for (const [cropId, qty] of Object.entries(craft.needs)) {
    n = Math.min(n, Math.floor((state.harvest[cropId] ?? 0) / qty));
  }
  return Number.isFinite(n) ? n : 0;
}

/** Make one craft: consume ingredients, add the good. Null when short. */
export function craftItem(state, craftId) {
  const craft = craftById(craftId);
  if (!craft || craftableCount(state, craft) < 1) return null;
  for (const [cropId, qty] of Object.entries(craft.needs)) state.harvest[cropId] -= qty;
  state.goods[craftId] = (state.goods[craftId] ?? 0) + 1;
  state.stats.crafted += 1;
  return craft;
}

/** Stock on hand for a want ({kind, id}). */
export function stockOf(state, want) {
  return want.kind === 'craft' ? (state.goods[want.id] ?? 0) : (state.harvest[want.id] ?? 0);
}

/** Display name for a want. */
export function wantName(want) {
  return want.kind === 'craft' ? (craftById(want.id)?.name ?? want.id) : (cropById(want.id)?.name ?? want.id);
}

/**
 * Today's market orders, ready to print: who wants what, how many, what it
 * pays (seasonal price + friendship tip), and how much you already have.
 * The orders strip and market panel both render from this one list.
 */
export function marketOrders(state) {
  return state.customersToday.map((slot, slotIndex) => {
    const customer = customerById(slot.custId);
    const unit = seasonalPrice(state, slot.want.kind, slot.want.id);
    const friendship = state.friendship[slot.custId] ?? 0;
    const pays = unit * slot.want.qty + Math.round(unit * slot.want.qty * (0.1 + friendship * 0.06));
    return {
      slotIndex,
      custId: slot.custId,
      custName: customer?.name ?? slot.custId,
      role: customer?.role ?? '',
      want: slot.want,
      wantLabel: `${slot.want.qty}x ${wantName(slot.want)}`,
      pays,
      have: stockOf(state, slot.want),
      served: slot.served,
      inSeason: isInSeason(state, slot.want.kind, slot.want.id),
      due: 'today',
    };
  });
}

/** Serve one customer: stock check, payment + tip, friendship, critic hook. */
export function serveCustomer(state, slotIndex) {
  const slot = state.customersToday[slotIndex];
  if (!slot || slot.served) return { ok: false, reason: 'gone' };
  if (stockOf(state, slot.want) < slot.want.qty) return { ok: false, reason: 'stock', need: slot.want };
  if (slot.want.kind === 'craft') state.goods[slot.want.id] -= slot.want.qty;
  else state.harvest[slot.want.id] -= slot.want.qty;
  slot.served = true;
  const unit = seasonalPrice(state, slot.want.kind, slot.want.id);
  const friendship = state.friendship[slot.custId] ?? 0;
  const tip = Math.round(unit * slot.want.qty * (0.1 + friendship * 0.06));
  const paid = unit * slot.want.qty + tip;
  state.coins += paid;
  state.stats.earned += paid;
  state.stats.served += 1;
  state.seasonEarned[state.season] += paid;
  state.friendship[slot.custId] = Math.min(5, friendship + 1);
  const customer = customerById(slot.custId);
  const result = {
    ok: true, paid, tip, slotIndex,
    line: customer ? storyLine(customer, state.friendship[slot.custId]) : 'Thank you!',
    critic: null,
  };
  if (slot.isCritic) result.critic = criticVisit(state, slot);
  return result;
}

/**
 * The hidden critic grades the stall: variety, crafts over raw produce,
 * hybrids on show, regulars served. Stars pay a bonus and lift reputation.
 */
export function criticVisit(state, slot) {
  const distinctHarvest = Object.values(state.harvest).filter((n) => n > 0).length;
  const distinctGoods = Object.values(state.goods).filter((n) => n > 0).length;
  const servedToday = state.customersToday.filter((c) => c.served).length;
  let stars = 1;
  if (distinctHarvest + distinctGoods >= 3) stars += 1;
  if (distinctGoods >= 2 || slot.want.kind === 'craft') stars += 1;
  if (state.hybridsFound.length >= 1) stars += 1;
  if (servedToday >= 2) stars += 1;
  stars = Math.min(5, stars);
  const bonus = stars * 25;
  state.coins += bonus;
  state.stats.earned += bonus;
  state.seasonEarned[state.season] += bonus;
  state.stats.criticVisits += 1;
  state.stats.criticStars += stars;
  state.reputation = Math.min(5, state.reputation + (stars >= 4 ? 1 : 0));
  const verdicts = [
    'A quiet stall. The critic shrugs and moves on.',
    'Honest produce. The critic nods, once.',
    'A stall with promise. Three stars in the evening paper.',
    'Fresh, varied, generous — the critic writes warmly.',
    'The best stall at dusk! Five stars, front page.',
  ];
  return { stars, bonus, verdict: verdicts[stars - 1] };
}

/** Quick-sell one raw harvest item at today's seasonal price. */
export function quickSell(state, cropId) {
  if ((state.harvest[cropId] ?? 0) < 1) return 0;
  state.harvest[cropId] -= 1;
  const paid = seasonalPrice(state, 'crop', cropId);
  state.coins += paid;
  state.stats.earned += paid;
  state.seasonEarned[state.season] += paid;
  return paid;
}

/** What SELL ALL would pay for the whole basket (harvest + goods). */
export function basketValue(state) {
  let total = 0;
  for (const [id, n] of Object.entries(state.harvest)) if (n > 0) total += seasonalPrice(state, 'crop', id) * n;
  for (const [id, n] of Object.entries(state.goods)) if (n > 0) total += seasonalPrice(state, 'craft', id) * n;
  return total;
}

/** SELL ALL: empty the basket at seasonal prices. Returns coins paid. */
export function sellAllHarvest(state) {
  const paid = basketValue(state);
  if (paid <= 0) return 0;
  state.harvest = {};
  state.goods = {};
  state.coins += paid;
  state.stats.earned += paid;
  state.seasonEarned[state.season] += paid;
  return paid;
}
