// KEBUN SENJA v2 — headless playtest (Node only, no browser).
// The autopilot gardens full years across seeds; v2 adds checks for the five
// growth stages, seasonal x1.5 prices, today's orders, numeric soil reports,
// ripe-in days, SELL ALL, overnight grew/ripened counts, and the four
// screenshot scenes. Run: node tools/simtest.mjs
import {
  autopilotDay, bedReport, buySeed, createGame, endDay, fertilizeBed,
  harvestBed, makeCraft, plantBed, plantingHint, ripeInDays, seasonGoalProgress,
  sellAll, serve, stateHash, waterBed,
} from '../game/src/engine.js';
import { CROPS, HYBRIDS, STAGE_NAMES, hybridRecipe, ripeInDaysFor, stageName, stageOf } from '../game/src/crops.js';
import { CRAFTS, basketValue, isInSeason, marketOrders, seasonalPrice } from '../game/src/market.js';
import { CUSTOMERS } from '../game/src/customers.js';
import { isThirsty, soilForecast } from '../game/src/seasons.js';
import { stageShot } from '../game/src/shots.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

// Catalogue volume (v1 parity).
check('catalogue: 12 base crops', CROPS.length === 12, `${CROPS.length} crops`);
check('catalogue: 6 secret hybrids', HYBRIDS.length === 6, HYBRIDS.map((h) => h.name).join(', '));
check('catalogue: 12 crafts', CRAFTS.length === 12, `${CRAFTS.length} crafts`);
check('catalogue: 6 regular customers', CUSTOMERS.length === 6, CUSTOMERS.map((c) => c.name).join(', '));
check('hybridRecipe is order-insensitive', hybridRecipe('tomato', 'chili')?.id === 'firechili' && hybridRecipe('chili', 'tomato')?.id === 'firechili');
check('every crop has a silhouette family', CROPS.every((c) => typeof c.family === 'string' && c.family.length > 0));

// Five visible stages (v2).
check('five stages named Seed..Ripe', STAGE_NAMES.join(',') === 'Seed,Sprout,Leafy,Flower,Ripe', STAGE_NAMES.join(' > '));
check('stageOf covers all five stages', stageOf(0) === 0 && stageOf(0.3) === 1 && stageOf(0.5) === 2 && stageOf(0.8) === 3 && stageOf(1) === 4);
check('stageName prints Ripe at full growth', stageName(1) === 'Ripe' && stageName(0.05) === 'Seed');
check('ripeInDaysFor: ripe is 0, seedling counts days', ripeInDaysFor(1, CROPS[0], 1) === 0 && ripeInDaysFor(0, CROPS[0], 1) === CROPS[0].days);

// Full-year autopilot runs (v1 parity: completable, profitable, graded).
const SEEDS = [1, 7, 42, 2026, 99];
for (const seed of SEEDS) {
  const state = createGame(seed);
  let days = 0;
  while (!state.yearComplete && days < 40) {
    autopilotDay(state);
    days += 1;
  }
  const s = state.stats;
  const finite = Number.isFinite(state.coins) && state.beds.every((b) => Number.isFinite(b.growth) && Number.isFinite(b.moisture) && Number.isFinite(b.fertility));
  check(`seed ${seed}: year completes`, state.yearComplete === true, `${days} days`);
  check(`seed ${seed}: coins flow`, state.coins > 120 && s.earned > 300, `coins ${state.coins}, earned ${s.earned}`);
  check(`seed ${seed}: harvest + market flow`, s.harvested > 20 && s.served >= 8, `harvested ${s.harvested}, served ${s.served}, crafted ${s.crafted}`);
  check(`seed ${seed}: critic visits`, s.criticVisits >= 1, `${s.criticVisits} visits, ${s.criticStars} stars`);
  check(`seed ${seed}: state stays finite`, finite);
  check(`seed ${seed}: summary graded`, state.summary !== null && state.summary.stars >= 1 && state.summary.score > 0, state.summary ? `${state.summary.stars} stars, score ${state.summary.score}, medals ${state.summary.medals.join('/') || 'none'}` : 'no summary');
}

