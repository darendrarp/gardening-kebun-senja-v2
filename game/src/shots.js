// KEBUN SENJA v2 — screenshot scenes behind ?shot=spring|summer|market|year.
// Each scene plays the real engine forward with the autopilot from a fixed
// seed, adds real gardener actions (plant, water, harvest, serve), then
// freezes: same seed, same screenshot, every pixel the game's own. The four
// shots tell one story — Spring sprouts, Summer beds in full flower, the
// market critic, the graded year — so growth is visible between screenshots.
import { createGame, autopilotDay, endDay, harvestBed, makeCraft, plantBed, serve, waterBed, buySeed } from './engine.js';
import { STAGE_NAMES, cropById, stageOf } from './crops.js';
import { marketOrders, stockOf } from './market.js';
import { bedCenter, createUi } from './render.js';

function runDays(state, days) {
  for (let d = 0; d < days && !state.yearComplete; d += 1) autopilotDay(state);
}

/** Beds per growth stage, for the summary the shooter logs. */
function stageCounts(state) {
  const counts = { empty: 0 };
  for (const name of STAGE_NAMES) counts[name.toLowerCase()] = 0;
  for (const bed of state.beds) {
    if (!bed.crop) counts.empty += 1;
    else counts[STAGE_NAMES[stageOf(bed.growth)].toLowerCase()] += 1;
  }
  return counts;
}

function addDroplets(ui, bedIndex) {
  const c = bedCenter(bedIndex);
  for (let i = 0; i < 16; i += 1) {
    ui.particles.push({
      x: c.x - 26 + (i % 8) * 7,
      y: c.y - 58 + Math.floor(i / 8) * 12,
      t: (i % 5) * 0.05,
      life: 0.7,
      vy: 100,
      color: '#81d4fa',
    });
  }
}

function addFloater(ui, bedIndex, str, color = '#ffe082') {
  const c = bedCenter(bedIndex);
  ui.floaters.push({ x: c.x, y: c.y - 62, str, color, t: 0.25, life: 1.4 });
}

function stockPouch(state, ids) {
  for (const id of ids) {
    while ((state.seeds[id] ?? 0) < 3 && state.coins > 60) buySeed(state, id, 1);
  }
}

/** Plant fresh seeds into up to `n` empty beds so the Seed stage is on show. */
function plantFresh(state, n, ids) {
  let planted = 0;
  for (let i = 0; i < state.beds.length && planted < n; i += 1) {
    if (state.beds[i].crop) continue;
    const id = ids.find((c) => (state.seeds[c] ?? 0) > 0);
    if (id && plantBed(state, i, id).ok) planted += 1;
  }
  return planted;
}

/** Water one growing bed for real and freeze the splash mid-air. */
function freezeWatering(state, ui) {
  const midGarden = (b, i) => i % 6 >= 1 && i % 6 <= 4 && i >= 6;
  let target = state.beds.findIndex((b, i) => midGarden(b, i) && b.crop && b.growth < 1 && b.moisture < 65);
  if (target < 0) target = state.beds.findIndex((b, i) => midGarden(b, i) && b.crop && b.growth < 1);
  if (target < 0) target = state.beds.findIndex((b, i) => i >= 6 && b.crop && b.growth < 1 && b.moisture < 65);
  if (target < 0) target = state.beds.findIndex((b, i) => i >= 6 && b.crop && b.growth < 1);
  if (target < 0) target = state.beds.findIndex((b) => b.crop && b.growth < 1 && b.moisture < 65);
  if (target < 0) target = state.beds.findIndex((b) => b.crop && b.growth < 1);
  if (target < 0) target = state.beds.findIndex((b) => b.crop);
  if (target >= 0) {
    state.energy = Math.max(state.energy, 3);
    if (state.can.water < 1) state.can.water = state.can.capacity;
    const r = waterBed(state, target);
    ui.cursorBed = target;
    addDroplets(ui, target);
    if (r.ok) addFloater(ui, target, `+55 soil · ${r.soil}%`, '#81d4fa');
  }
  return target;
}

function markRipe(state, ui) {
  const ripe = state.beds.findIndex((b) => b.crop && b.growth >= 1);
  if (ripe >= 0) addFloater(ui, ripe, 'RIPE!', '#ffd94d');
  return ripe;
}

/**
 * Stage a scene: returns { state, ui, summary }. Scenes: spring (cover:
 * mid-watering, sprouts + first ripe, orders above the beds), summer (full
 * beds in flower with a real harvest pop), market (critic revealed), year
 * (graded summary with medals).
 */
