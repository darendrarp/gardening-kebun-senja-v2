// KEBUN SENJA v2 — the pure game engine: 24 hero beds, numeric soil, energy,
// days and the graded year. No DOM: the same engine runs the browser game,
// the screenshot scenes and the headless simtest, deterministically by seed.
// v2 adds ripe-in-days bed reports, overnight grew/ripened counts, seasonal
// prices in every payout, and SELL ALL — the sim depth v1 had, made visible.
import { CROPS, cropById, growCrop, hybridRecipe, ripeInDaysFor, stageName, stageOf } from './crops.js';
import { DAYS_PER_YEAR, SEASONS, daysLeftInSeason, growthRate, isThirsty, seasonOfDay, soilOvernight, weatherForDay } from './seasons.js';
import { CUSTOMERS, requestFor } from './customers.js';
import { CRAFTS, craftItem, craftableCount, isInSeason, quickSell, sellAllHarvest, serveCustomer, stockOf } from './market.js';

/** The garden grid: 6 columns x 4 rows of hero beds. */
export const BED_COLS = 6;
export const BED_ROWS = 4;
export const BED_COUNT = BED_COLS * BED_ROWS;

/** Actions per day, and the coin goal that grades each season. */
export const ENERGY_PER_DAY = 26;
export const SEASON_GOAL = 400;

/** Tool upgrades: bigger can, deeper basket, kinder hoe. */
export const UPGRADES = [
  { id: 'can2', name: 'Big Watering Can', cost: 150, blurb: 'Holds 20 waterings.' },
  { id: 'can3', name: 'Senja Tank Can', cost: 320, blurb: 'Holds 40 waterings.' },
  { id: 'basket', name: 'Deep Basket', cost: 140, blurb: '+1 yield on every harvest.' },
  { id: 'hoe', name: 'Golden Hoe', cost: 120, blurb: 'Curing pests also feeds the soil.' },
];