// Determinism.
{
  const run = (seed) => {
    const state = createGame(seed);
    for (let d = 0; d < 14; d += 1) autopilotDay(state);
    return stateHash(state);
  };
  check('deterministic replay (seed 7)', run(7) === run(7), run(7));
  check('different seeds diverge', run(7) !== run(8));
}

// Hybrid discovery (v1 parity).
{
  const state = createGame(5);
  state.seeds.chili = 5;
  state.seeds.tomato = 5;
  state.fertilizer = 5;
  plantBed(state, 0, 'chili');
  plantBed(state, 1, 'tomato');
  let found = false;
  for (let d = 0; d < 12 && !found; d += 1) {
    state.energy = 26;
    waterBed(state, 0);
    waterBed(state, 1);
    if (state.beds[0].growth > 0.5) fertilizeBed(state, 0);
    endDay(state);
    found = state.hybridsFound.includes('firechili');
  }
  check('hybrid discovery: chili + tomato neighbours', found, `found: ${state.hybridsFound.join(',') || 'none'}`);
  check('hybrid grants plantable seeds', found && (state.seeds.firechili ?? 0) >= 3);
}

// Craft + serve (v1 parity).
{
  const state = createGame(3);
  state.harvest.strawberry = 4;
  const made = makeCraft(state, 'jam_berry');
  check('craft: strawberry jam', made.ok && state.goods.jam_berry === 1);
  state.customersToday[0].want = { kind: 'craft', id: 'jam_berry', qty: 1 };
  state.customersToday[0].served = false;
  const before = state.coins;
  const served = serve(state, 0);
  check('serve: customer pays for jam', served.ok && state.coins > before, `+${served.paid ?? 0} coins`);
  check('serve: double-serve refused', serve(state, 0).ok === false);
}

// Anti-softlock + harvest timing (v1 parity).
{
  const state = createGame(9);
  state.coins = 0;
  state.seeds = {};
  state.harvest = {};
  state.beds.forEach((b) => { b.crop = null; });
  endDay(state);
  const seeds = Object.values(state.seeds).reduce((a, b) => a + b, 0);
  check('anti-softlock neighbour gift', seeds >= 6, `${seeds} gift seeds`);
  check('gift seeds plantable', plantBed(state, 0, 'tomato').ok === true);
}
{
  const state = createGame(11);
  plantBed(state, 0, 'spinach');
  check('harvest: unripe refused with ripe-in days', harvestBed(state, 0).ok === false);
  state.beds[0].growth = 1;
  const ripe = harvestBed(state, 0);
  check('harvest: ripe pays out', ripe.ok && (state.harvest.spinach ?? 0) >= 3, `+${ripe.qty ?? 0} spinach`);
  check('buySeed respects coins', buySeed(state, 'melon', 99).ok === false);
}

// Seasonal prices (v2): in-season pays 1.5x the off-season swing price.
{
  const state = createGame(21);
  state.season = 1; // Summer: corn in season, pumpkin not.
  const cornPrice = seasonalPrice(state, 'crop', 'corn');
  state.season = 0; // Spring: corn off-season, same day swing.
  const cornOff = seasonalPrice(state, 'crop', 'corn');
  check('seasonal price: in-season > off-season', cornPrice > cornOff, `summer ${cornPrice}c vs spring ${cornOff}c`);
  check('seasonal price ratio is ~1.5x', Math.abs(cornPrice / cornOff - 1.5) < 0.08, `${(cornPrice / cornOff).toFixed(2)}x`);
  state.season = 1;
  check('isInSeason flags summer corn, not pumpkin', isInSeason(state, 'crop', 'corn') === true && isInSeason(state, 'crop', 'pumpkin') === false);
}

// Today's orders (v2): three printable orders with pays + have.
{
  const state = createGame(31);
  const orders = marketOrders(state);
  check('marketOrders: three orders today', orders.length === 3, orders.map((o) => o.wantLabel).join(' | '));
  check('marketOrders: pays and have are numbers', orders.every((o) => o.pays > 0 && o.have >= 0 && o.due === 'today'));
  state.harvest[orders[0].want.id] = 9;
  if (orders[0].want.kind === 'craft') state.goods[orders[0].want.id] = 9;
  const refreshed = marketOrders(state);
  check('marketOrders: have tracks stock', refreshed[0].have >= refreshed[0].want.qty, `have ${refreshed[0].have}`);
}