export function stageShot(name, seed) {
  const state = createGame(seed);
  const ui = createUi();
  ui.time = 3.2;

  if (name === 'market') {
    runDays(state, 10);
    let served = null;
    for (let cycle = 0; cycle < 4 && !served; cycle += 1) {
      while (!state.customersToday.some((c) => c.isCritic) && !state.yearComplete) autopilotDay(state);
      const slotIndex = state.customersToday.findIndex((c) => c.isCritic);
      if (slotIndex < 0) break;
      const slot = state.customersToday[slotIndex];
      for (let i = 0; i < state.beds.length; i += 1) {
        if (state.beds[i].crop && state.beds[i].growth >= 1 && state.energy > 0) harvestBed(state, i);
      }
      if (stockOf(state, slot.want) < slot.want.qty && slot.want.kind === 'craft') makeCraft(state, slot.want.id);
      if (stockOf(state, slot.want) >= slot.want.qty) {
        served = serve(state, slotIndex);
        ui.marketSlot = slotIndex;
        if (served.ok) {
          ui.lastServe = { ...served, slotIndex };
          ui.criticReveal = served.critic;
        }
      } else {
        autopilotDay(state);
      }
    }
    for (let s = 0; s < state.customersToday.length; s += 1) {
      const slot = state.customersToday[s];
      if (!slot.served && stockOf(state, slot.want) >= slot.want.qty) {
        serve(state, s);
        break;
      }
    }
    ui.mode = 'market';
    ui.tool = 'water';
    ui.cursorBed = state.beds.findIndex((b) => b.crop) >= 0 ? state.beds.findIndex((b) => b.crop) : 7;
    ui.message = ui.criticReveal ? `The critic gave ${ui.criticReveal.stars} stars!` : 'Evening market is open.';
  } else if (name === 'year') {
    runDays(state, 40);
    ui.mode = 'summary';
    ui.tool = 'harvest';
    const ripe = state.beds.findIndex((b) => b.crop && b.growth >= 1);
    ui.cursorBed = ripe >= 0 ? ripe : 7;
    ui.message = 'The year is graded. Start Year 2 when ready.';
  } else if (name === 'summer') {
    runDays(state, 11);
    stockPouch(state, ['tomato', 'chili', 'corn', 'strawberry', 'sunflower', 'spinach']);
    // A real harvest pop, then fresh seeds so young stages stay on show.
    const ripeIdx = state.beds.findIndex((b) => b.crop && b.growth >= 1);
    if (ripeIdx >= 0) {
      state.energy = Math.max(state.energy, 4);
      const r = harvestBed(state, ripeIdx);
      if (r.ok) addFloater(ui, ripeIdx, `+${r.qty} ${cropById(r.cropId)?.short ?? ''}`);
    }
    plantFresh(state, 3, ['spinach', 'carrot', 'tomato']);
    endDay(state);
    // Harvest two ripe beds and replant them so the Seed stage is on show.
    let replanted = 0;
    for (let i = state.beds.length - 1; i >= 0 && replanted < 2; i -= 1) {
      if (state.beds[i].crop && state.beds[i].growth >= 1) {
        state.energy = Math.max(state.energy, 4);
        if (harvestBed(state, i).ok && plantFresh(state, 1, ['spinach', 'carrot'])) replanted += 1;
      }
    }
    ui.toast = { str: `Overnight: ${state.lastNight.ripened} ripened · ${state.lastNight.grew} grew`, t: 0.6, life: 3 };
    freezeWatering(state, ui);
    markRipe(state, ui);
    ui.mode = 'play';
    ui.tool = 'water';
    ui.message = 'Summer beds in full flower — water the thirsty ones.';
  } else {
    // spring / cover: mid-watering in play mode, no banner. Sprouts, leafy
    // beds, first flowers and a ripe spinach all read at once.
    runDays(state, 3);
    stockPouch(state, ['tomato', 'chili', 'carrot', 'strawberry', 'sunflower', 'spinach']);
    plantFresh(state, 3, ['spinach', 'carrot', 'shallot']);
    endDay(state);
    // Harvest two ripe beds and replant them so the Seed stage is on show.
    let replanted = 0;
    for (let i = state.beds.length - 1; i >= 0 && replanted < 2; i -= 1) {
      if (state.beds[i].crop && state.beds[i].growth >= 1) {
        state.energy = Math.max(state.energy, 4);
        if (harvestBed(state, i).ok && plantFresh(state, 1, ['spinach', 'carrot'])) replanted += 1;
      }
    }
    ui.toast = { str: `Overnight: ${state.lastNight.ripened} ripened · ${state.lastNight.grew} grew`, t: 0.6, life: 3 };
    freezeWatering(state, ui);
    markRipe(state, ui);
    ui.mode = 'play';
    ui.tool = 'water';
    ui.selectedSeed = 'tomato';
    ui.message = 'Spring: sprouts up, first beds ripening. Water the thirsty ones.';
  }

  const summary = {
    scene: name,
    day: state.day,
    season: state.season,
    coins: state.coins,
    stages: stageCounts(state),
    orders: marketOrders(state).map((o) => `${o.custName}:${o.wantLabel}:have${o.have}`),
    hybrids: state.hybridsFound,
    critic: ui.criticReveal ? ui.criticReveal.stars : null,
    servedToday: state.customersToday.filter((c) => c.served).length,
    summaryStars: state.summary ? state.summary.stars : null,
    lastNight: state.lastNight,
  };
  return { state, ui, summary };
}
