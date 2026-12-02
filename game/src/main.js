// KEBUN SENJA v2 — boot and the one loop. The engine holds the truth, the
// renderer paints hero beds + HUD, input turns clicks and keys into engine
// actions, and every action answers at once: droplets and "+55 soil" when
// watering, "+3 TOMATO" on harvest, an overnight toast when the day ends.
// The game boots straight into play — there is no title screen. ?shot=
// stages a frozen screenshot scene instead of running the loop.
import {
  buyFertilizer, buySeed, buyUpgrade, continueYear, createGame, endDay,
  fertilizeBed, harvestBed, hoeBed, liveScore, makeCraft, plantBed,
  refillCan, sellAll, sellOne, serve, waterBed,
} from './engine.js';
import { ALL_CROPS, cropById } from './crops.js';
import { seasonalPrice } from './market.js';
import { bedCenter, createRenderer, createUi } from './render.js';
import { ACT, createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'kebun-senja-v2-best-score';
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, seed);
  window.__kebun = { summary: scene.summary, state: scene.state, ui: scene.ui };
  let painted = 0;
  function paint() {
    renderer.draw(scene.state, scene.ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const state = createGame(seed);
  const ui = createUi();
  const audio = createAudio();
  window.__kebun = { state, ui };
  let best = 0;
  try {
    best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch { best = 0; }

  function say(msg) {
    ui.message = msg;
    announce(msg);
  }

  function droplets(bedIndex) {
    const c = bedCenter(bedIndex);
    for (let i = 0; i < 14; i += 1) {
      ui.particles.push({ x: c.x - 24 + (i % 7) * 8, y: c.y - 56, t: 0, life: 0.55, vy: 120, color: '#81d4fa' });
    }
  }

  function floater(bedIndex, str, color = '#ffe082') {
    const c = bedCenter(bedIndex);
    ui.floaters.push({ x: c.x, y: c.y - 60, str, color, t: 0, life: 1.3 });
  }

  function applyTool(bedIndex) {
    if (ui.mode !== 'play') return;
    ui.cursorBed = bedIndex;
    let result;
    if (ui.tool === 'water') {
      result = waterBed(state, bedIndex);
      if (result.ok) {
        droplets(bedIndex);
        floater(bedIndex, `+55 soil · ${result.soil}%`, '#81d4fa');
        audio.water();
      }
    } else if (ui.tool === 'plant') {
      result = plantBed(state, bedIndex, ui.selectedSeed);
      if (result.ok) { floater(bedIndex, cropById(ui.selectedSeed)?.short ?? 'SEED', '#aed581'); audio.plant(); }
    } else if (ui.tool === 'harvest') {
      result = harvestBed(state, bedIndex);
      if (result.ok) { floater(bedIndex, `+${result.qty} ${cropById(result.cropId)?.short ?? ''}`); audio.harvest(); }
    } else if (ui.tool === 'fertilize') {
      result = fertilizeBed(state, bedIndex);
      if (result.ok) { floater(bedIndex, 'FED!', '#ffd94d'); audio.plant(); }
    } else {
      result = hoeBed(state, bedIndex);
      if (result.ok) audio.plant();
    }
    if (result) {
      say(result.msg);
      if (!result.ok) audio.error();
    }
  }

  function doEndDay() {
    if (state.yearComplete) { ui.mode = 'summary'; return; }
    const events = endDay(state);
    audio.dayEnd();
    ui.criticReveal = null;
    ui.lastServe = null;
    ui.marketSlot = 0;
    const night = state.lastNight;
    ui.toast = { str: `Overnight: ${night.ripened} ripened · ${night.grew} grew`, t: 0, life: 3.2 };
    for (let i = 0; i < state.beds.length; i += 1) {
      if (state.beds[i].crop && state.beds[i].growth >= 1) floater(i, 'RIPE!', '#ffd94d');
    }
    if (state.yearComplete) {
      ui.mode = 'summary';
      const score = liveScore(state);
      if (score > best) {
        best = score;
        try { window.localStorage.setItem(BEST_KEY, String(best)); } catch { /* storage may be off */ }
      }
      say(`Year ${state.year} complete — ${state.summary.stars} star${state.summary.stars > 1 ? 's' : ''}, score ${state.summary.score}. Best ${best}.`);
    } else {
      ui.mode = 'play';
      say(events.length > 0 ? events[events.length - 1] : `Day ${state.day} begins.`);
    }
  }

  function setMode(mode) {
    ui.mode = ui.mode === mode ? 'play' : mode;
    if (ui.mode === 'market') say('Evening market: serve today\u2019s orders before dark.');
    if (ui.mode === 'craft') say('Crafts turn harvest into gold.');
    if (ui.mode === 'progress') say('Progress, hybrids and the tool shop.');
    if (ui.mode === 'help') say('How to garden.');
  }

  function plantableSeeds() {
    return ALL_CROPS.filter((c) => !c.parents || state.hybridsFound.includes(c.id));
  }

  function cycleSeed(dir) {
    const list = plantableSeeds();
    const idx = list.findIndex((c) => c.id === ui.selectedSeed);
    const next = list[(idx + dir + list.length) % list.length];
    ui.selectedSeed = next.id;
    ui.tool = 'plant';
    say(`${next.name} selected — ${next.days} days, sells ${seasonalPrice(state, 'crop', next.id)}c.`);
  }

  function onButton(id) {
    if (id === 'endday') { doEndDay(); return; }
    if (id === 'close') { ui.mode = state.yearComplete ? 'summary' : 'play'; return; }
    if (id === 'continue-year') {
      continueYear(state);
      ui.mode = 'play';
      ui.criticReveal = null;
      say(`Year ${state.year} begins. The garden remembers you.`);
      audio.craft();
      return;
    }
    if (id === 'sellall') {
      const r = sellAll(state);
      say(r.msg);
      if (r.ok) audio.coin(); else audio.error();
      return;
    }
    if (id.startsWith('mode-')) { setMode(id.slice(5)); return; }
    if (id.startsWith('tool-')) { ui.tool = id.slice(5); ui.mode = 'play'; return; }
    if (id.startsWith('seedbuy-')) {
      const cropId = id.slice(8);
      const r = buySeed(state, cropId, 1);
      say(r.msg);
      if (r.ok) { ui.selectedSeed = cropId; audio.coin(); } else audio.error();
      return;
    }
    if (id.startsWith('seed-')) {
      ui.selectedSeed = id.slice(5);
      ui.tool = 'plant';
      ui.mode = 'play';
      const crop = cropById(ui.selectedSeed);
      say(`${crop.name} — ${crop.blurb}`);
      return;
    }
    if (id.startsWith('sell-')) {
      const r = sellOne(state, id.slice(5));
      say(r.msg);
      if (r.ok) audio.coin();
      return;
    }
    if (id.startsWith('slot-')) { ui.marketSlot = Number(id.slice(5)); return; }
    if (id.startsWith('serve-')) {
      const slotIndex = Number(id.slice(6));
      const r = serve(state, slotIndex);
      if (r.ok) {
        ui.marketSlot = slotIndex;
        ui.lastServe = { ...r, slotIndex };
        ui.criticReveal = r.critic;
        say(r.critic ? `The critic! ${r.critic.stars} stars, +${r.critic.bonus}c bonus.` : `Served for ${r.paid}c.`);
        if (r.critic) audio.critic(); else audio.coin();
      } else {
        say('Not enough stock for that order.');
        audio.error();
      }
      return;
    }
    if (id.startsWith('craft-')) {
      const r = makeCraft(state, id.slice(6));
      say(r.msg);
      if (r.ok) audio.craft(); else audio.error();
      return;
    }
    if (id.startsWith('buy-')) {
      const r = buyUpgrade(state, id.slice(4));
      say(r.msg);
      if (r.ok) audio.coin(); else audio.error();
      return;
    }
    if (id === 'buyfert') {
      const r = buyFertilizer(state);
      say(r.msg);
      if (r.ok) audio.coin(); else audio.error();
    }
  }

  const input = createInput(canvas, ui, (action, payload) => {
    if (action === ACT.BUTTON) onButton(payload);
    else if (action === ACT.BED) applyTool(payload);
    else if (action === ACT.TOOL) ui.tool = payload;
    else if (action === ACT.SEED_CYCLE) cycleSeed(payload);
    else if (action === ACT.CURSOR) input.moveCursor(payload);
    else if (action === ACT.APPLY) applyTool(ui.cursorBed);
    else if (action === ACT.END_DAY) {
      if (ui.mode === 'play' || ui.mode === 'market') doEndDay();
    } else if (action === ACT.MODE) setMode(payload);
    else if (action === ACT.REFILL) { const r = refillCan(state); say(r.msg); if (r.ok) audio.water(); }
    else if (action === ACT.BUY_SEED) { const r = buySeed(state, ui.selectedSeed, 1); say(r.msg); if (r.ok) audio.coin(); }
    else if (action === ACT.CLOSE) ui.mode = state.yearComplete ? 'summary' : 'play';
  });

  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ui.time += dt;
    for (const p of ui.particles) p.t += dt;
    for (const f of ui.floaters) f.t += dt;
    if (ui.toast) {
      ui.toast.t += dt;
      if (ui.toast.t > ui.toast.life) ui.toast = null;
    }
    ui.particles = ui.particles.filter((p) => p.t < p.life);
    ui.floaters = ui.floaters.filter((f) => f.t < f.life);
    renderer.draw(state, ui);
  }
  announce('Kebun Senja. Plant seeds, water thirsty beds, harvest ripe crops, serve today\u2019s orders.');
  requestAnimationFrame(frame);
}

if (shotName) runShot(shotName);
else runGame();