/** Advance the mulberry32 stream; returns 0..1. */
export function nextRandom(state) {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let t = state.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function emptyBed() {
  return { crop: null, growth: 0, moisture: 55, fertility: 70, fertilized: false, pest: false };
}

function pushLog(state, msg) {
  state.log.push(msg);
  if (state.log.length > 40) state.log.shift();
}

/** Crop ids the season rewards, for orders and planting hints. */
export function seasonCropIds(season) {
  return CROPS.filter((c) => c.seasons.includes(season)).map((c) => c.id);
}

/** Deal today's three market customers; every fourth day one hides the critic. */
function dealCustomers(state) {
  const seasonCrops = seasonCropIds(state.season);
  const order = [...CUSTOMERS];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(nextRandom(state) * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const criticDay = state.dayCount % 4 === 2;
  state.customersToday = order.slice(0, 3).map((customer, i) => {
    const want = requestFor(customer, state.friendship[customer.id] ?? 0, seasonCrops, () => nextRandom(state));
    const isCritic = criticDay && i === 1;
    if (isCritic) want.qty = 1;
    return { custId: customer.id, want, served: false, isCritic };
  });
}

/** Anti-softlock: a broke, seedless gardener gets a neighbour's gift packet. */
function neighbourGift(state) {
  const seedTotal = Object.values(state.seeds).reduce((a, b) => a + b, 0);
  const harvestTotal = Object.values(state.harvest).reduce((a, b) => a + b, 0);
  const planted = state.beds.some((b) => b.crop);
  if (seedTotal === 0 && harvestTotal === 0 && !planted && state.coins < 5) {
    state.seeds.tomato = (state.seeds.tomato ?? 0) + 3;
    state.seeds.spinach = (state.seeds.spinach ?? 0) + 3;
    pushLog(state, 'A neighbour left free seeds at your gate.');
  }
}

/** A fresh game from a seed. */
export function createGame(seed) {
  const state = {
    seed: seed >>> 0,
    rng: (seed * 2654435761) >>> 0,
    year: 1,
    day: 1,
    dayCount: 1,
    season: 0,
    weather: weatherForDay(seed, 1, 1),
    coins: 120,
    energy: ENERGY_PER_DAY,
    energyMax: ENERGY_PER_DAY,
    beds: Array.from({ length: BED_COUNT }, emptyBed),
    seeds: { chili: 4, tomato: 4, carrot: 4, spinach: 4, sunflower: 2, shallot: 2 },
    harvest: {},
    goods: {},
    fertilizer: 3,
    can: { level: 1, water: 10, capacity: 10 },
    tools: { hoe: 1, basket: 1 },
    customersToday: [],
    friendship: {},
    hybridsFound: [],
    reputation: 0,
    stats: { planted: 0, watered: 0, harvested: 0, served: 0, crafted: 0, earned: 0, criticVisits: 0, criticStars: 0 },
    seasonEarned: [0, 0, 0, 0],
    log: [],
    yearComplete: false,
    summary: null,
    lastEvents: [],
    lastNight: { ripened: 0, grew: 0 },
  };
  dealCustomers(state);
  pushLog(state, 'Welcome to Kebun Senja. Plant, water, harvest, sell at dusk.');
  return state;
}

/** Days until this bed is ripe at today's rate (0 = ripe now). */
export function ripeInDays(state, index) {
  const bed = state.beds[index];
  if (!bed || !bed.crop) return null;
  const crop = cropById(bed.crop);
  return ripeInDaysFor(bed.growth, crop, growthRate(crop, state.season, state.weather, bed));
}

/**
 * The full numeric report for one bed — everything the hero-bed label and
 * the bed inspector print: crop, stage, ripe-in, soil %, fertility %,
 * thirst, in-season bonus, and whether it finishes before the season ends.
 */
export function bedReport(state, index) {
  const bed = state.beds[index];
  if (!bed) return null;
  const crop = bed.crop ? cropById(bed.crop) : null;
  const ripeIn = ripeInDays(state, index);
  return {
    index,
    crop,
    stage: crop ? stageName(bed.growth) : 'Empty',
    stageIndex: crop ? stageOf(bed.growth) : -1,
    ripeIn,
    soil: Math.round(bed.moisture),
    fertility: Math.round(bed.fertility),
    thirsty: isThirsty(bed),
    pest: bed.pest,
    fertilized: bed.fertilized,
    inSeason: crop ? isInSeason(state, 'crop', crop.id) : false,
    finishesThisSeason: ripeIn === null ? null : ripeIn <= daysLeftInSeason(state.day),
    daysLeft: daysLeftInSeason(state.day),
  };
}

/**
 * Planting hint for a crop right now: will it finish this season, and does
 * the season pay its x1.5 bonus? The seed pouch prints this as a tag.
 */
export function plantingHint(state, cropId) {
  const crop = cropById(cropId);
  if (!crop) return null;
  const left = daysLeftInSeason(state.day);
  const inSeason = crop.seasons.includes(state.season);
  const fits = crop.days <= left;
  return {
    inSeason,
    fits,
    daysLeft: left,
    tag: inSeason ? 'IN SEASON x1.5' : fits ? `${crop.days}d fits` : `needs ${crop.days}d, ${left} left`,
  };
}

/** Season goal progress for the HUD: earned vs goal this season. */
export function seasonGoalProgress(state) {
  const earned = state.seasonEarned[state.season];
  return { earned, goal: SEASON_GOAL, fraction: Math.min(1, earned / SEASON_GOAL), met: earned >= SEASON_GOAL };
}

function spend(state, n) {
  if (state.energy < n) return false;
  state.energy -= n;
  return true;
}

/** Plant a seed in an empty bed. */
export function plantBed(state, index, cropId) {
  const bed = state.beds[index];
  if (!bed || bed.crop || !cropById(cropId)) return { ok: false, msg: 'Bed is busy.' };
  if ((state.seeds[cropId] ?? 0) < 1) return { ok: false, msg: 'No seeds left — buy more (B).' };
  if (!spend(state, 1)) return { ok: false, msg: 'Out of energy — end the day.' };
  state.seeds[cropId] -= 1;
  bed.crop = cropId;
  bed.growth = 0.01;
  bed.pest = false;
  state.stats.planted += 1;
  const hint = plantingHint(state, cropId);
  return { ok: true, msg: `Planted ${cropById(cropId).name} (${hint.tag}).` };
}

/** Water a bed: +55 soil moisture, carried into tomorrow's growth. */
export function waterBed(state, index) {
  const bed = state.beds[index];
  if (!bed) return { ok: false, msg: 'No bed there.' };
  if (state.can.water < 1) return { ok: false, msg: 'Can is empty — refill at the well (R).' };
  if (!spend(state, 1)) return { ok: false, msg: 'Out of energy — end the day.' };
  state.can.water -= 1;
  bed.moisture = Math.min(100, bed.moisture + 55);
  state.stats.watered += 1;
  return { ok: true, msg: `Watered. Soil now ${Math.round(bed.moisture)}%.`, soil: Math.round(bed.moisture) };
}

/** Refill the watering can at the well. */
export function refillCan(state) {
  if (state.can.water >= state.can.capacity) return { ok: false, msg: 'Can is already full.' };
  if (!spend(state, 1)) return { ok: false, msg: 'Out of energy — end the day.' };
  state.can.water = state.can.capacity;
  return { ok: true, msg: 'Can refilled at the well.' };
}

/** Feed a bed: faster growth, +25 fertility, hybrids love it. */
export function fertilizeBed(state, index) {
  const bed = state.beds[index];
  if (!bed) return { ok: false, msg: 'No bed there.' };
  if (state.fertilizer < 1) return { ok: false, msg: 'No fertiliser — buy a bag in the shop.' };
  if (!spend(state, 1)) return { ok: false, msg: 'Out of energy — end the day.' };
  state.fertilizer -= 1;
  bed.fertilized = true;
  bed.fertility = Math.min(100, bed.fertility + 25);
  return { ok: true, msg: `Fed. Fertility ${Math.round(bed.fertility)}%.` };
}

/** Hoe: cure pests, uproot a crop, or till fallow soil richer. */
export function hoeBed(state, index) {
  const bed = state.beds[index];
  if (!bed) return { ok: false, msg: 'No bed there.' };
  if (!spend(state, 1)) return { ok: false, msg: 'Out of energy — end the day.' };
  if (bed.pest) {
    bed.pest = false;
    if (state.tools.hoe >= 2) bed.fertility = Math.min(100, bed.fertility + 15);
    return { ok: true, msg: 'Pests cleared.' };
  }
  if (bed.crop) {
    bed.crop = null;
    bed.growth = 0;
    return { ok: true, msg: 'Uprooted. The bed is free.' };
  }
  bed.fertility = Math.min(100, bed.fertility + 8);
  return { ok: true, msg: `Tilled. Fertility ${Math.round(bed.fertility)}%.` };
}

/** Harvest a ripe crop into the basket; tired soil needs feeding after. */
export function harvestBed(state, index) {
  const bed = state.beds[index];
  if (!bed || !bed.crop) return { ok: false, msg: 'Nothing to harvest.' };
  if (bed.growth < 1) return { ok: false, msg: `Not ripe yet — ripe in ${ripeInDays(state, index)}d.` };
  if (!spend(state, 1)) return { ok: false, msg: 'Out of energy — end the day.' };
  const crop = cropById(bed.crop);
  let qty = crop.yieldMin + Math.floor(nextRandom(state) * (crop.yieldMax - crop.yieldMin + 1));
  if (state.tools.basket >= 2) qty += 1;
  state.harvest[crop.id] = (state.harvest[crop.id] ?? 0) + qty;
  state.stats.harvested += qty;
  bed.crop = null;
  bed.growth = 0;
  bed.pest = false;
  bed.fertility = Math.max(0, bed.fertility - 12);
  return { ok: true, msg: `Harvested ${qty} x ${crop.name}.`, qty, cropId: crop.id };
}

/** Buy seeds. */
export function buySeed(state, cropId, qty = 1) {
  const crop = cropById(cropId);
  if (!crop) return { ok: false, msg: 'Unknown seed.' };
  const cost = crop.seedCost * qty;
  if (state.coins < cost) return { ok: false, msg: 'Not enough coins.' };
  state.coins -= cost;
  state.seeds[cropId] = (state.seeds[cropId] ?? 0) + qty;
  return { ok: true, msg: `Bought ${qty} ${crop.name} seed.` };
}

/** Buy a fertiliser bag (8 coins). */
export function buyFertilizer(state) {
  if (state.coins < 8) return { ok: false, msg: 'Not enough coins.' };
  state.coins -= 8;
  state.fertilizer += 1;
  return { ok: true, msg: 'Fertiliser bag added.' };
}

/** Whether an upgrade can still be bought. */
export function upgradeAvailable(state, id) {
  if (id === 'can2') return state.can.level === 1;
  if (id === 'can3') return state.can.level === 2;
  if (id === 'basket') return state.tools.basket === 1;
  if (id === 'hoe') return state.tools.hoe === 1;
  return false;
}

/** Buy a tool upgrade. */
export function buyUpgrade(state, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up || !upgradeAvailable(state, id)) return { ok: false, msg: 'Already owned.' };
  if (state.coins < up.cost) return { ok: false, msg: 'Not enough coins.' };
  state.coins -= up.cost;
  if (id === 'can2') { state.can.level = 2; state.can.capacity = 20; state.can.water = 20; }
  if (id === 'can3') { state.can.level = 3; state.can.capacity = 40; state.can.water = 40; }
  if (id === 'basket') state.tools.basket = 2;
  if (id === 'hoe') state.tools.hoe = 2;
  return { ok: true, msg: `${up.name} is yours.` };
}

/** Make a craft (1 energy). */
export function makeCraft(state, craftId) {
  const craft = CRAFTS.find((c) => c.id === craftId);
  if (!craft || craftableCount(state, craft) < 1) return { ok: false, msg: 'Missing ingredients.' };
  if (!spend(state, 1)) return { ok: false, msg: 'Out of energy — end the day.' };
  craftItem(state, craftId);
  return { ok: true, msg: `Made ${craft.name}.` };
}

/** Serve a customer slot (free). */
export function serve(state, slotIndex) {
  const result = serveCustomer(state, slotIndex);
  if (result.ok && result.critic) {
    pushLog(state, `The critic was here! ${result.critic.stars} stars, +${result.critic.bonus} coins.`);
  }
  return result;
}

/** Quick-sell one harvested item at the seasonal price. */
export function sellOne(state, cropId) {
  const paid = quickSell(state, cropId);
  return paid > 0 ? { ok: true, msg: `Sold for ${paid} coins.`, paid } : { ok: false, msg: 'Nothing to sell.' };
}

/** SELL ALL: empty the basket at seasonal prices. */
export function sellAll(state) {
  const paid = sellAllHarvest(state);
  return paid > 0 ? { ok: true, msg: `Basket sold for ${paid} coins.`, paid } : { ok: false, msg: 'Basket is empty.' };
}

function neighbourPairs() {
  const pairs = [];
  for (let y = 0; y < BED_ROWS; y += 1) {
    for (let x = 0; x < BED_COLS; x += 1) {
      const i = y * BED_COLS + x;
      if (x + 1 < BED_COLS) pairs.push([i, i + 1]);
      if (y + 1 < BED_ROWS) pairs.push([i, i + BED_COLS]);
    }
  }
  return pairs;
}

/** Discover hybrids from ripe neighbouring parents at day's end. */
function checkHybrids(state, events) {
  for (const [a, b] of neighbourPairs()) {
    const bedA = state.beds[a];
    const bedB = state.beds[b];
    if (!bedA.crop || !bedB.crop || bedA.growth < 1 || bedB.growth < 1) continue;
    if (!bedA.fertilized && !bedB.fertilized) continue;
    const hybrid = hybridRecipe(bedA.crop, bedB.crop);
    if (!hybrid) continue;
    if (!state.hybridsFound.includes(hybrid.id)) {
      state.hybridsFound.push(hybrid.id);
      state.seeds[hybrid.id] = (state.seeds[hybrid.id] ?? 0) + 3;
      events.push(`HYBRID FOUND: ${hybrid.name}! 3 seeds in your pouch.`);
      pushLog(state, `Hybrid discovered: ${hybrid.name}.`);
    } else {
      state.seeds[hybrid.id] = (state.seeds[hybrid.id] ?? 0) + 1;
      events.push(`${hybrid.name} seeded again (+1).`);
    }
  }
}

/** The year-end summary: stars, medals, season grades, score. */
export function yearSummary(state) {
  const s = state.stats;
  const seasonGrades = state.seasonEarned.map((earned) => earned >= SEASON_GOAL);
  let stars = 1;
  if (s.earned >= 1200) stars += 1;
  if (s.served >= 25) stars += 1;
  if (state.hybridsFound.length >= 2) stars += 1;
  if (s.criticStars >= 8) stars += 1;
  const medals = [];
  if (s.harvested >= 60) medals.push('Harvest Hand');
  if (s.served >= 25) medals.push('Sahabat Pasar');
  if (state.hybridsFound.length >= 3) medals.push('Hybrid Hunter');
  if (s.criticStars >= 12) medals.push('Critic\u2019s Darling');
  if (s.crafted >= 12) medals.push('Dusk Artisan');
  if (seasonGrades.every(Boolean)) medals.push('Four-Season Farmer');
  const score = state.coins + s.served * 10 + state.hybridsFound.length * 60 + s.criticStars * 15 + s.harvested * 2 + s.crafted * 8;
  return { stars, medals, score, seasonGrades, earned: s.earned, served: s.served, harvested: s.harvested, crafted: s.crafted, hybrids: state.hybridsFound.length, criticStars: s.criticStars };
}

/**
 * End the day: crops grow on today's soil (counting how many grew a stage
 * and how many ripened, for the overnight toast), hybrids are discovered,
 * pests may move in, unserved customers leave, tomorrow arrives.
 */
export function endDay(state) {
  const events = [];
  let ripened = 0;
  let grew = 0;
  for (const bed of state.beds) {
    if (!bed.crop) continue;
    const crop = cropById(bed.crop);
    const stageBefore = stageOf(bed.growth);
    if (growCrop(bed, crop, growthRate(crop, state.season, state.weather, bed))) ripened += 1;
    else if (stageOf(bed.growth) > stageBefore) grew += 1;
  }
  state.lastNight = { ripened, grew };
  if (ripened > 0 || grew > 0) {
    const parts = [];
    if (ripened > 0) parts.push(`${ripened} ripened`);
    if (grew > 0) parts.push(`${grew} grew`);
    events.push(`Overnight: ${parts.join(' · ')}.`);
  }
  checkHybrids(state, events);
  for (const bed of state.beds) {
    const crop = bed.crop ? cropById(bed.crop) : null;
    soilOvernight(bed, crop, state.weather);
    if (bed.crop && stageOf(bed.growth) >= 1 && bed.moisture > 70 && nextRandom(state) < 0.05) {
      bed.pest = true;
      events.push('Pests moved into a soggy bed. Hoe them!');
    }
  }
  const left = state.customersToday.filter((c) => !c.served).length;
  if (left > 0) events.push(`${left} customer${left > 1 ? 's' : ''} left unserved.`);
  state.lastEvents = events;
  for (const e of events) pushLog(state, e);

  if (state.day >= DAYS_PER_YEAR) {
    state.yearComplete = true;
    state.summary = yearSummary(state);
    pushLog(state, `Year ${state.year} complete: ${state.summary.stars} stars, score ${state.summary.score}.`);
    return events;
  }
  state.day += 1;
  state.dayCount += 1;
  state.season = seasonOfDay(state.day);
  state.weather = weatherForDay(state.seed, state.year, state.day);
  state.energy = state.energyMax;
  dealCustomers(state);
  neighbourGift(state);
  pushLog(state, `Day ${state.day} — ${SEASONS[state.season].name}, ${state.weather.name}.`);
  return events;
}

/** Start the next year: keep coins, seeds, hybrids, friendships. */
export function continueYear(state) {
  state.year += 1;
  state.day = 1;
  state.dayCount += 1;
  state.season = 0;
  state.weather = weatherForDay(state.seed, state.year, 1);
  state.energy = state.energyMax;
  state.seasonEarned = [0, 0, 0, 0];
  state.yearComplete = false;
  state.summary = null;
  for (const bed of state.beds) bed.moisture = Math.max(bed.moisture, 45);
  dealCustomers(state);
  pushLog(state, `Year ${state.year} begins. The garden remembers you.`);
}

/** The live score in the HUD (same formula the year summary grades). */
export function liveScore(state) {
  const s = state.stats;
  return state.coins + s.served * 10 + state.hybridsFound.length * 60 + s.criticStars * 15 + s.harvested * 2 + s.crafted * 8;
}

/** Stable checksum of the core state, for determinism tests. */
export function stateHash(state) {
  const core = JSON.stringify([
    state.dayCount, state.coins, state.energy,
    state.beds.map((b) => [b.crop, Math.round(b.growth * 1000), Math.round(b.moisture), b.pest ? 1 : 0]),
    state.seeds, state.harvest, state.goods, state.hybridsFound, state.stats,
  ]);
  let h = 2166136261;
  for (let i = 0; i < core.length; i += 1) {
    h ^= core.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, 0);
}

/** Expected margin of a crop this season, seasonal bonus included. */
function marginOf(crop, season) {
  const speed = crop.seasons.includes(season) ? 1 : 0.55;
  const bonus = crop.seasons.includes(season) ? 1.5 : 1;
  const avgYield = (crop.yieldMin + crop.yieldMax) / 2;
  return (crop.sell * bonus * avgYield - crop.seedCost) * speed;
}

/**
 * The autopilot gardener: harvests ripe beds, serves orders (crafting what
 * they want), plants hybrid pairs and season favourites that finish in time,
 * waters thirsty soil, feeds hybrid parents, hoes pests, sells surplus.
 * Used by the simtest and screenshot scenes; fully deterministic.
 */
export function autopilotDay(state) {
  const tally = { harvested: 0, served: 0, planted: 0, watered: 0, crafted: 0 };
  for (let guard = 0; guard < 240 && !state.yearComplete; guard += 1) {
    let acted = false;
    for (let i = 0; i < BED_COUNT; i += 1) {
      if (state.beds[i].crop && state.beds[i].growth >= 1 && state.energy > 0) {
        const r = harvestBed(state, i);
        if (r.ok) { tally.harvested += r.qty; acted = true; }
      }
    }
    for (let s = 0; s < state.customersToday.length; s += 1) {
      const slot = state.customersToday[s];
      if (slot.served) continue;
      if (stockOf(state, slot.want) < slot.want.qty && slot.want.kind === 'craft' && state.energy > 0) {
        if (makeCraft(state, slot.want.id).ok) { tally.crafted += 1; acted = true; }
      }
      if (stockOf(state, slot.want) >= slot.want.qty) {
        if (serve(state, s).ok) { tally.served += 1; acted = true; }
      }
    }
    const goodsTotal = Object.values(state.goods).reduce((a, b) => a + b, 0);
    if (goodsTotal < 4 && state.energy > 2) {
      const best = [...CRAFTS].sort((a, b) => b.sell - a.sell).find((c) => craftableCount(state, c) >= 1);
      if (best && makeCraft(state, best.id).ok) { tally.crafted += 1; acted = true; }
    }
    for (let i = 0; i < BED_COUNT && state.energy > 3; i += 1) {
      if (state.beds[i].crop) continue;
      let choice = null;
      const x = i % BED_COLS;
      const y = Math.floor(i / BED_COLS);
      const neighbours = [];
      if (x > 0) neighbours.push(state.beds[i - 1].crop);
      if (x + 1 < BED_COLS) neighbours.push(state.beds[i + 1].crop);
      if (y > 0) neighbours.push(state.beds[i - BED_COLS].crop);
      if (y + 1 < BED_ROWS) neighbours.push(state.beds[i + BED_COLS].crop);
      for (const n of neighbours) {
        if (!n) continue;
        const candidates = CROPS.map((c) => c.id).filter((id) => hybridRecipe(n, id) && (state.seeds[id] ?? 0) > 0);
        if (candidates.length > 0) { choice = candidates[0]; break; }
      }
      if (!choice) {
        const wanted = state.customersToday
          .filter((c) => !c.served && c.want.kind === 'crop' && (state.harvest[c.want.id] ?? 0) < c.want.qty)
          .map((c) => c.want.id);
        choice = wanted.find((id) => (state.seeds[id] ?? 0) > 0) ?? null;
        if (!choice && wanted.length > 0 && state.coins > 40 && buySeed(state, wanted[0], 2).ok) choice = wanted[0];
      }
      if (!choice) {
        const growing = new Map(CROPS.map((c) => [c.id, 0]));
        for (const b of state.beds) if (b.crop && growing.has(b.crop)) growing.set(b.crop, growing.get(b.crop) + 1);
        const ranked = [...CROPS].sort((a, b) => (growing.get(a.id) - growing.get(b.id)) || (marginOf(b, state.season) - marginOf(a, state.season)));
        choice = ranked.find((c) => (state.seeds[c.id] ?? 0) > 0)?.id ?? null;
        if (!choice && state.coins > 40) {
          const buy = ranked[0];
          if (buySeed(state, buy.id, 2).ok) choice = buy.id;
        }
      }
      if (choice && plantBed(state, i, choice).ok) { tally.planted += 1; acted = true; }
    }
    for (let i = 0; i < BED_COUNT && state.energy > 1; i += 1) {
      const bed = state.beds[i];
      if (bed.crop && bed.moisture < 55) {
        if (state.can.water < 1) refillCan(state);
        if (waterBed(state, i).ok) { tally.watered += 1; acted = true; }
      }
    }
    for (let i = 0; i < BED_COUNT && state.energy > 0; i += 1) {
      const bed = state.beds[i];
      if (bed.pest && hoeBed(state, i).ok) { acted = true; continue; }
      if (bed.crop && stageOf(bed.growth) >= 3 && !bed.fertilized) {
        const x = i % BED_COLS;
        const y = Math.floor(i / BED_COLS);
        const ns = [];
        if (x + 1 < BED_COLS) ns.push(state.beds[i + 1].crop);
        if (y + 1 < BED_ROWS) ns.push(state.beds[i + BED_COLS].crop);
        if (x > 0) ns.push(state.beds[i - 1].crop);
        if (y > 0) ns.push(state.beds[i - BED_COLS].crop);
        if (ns.some((n) => n && hybridRecipe(bed.crop, n))) {
          if (state.fertilizer < 1 && state.coins > 60) buyFertilizer(state);
          if (fertilizeBed(state, i).ok) acted = true;
        }
      }
    }
    if (state.coins > 180) {
      for (const crop of CROPS) {
        const want = crop.seasons.includes(state.season) ? 3 : 2;
        while ((state.seeds[crop.id] ?? 0) < want && state.coins > 150) {
          if (!buySeed(state, crop.id, 1).ok) break;
          acted = true;
        }
      }
    }
    for (const crop of CROPS) {
      while ((state.harvest[crop.id] ?? 0) > 3) {
        if (!sellOne(state, crop.id).ok) break;
        acted = true;
      }
    }
    if (!acted) break;
  }
  if (!state.yearComplete) endDay(state);
  return tally;
}