// Numeric soil + bed reports (v2).
{
  const state = createGame(41);
  plantBed(state, 0, 'tomato');
  const before = bedReport(state, 0);
  check('bedReport: numeric soil + fertility', Number.isInteger(before.soil) && Number.isInteger(before.fertility), `soil ${before.soil}% fert ${before.fertility}%`);
  check('bedReport: stage + ripe-in printed', before.stage === 'Seed' && before.ripeIn >= 1, `${before.stage}, ripe in ${before.ripeIn}d`);
  check('ripeInDays matches bedReport', ripeInDays(state, 0) === before.ripeIn);
  state.beds[0].moisture = 10;
  check('thirsty bed flagged below 25 soil', isThirsty(state.beds[0]) === true && bedReport(state, 0).thirsty === true);
  const watered = waterBed(state, 0);
  check('watering adds +55 soil numerically', watered.ok && watered.soil === 65, `soil ${watered.soil}%`);
  check('soilForecast prints tonight numbers', /Tonight:/.test(soilForecast(state.weather)) && soilForecast(state.weather).includes(String(state.weather.evap)), soilForecast(state.weather));
  const hint = plantingHint(state, 'tomato');
  check('plantingHint: tomato in season in Spring', hint.inSeason === true && hint.tag.includes('x1.5'), hint.tag);
  const goal = seasonGoalProgress(state);
  check('seasonGoalProgress: fraction in range', goal.fraction >= 0 && goal.fraction <= 1 && goal.goal === 400);
}

// Overnight grew/ripened counts (v2).
{
  const state = createGame(51);
  plantBed(state, 0, 'spinach');
  plantBed(state, 1, 'tomato');
  waterBed(state, 0);
  waterBed(state, 1);
  endDay(state);
  check('overnight counts recorded', state.lastNight.ripened + state.lastNight.grew >= 1, `${state.lastNight.ripened} ripened, ${state.lastNight.grew} grew`);
  check('overnight event line printed', state.lastEvents.some((e) => e.startsWith('Overnight:')), state.lastEvents.join(' | '));
}

// SELL ALL (v2).
{
  const state = createGame(61);
  state.harvest.tomato = 3;
  state.harvest.corn = 2;
  state.goods.juice = 1;
  const value = basketValue(state);
  const before = state.coins;
  const sold = sellAll(state);
  check('SELL ALL pays the basket value', sold.ok && sold.paid === value && state.coins === before + value, `+${sold.paid}c`);
  check('SELL ALL empties the basket', basketValue(state) === 0);
  check('SELL ALL on empty basket refused', sellAll(state).ok === false);
}

// Screenshot scenes (v2): growth visible between shots, critic, graded year.
{
  const spring = stageShot('spring', 39);
  const springStages = Object.entries(spring.summary.stages).filter(([k, v]) => k !== 'empty' && v > 0).length;
  check('shot spring: all five stages on show', springStages === 5 && spring.summary.stages.seed >= 1 && spring.summary.stages.ripe >= 1, JSON.stringify(spring.summary.stages));
  check('shot spring: play mode, no title', spring.ui.mode === 'play' && spring.ui.tool === 'water');
  const summer = stageShot('summer', 24);
  const summerStages = Object.entries(summer.summary.stages).filter(([k, v]) => k !== 'empty' && v > 0).length;
  check('shot summer: summer beds, five stages on show', summer.state.season === 1 && summerStages === 5, `day ${summer.state.day} ${JSON.stringify(summer.summary.stages)}`);
  check('shot summer: later than spring (growth between shots)', summer.state.day > spring.state.day, `spring day ${spring.state.day} -> summer day ${summer.state.day}`);
  const market = stageShot('market', 23);
  check('shot market: critic revealed', market.summary.critic !== null && market.summary.critic >= 1, `${market.summary.critic} stars`);
  const year = stageShot('year', 41);
  check('shot year: graded summary', year.state.yearComplete === true && year.summary.summaryStars >= 1, `${year.summary.summaryStars} stars`);
}

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
