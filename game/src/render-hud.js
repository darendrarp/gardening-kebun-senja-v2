// KEBUN SENJA v2 — the readable HUD: top bar, TODAY'S ORDERS strip, the
// season calendar with weather, the seed pouch (days + season dots + price),
// the basket with SELL ALL, tools, the numeric bed inspector, tonight's soil
// forecast, and the market / crafts / progress / summary / help panels.
// The right-hand HUD never leaves the screen, so every screenshot shows
// beds, watering can, inventories and calendar at once.
import { ALL_CROPS, cropById } from './crops.js';
import { SEASONS, dayInSeason, daysLeftInSeason, forecast, soilForecast, weatherForDay } from './seasons.js';
import { SEASON_GOAL, UPGRADES, bedReport, liveScore, plantingHint, seasonGoalProgress, upgradeAvailable } from './engine.js';
import { CRAFTS, basketValue, craftableCount, isInSeason, marketOrders, seasonalPrice, stockOf, wantName } from './market.js';
import { customerById, storyLine } from './customers.js';
import { TOOLS, VIEW_W, button, drawCropIcon, drawPortrait, hearts, meterBar, panel, tag, text } from './render-ui.js';

const HUD_X = 876;
const HUD_W = 392;

/** Top bar: title lives here only — the beds keep the rest of the screen. */
export function drawTopBar(ctx, state) {
  panel(ctx, 8, 8, VIEW_W - 16, 52, 'rgba(38,24,52,0.95)');
  text(ctx, 'KEBUN SENJA', 24, 28, 25, '#ffd94d', 'left', '900');
  text(ctx, 'Sunset Garden v2', 24, 48, 12, '#ffb7d5', 'left', '600');
  const season = SEASONS[state.season];
  text(ctx, `DAY ${state.day}/28 · ${season.name.toUpperCase()} · ${state.weather.name.toUpperCase()}`, 620, 26, 22, '#fff7e8', 'center', '900');
  const fc = forecast(state.seed, state.year, state.day, 3).map((w) => w.icon).join('  ');
  text(ctx, `Forecast: ${fc} · ${daysLeftInSeason(state.day)}d left in ${season.name}`, 620, 48, 13, '#bfe3ff', 'center', '700');
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(1006, 34, 11, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, `${state.coins}`, 1024, 34, 25, '#ffd94d', 'left', '900');
  text(ctx, `SCORE ${liveScore(state)}`, 1252, 24, 16, '#fff7e8', 'right', '900');
  text(ctx, `YEAR ${state.year} · REP ${'★'.repeat(state.reputation)}${'☆'.repeat(5 - state.reputation)}`, 1252, 46, 12, '#ffb7d5', 'right', '700');
}

/**
 * TODAY'S ORDERS: the three regulars, what each wants, what it pays, and
 * what you have — the real choice (plant for orders vs plant for season)
 * printed above the beds. Clicking a card serves it when stock allows.
 */
export function drawOrdersStrip(ctx, state, ui) {
  const orders = marketOrders(state);
  panel(ctx, 8, 64, 862, 46, 'rgba(38,24,52,0.95)');
  text(ctx, "TODAY'S ORDERS", 20, 80, 15, '#ffd94d', 'left', '900');
  const goal = seasonGoalProgress(state);
  text(ctx, `${SEASONS[state.season].name} goal ${goal.earned}/${goal.goal}c${goal.met ? ' ★' : ''}`, 20, 98, 11, goal.met ? '#aed581' : '#cfc4e8', 'left', '700');
  orders.forEach((order, idx) => {
    const x = 150 + idx * 240;
    const ready = !order.served && order.have >= order.want.qty;
    ctx.fillStyle = order.served ? 'rgba(46,125,50,0.35)' : ready ? 'rgba(255,217,77,0.22)' : 'rgba(255,255,255,0.07)';
    ctx.strokeStyle = ready ? '#ffd94d' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = ready ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(x, 70, 232, 34, 7);
    ctx.fill();
    ctx.stroke();
    text(ctx, `${order.custName}: ${order.wantLabel}`, x + 10, 81, 13, '#fff7e8', 'left', '800');
    const status = order.served ? 'SERVED ✓' : `pays ${order.pays}c · have ${order.have}${order.inSeason ? ' · IN SEASON' : ''}`;
    text(ctx, status, x + 10, 97, 11, order.served ? '#aed581' : ready ? '#ffd94d' : '#ff8a65', 'left', '700');
    if (ready) ui.buttons.push({ id: `serve-${order.slotIndex}`, x, y: 70, w: 232, h: 34 });
  });
}

/** The season calendar: 28 readable cells with weather letters. */
export function drawCalendarPanel(ctx, state) {
  const x = HUD_X;
  const y = 64;
  const w = HUD_W;
  panel(ctx, x, y, w, 150);
  text(ctx, 'SEASON CALENDAR', x + 14, y + 19, 19, '#ffd94d', 'left', '900');
  text(ctx, `${SEASONS[state.season].name} day ${dayInSeason(state.day)}/7 · ${daysLeftInSeason(state.day)} left`, x + w - 14, y + 19, 12, '#bfe3ff', 'right', '800');
  const labelW = 78;
  const cellW = (w - labelW - 24) / 7;
  for (let s = 0; s < 4; s += 1) {
    const ry = y + 32 + s * 26;
    text(ctx, SEASONS[s].name.toUpperCase(), x + 12, ry + 11, 12, s === state.season ? '#ffd94d' : '#cfc4e8', 'left', '900');
    for (let d = 0; d < 7; d += 1) {
      const dayNum = s * 7 + d + 1;
      const cx = x + labelW + d * cellW;
      const isToday = dayNum === state.day;
      const past = dayNum < state.day;
      ctx.fillStyle = isToday ? '#ffd94d' : past ? 'rgba(255,255,255,0.13)' : 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.roundRect(cx + 1, ry, cellW - 2, 22, 4);
      ctx.fill();
      const wIcon = weatherForDay(state.seed, state.year, dayNum).icon[0];
      text(ctx, `${dayNum}${wIcon}`, cx + cellW / 2, ry + 11, 11, isToday ? '#4a2f1a' : '#fff7e8', 'center', '800');
    }
  }
  const fc = forecast(state.seed, state.year, state.day, 3).map((w) => w.name).join(' → ');
  text(ctx, `Next: ${fc}`, x + w / 2, y + 142, 12, '#bfe3ff', 'center', '700');
}

/** The seed pouch: count, days-to-ripe, season dots and seasonal price. */
export function drawSeedPouch(ctx, state, ui) {
  const x = HUD_X;
  const y = 222;
  const w = HUD_W;
  panel(ctx, x, y, w, 196);
  text(ctx, 'SEED POUCH', x + 14, y + 19, 19, '#ffd94d', 'left', '900');
  text(ctx, 'click = plant · + = buy', x + w - 14, y + 19, 12, '#cfc4e8', 'right', '700');
  const cols = 6;
  const cellW = (w - 24) / cols;
  const cellH = 48;
  ALL_CROPS.forEach((crop, idx) => {
    const cx = x + 12 + (idx % cols) * cellW;
    const cy = y + 32 + Math.floor(idx / cols) * cellH;
    const found = !crop.parents || state.hybridsFound.includes(crop.id);
    const count = state.seeds[crop.id] ?? 0;
    const selected = ui.selectedSeed === crop.id;
    const inSeason = crop.seasons.includes(state.season);
    ctx.fillStyle = selected ? 'rgba(255,217,77,0.3)' : inSeason ? 'rgba(46,125,50,0.25)' : 'rgba(255,255,255,0.07)';
    ctx.strokeStyle = selected ? '#ffd94d' : inSeason ? '#7cb342' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = selected ? 2.5 : 1;
    ctx.beginPath();
    ctx.roundRect(cx + 1, cy, cellW - 2, cellH - 4, 6);
    ctx.fill();
    ctx.stroke();
    if (found) {
      drawCropIcon(ctx, crop, cx + cellW / 2 - 10, cy + 17, 0.85);
      text(ctx, `x${count}`, cx + cellW / 2 + 13, cy + 17, 14, count > 0 ? '#fff7e8' : '#ff8a65', 'center', '900');
      text(ctx, crop.short, cx + cellW / 2, cy + 32, 9, '#fff7e8', 'center', '900');
      for (let s = 0; s < 4; s += 1) {
        ctx.fillStyle = crop.seasons.includes(s) ? (s === state.season ? '#ffd94d' : '#aed581') : 'rgba(255,255,255,0.2)';
        ctx.beginPath();
        ctx.arc(cx + cellW / 2 - 15 + s * 10, cy + 41, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ui.buttons.push({ id: `seed-${crop.id}`, x: cx + 1, y: cy, w: cellW - 16, h: cellH - 4 });
      text(ctx, '+', cx + cellW - 9, cy + 9, 15, '#aed581', 'center', '900');
      ui.buttons.push({ id: `seedbuy-${crop.id}`, x: cx + cellW - 16, y: cy, w: 15, h: 16 });
    } else {
      text(ctx, '?', cx + cellW / 2, cy + 18, 20, '#9a93ad', 'center', '900');
      text(ctx, 'HYBRID', cx + cellW / 2, cy + 36, 9, '#9a93ad', 'center', '900');
    }
  });
  const sel = cropById(ui.selectedSeed);
  if (sel) {
    const hint = plantingHint(state, sel.id);
    text(ctx, `${sel.name}: ${sel.days}d · sells ${seasonalPrice(state, 'crop', sel.id)}c · seed ${sel.seedCost}c · ${hint.tag}`, x + w / 2, y + 186, 13, '#ffe9b0', 'center', '800');
  }
}

/** The harvest basket: chips with prices, plus SELL ALL with its total. */
export function drawBasketPanel(ctx, state, ui) {
  const x = HUD_X;
  const y = 426;
  const w = HUD_W;
  panel(ctx, x, y, w, 104);
  text(ctx, 'HARVEST BASKET', x + 14, y + 19, 19, '#ffd94d', 'left', '900');
  const total = basketValue(state);
  button(ctx, ui, 'sellall', x + w - 150, y + 7, 138, 26, `SELL ALL ${total}c`, { fill: '#f9a825', color: '#3e2723', size: 14, disabled: total <= 0 });
  const chips = [];
  for (const crop of ALL_CROPS) {
    const n = state.harvest[crop.id] ?? 0;
    if (n > 0) chips.push({ id: `sell-${crop.id}`, label: `${crop.short} x${n} · ${seasonalPrice(state, 'crop', crop.id)}c`, color: crop.fruit, season: isInSeason(state, 'crop', crop.id) });
  }
  for (const craft of CRAFTS) {
    const n = state.goods[craft.id] ?? 0;
    if (n > 0) chips.push({ id: null, label: `${craft.short} x${n} · ${seasonalPrice(state, 'craft', craft.id)}c`, color: '#ffd94d', season: isInSeason(state, 'craft', craft.id) });
  }
  if (chips.length === 0) {
    text(ctx, 'Basket empty — harvest RIPE beds.', x + w / 2, y + 62, 14, '#cfc4e8', 'center', '700');
    return;
  }
  const perRow = 2;
  chips.slice(0, 6).forEach((chip, idx) => {
    const cx = x + 12 + (idx % perRow) * ((w - 24) / perRow);
    const cy = y + 40 + Math.floor(idx / perRow) * 20;
    const cw = (w - 24) / perRow - 6;
    ctx.fillStyle = chip.season ? 'rgba(46,125,50,0.3)' : 'rgba(255,255,255,0.09)';
    ctx.beginPath();
    ctx.roundRect(cx, cy, cw, 17, 5);
    ctx.fill();
    ctx.fillStyle = chip.color;
    ctx.beginPath();
    ctx.arc(cx + 10, cy + 8.5, 4.5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, chip.label, cx + 19, cy + 9, 11, '#fff7e8', 'left', '800');
    if (chip.id) ui.buttons.push({ id: chip.id, x: cx, y: cy, w: cw, h: 17 });
  });
}

/** Tools panel: what is in hand, can level, hotkeys. */
export function drawToolsPanel(ctx, state, ui) {
  const x = HUD_X;
  const y = 538;
  const w = HUD_W;
  panel(ctx, x, y, w, 102);
  const tool = TOOLS.find((t) => t.id === ui.tool) ?? TOOLS[0];
  text(ctx, `IN HAND: ${tool.hand}`, x + 14, y + 18, 18, '#ffd94d', 'left', '900');
  text(ctx, `Can ${state.can.water}/${state.can.capacity}`, x + w - 14, y + 18, 14, '#81d4fa', 'right', '900');
  meterBar(ctx, x + 14, y + 27, w - 28, 9, state.can.water / state.can.capacity, '#29b6f6', '');
  const bw = (w - 24) / TOOLS.length;
  TOOLS.forEach((t, idx) => {
    const bx = x + 12 + idx * bw;
    const by = y + 42;
    const active = ui.tool === t.id;
    ctx.fillStyle = active ? '#ffd94d' : 'rgba(255,255,255,0.1)';
    ctx.strokeStyle = active ? '#fff3c4' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = active ? 3 : 1;
    ctx.beginPath();
    ctx.roundRect(bx + 2, by, bw - 4, 44, 7);
    ctx.fill();
    ctx.stroke();
    const cx = bx + bw / 2;
    if (t.id === 'water') {
      ctx.fillStyle = '#29b6f6';
      ctx.fillRect(cx - 11, by + 8, 22, 15);
      ctx.fillRect(cx + 9, by + 13, 12, 5);
    } else if (t.id === 'plant') {
      ctx.fillStyle = '#a1887f';
      ctx.fillRect(cx - 10, by + 9, 20, 14);
      ctx.fillStyle = '#ffe9b0';
      ctx.fillRect(cx - 6, by + 5, 12, 5);
    } else if (t.id === 'harvest') {
      ctx.fillStyle = '#8d6e63';
      ctx.fillRect(cx - 12, by + 11, 24, 12);
      ctx.fillStyle = '#ff6b4a';
      ctx.fillRect(cx - 8, by + 6, 7, 7);
      ctx.fillStyle = '#ffd94d';
      ctx.fillRect(cx + 2, by + 6, 7, 7);
    } else if (t.id === 'fertilize') {
      ctx.fillStyle = '#7cb342';
      ctx.fillRect(cx - 10, by + 8, 20, 15);
      text(ctx, `${state.fertilizer}`, cx, by + 16, 13, '#fff7e8', 'center', '900');
    } else {
      ctx.strokeStyle = '#b0bec5';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 6, by + 5);
      ctx.lineTo(cx + 6, by + 20);
      ctx.stroke();
      ctx.fillStyle = '#b0bec5';
      ctx.fillRect(cx + 3, by + 18, 11, 5);
    }
    text(ctx, t.name, cx, by + 35, 11, active ? '#4a2f1a' : '#fff7e8', 'center', '900');
    text(ctx, t.key, bx + 10, by + 9, 11, active ? '#4a2f1a' : '#cfc4e8', 'center', '900');
    ui.buttons.push({ id: `tool-${t.id}`, x: bx + 2, y: by, w: bw - 4, h: 44 });
  });
  text(ctx, 'Keys 1-5 tools · R refill · B buy seed · SPACE end day', x + w / 2, y + 95, 11, '#cfc4e8', 'center', '700');
}

/**
 * The bed inspector + tonight strip under the beds: numeric soil, fertility,
 * ripe-in, season fit for the selected bed, and tonight's drying numbers.
 */
export function drawBedInspector(ctx, state, ui) {
  const report = bedReport(state, ui.cursorBed);
  panel(ctx, 8, 554, 862, 86, 'rgba(38,24,52,0.95)');
  if (report.crop) {
    text(ctx, `BED ${report.index + 1} · ${report.crop.name} — ${report.stage}${report.ripeIn === 0 ? ' · RIPE!' : ` · ripe in ${report.ripeIn}d`}`, 20, 572, 17, '#fff7e8', 'left', '900');
    if (report.inSeason) tag(ctx, 'IN SEASON x1.5', 430, 572, '#2e7d32');
    if (report.thirsty) tag(ctx, 'THIRSTY — water me', 560, 572, '#0288d1');
    if (report.pest) tag(ctx, 'PEST — hoe me', 720, 572, '#b71c1c');
    meterBar(ctx, 20, 586, 200, 15, report.soil / 100, '#29b6f6', `Soil ${report.soil}%`);
    meterBar(ctx, 232, 586, 200, 15, report.fertility / 100, '#7cb342', `Fertility ${report.fertility}%`);
    const fit = report.ripeIn === 0 ? 'Harvest now for the basket.' : report.finishesThisSeason ? `Finishes this season (${report.daysLeft}d left).` : `Ripens next season (${report.daysLeft}d left).`;
    text(ctx, fit, 444, 594, 13, '#cfc4e8', 'left', '700');
    text(ctx, `Sells ${seasonalPrice(state, 'crop', report.crop.id)}c · thirst ${'●'.repeat(report.crop.water)}${'○'.repeat(3 - report.crop.water)}`, 20, 618, 13, '#ffe9b0', 'left', '700');
  } else {
    text(ctx, `BED ${report.index + 1} · EMPTY — plant ${cropById(ui.selectedSeed)?.name ?? ''} here`, 20, 572, 17, '#fff7e8', 'left', '900');
    meterBar(ctx, 20, 586, 200, 15, report.soil / 100, '#29b6f6', `Soil ${report.soil}%`);
    meterBar(ctx, 232, 586, 200, 15, report.fertility / 100, '#7cb342', `Fertility ${report.fertility}%`);
    const hint = plantingHint(state, ui.selectedSeed);
    text(ctx, hint ? `${hint.tag} · sells ${seasonalPrice(state, 'crop', ui.selectedSeed)}c` : '', 444, 594, 13, '#cfc4e8', 'left', '700');
    text(ctx, 'Fallow soil recovers overnight.', 20, 618, 13, '#ffe9b0', 'left', '700');
  }
  text(ctx, soilForecast(state.weather), 858, 618, 13, '#bfe3ff', 'right', '800');
  const goal = seasonGoalProgress(state);
  meterBar(ctx, 250, 611, 290, 15, goal.fraction, goal.met ? '#aed581' : '#ffb36b', `${SEASONS[state.season].name} goal ${goal.earned}/${goal.goal}c`);
}

/** Bottom bar: mode buttons, message, energy, END DAY. */
export function drawBottomBar(ctx, state, ui) {
  panel(ctx, 8, 648, VIEW_W - 16, 64, 'rgba(38,24,52,0.95)');
  const modes = [['market', 'MARKET · M'], ['craft', 'CRAFTS · C'], ['progress', 'PROGRESS · P'], ['help', 'HELP · H']];
  modes.forEach(([mode, label], idx) => {
    button(ctx, ui, `mode-${mode}`, 20 + idx * 138, 658, 128, 44, label, { fill: ui.mode === mode ? '#8e24aa' : '#4a2f5e', size: 15 });
  });
  text(ctx, ui.message, 580, 672, 16, '#fff7e8', 'left', '700');
  text(ctx, `Energy ${state.energy}/${state.energyMax}`, 580, 694, 14, '#aed581', 'left', '800');
  const pips = Math.min(13, Math.ceil(state.energy / 2));
  for (let i = 0; i < pips; i += 1) {
    ctx.fillStyle = '#aed581';
    ctx.fillRect(700 + i * 11, 688, 8, 10);
  }
  button(ctx, ui, 'endday', 1052, 656, 204, 48, 'END DAY →', { fill: '#f9a825', color: '#3e2723', size: 20, ring: '#ffe082' });
}

/** Overnight toast strip under the beds: "3 ripened · 2 grew" after END DAY. */
export function drawToast(ctx, ui) {
  if (!ui.toast) return;
  const alpha = Math.max(0, Math.min(1, ui.toast.t / 0.3, (ui.toast.life - ui.toast.t) / 0.5));
  ctx.globalAlpha = alpha;
  panel(ctx, 8, 522, 862, 26, 'rgba(24,14,36,0.95)', '#ffd94d');
  text(ctx, ui.toast.str, 439, 536, 15, '#ffd94d', 'center', '900');
  ctx.globalAlpha = 1;
}

/** Evening market panel: three order cards + dialogue / critic reveal. */
export function drawMarketPanel(ctx, state, ui) {
  panel(ctx, 24, 116, 700, 426, 'rgba(34,20,50,0.97)');
  text(ctx, 'EVENING MARKET', 374, 142, 26, '#ffd94d', 'center', '900');
  text(ctx, 'Serve today\u2019s orders before dark. One regular may be the hidden critic…', 374, 164, 13, '#cfc4e8', 'center', '700');
  const orders = marketOrders(state);
  orders.forEach((order, idx) => {
    const customer = customerById(order.custId);
    const cx = 44 + idx * 228;
    const cy = 176;
    const selected = ui.marketSlot === idx;
    ctx.fillStyle = selected ? 'rgba(255,217,77,0.14)' : 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = selected ? '#ffd94d' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 2.5 : 1;
    ctx.beginPath();
    ctx.roundRect(cx, cy, 216, 236, 10);
    ctx.fill();
    ctx.stroke();
    drawPortrait(ctx, customer, cx + 108, cy + 48, 1.3);
    text(ctx, customer.name, cx + 108, cy + 94, 18, '#fff7e8', 'center', '900');
    text(ctx, customer.role, cx + 108, cy + 112, 12, '#ffb7d5', 'center', '700');
    hearts(ctx, cx + 76, cy + 128, state.friendship[order.custId] ?? 0);
    if (order.served) {
      text(ctx, 'SERVED ✓', cx + 108, cy + 160, 18, '#aed581', 'center', '900');
      text(ctx, 'Thank you, gardener!', cx + 108, cy + 184, 13, '#cfc4e8', 'center', '700');
    } else {
      text(ctx, `Wants ${order.wantLabel}`, cx + 108, cy + 154, 14, '#ffe9b0', 'center', '800');
      text(ctx, `Pays ${order.pays}c · have ${order.have}`, cx + 108, cy + 172, 13, order.have >= order.want.qty ? '#aed581' : '#ff8a65', 'center', '800');
      if (order.inSeason) tag(ctx, 'IN SEASON x1.5', cx + 108, cy + 188, '#2e7d32', '#fff7e8', 'center', 10);
      button(ctx, ui, `serve-${idx}`, cx + 48, cy + 198, 120, 30, 'SERVE', { fill: '#2e7d32', size: 15, disabled: order.have < order.want.qty });
    }
    ui.buttons.push({ id: `slot-${idx}`, x: cx, y: cy, w: 216, h: 90 });
  });
  panel(ctx, 44, 424, 660, 76, 'rgba(255,255,255,0.07)', 'rgba(255,255,255,0.25)');
  if (ui.criticReveal) {
    text(ctx, `★ THE CRITIC WAS HERE — ${ui.criticReveal.stars} STARS · +${ui.criticReveal.bonus}c ★`, 374, 444, 18, '#ffd94d', 'center', '900');
    text(ctx, ui.criticReveal.verdict, 374, 468, 14, '#fff7e8', 'center', '700');
    text(ctx, 'Variety, crafts and hybrids impress the critic.', 374, 488, 12, '#cfc4e8', 'center', '700');
  } else {
    const slot = state.customersToday[ui.marketSlot];
    const customer = slot ? customerById(slot.custId) : null;
    if (customer) {
      text(ctx, `${customer.name}:`, 64, 444, 14, '#ffb7d5', 'left', '900');
      const line = ui.lastServe && ui.lastServe.slotIndex === ui.marketSlot ? ui.lastServe.line : storyLine(customer, state.friendship[slot.custId] ?? 0);
      text(ctx, `“${line}”`, 64, 468, 15, '#fff7e8', 'left', '700');
      text(ctx, ui.lastServe && ui.lastServe.slotIndex === ui.marketSlot ? `Paid ${ui.lastServe.paid}c (tip ${ui.lastServe.tip}c).` : 'Serve favourites to grow friendship and unlock their stories.', 64, 488, 12, '#cfc4e8', 'left', '700');
    }
  }
  button(ctx, ui, 'close', 616, 506, 96, 30, 'CLOSE', { size: 13 });
}

/** Crafts panel: 12 recipes with seasonal prices. */
export function drawCraftPanel(ctx, state, ui) {
  panel(ctx, 24, 116, 700, 426, 'rgba(34,20,50,0.97)');
  text(ctx, 'CRAFTS — HARVEST INTO GOLD', 374, 142, 24, '#ffd94d', 'center', '900');
  text(ctx, 'Regulars pay more for crafts. In-season crafts earn the x1.5 bonus too.', 374, 164, 13, '#cfc4e8', 'center', '700');
  CRAFTS.forEach((craft, idx) => {
    const cx = 44 + (idx % 3) * 228;
    const cy = 176 + Math.floor(idx / 3) * 86;
    const canMake = craftableCount(state, craft);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.roundRect(cx, cy, 216, 78, 10);
    ctx.fill();
    ctx.stroke();
    text(ctx, craft.name, cx + 108, cy + 15, 15, '#fff7e8', 'center', '900');
    const needs = Object.entries(craft.needs).map(([id, q]) => `${q}x ${cropById(id)?.short ?? id}`).join(' + ');
    text(ctx, needs, cx + 108, cy + 33, 12, '#ffe9b0', 'center', '700');
    text(ctx, `Sells ${seasonalPrice(state, 'craft', craft.id)}c · owned ${state.goods[craft.id] ?? 0}`, cx + 108, cy + 49, 12, '#cfc4e8', 'center', '700');
    button(ctx, ui, `craft-${craft.id}`, cx + 58, cy + 57, 100, 18, canMake > 0 ? 'MAKE' : 'NEED MORE', { fill: '#6a1b9a', size: 11, disabled: canMake < 1 || state.energy < 1 });
  });
  button(ctx, ui, 'close', 616, 126, 96, 30, 'CLOSE', { size: 13 });
}

/** Progress panel: season goals, hybrid collection, regulars, tool shop. */
export function drawProgressPanel(ctx, state, ui) {
  panel(ctx, 24, 116, 700, 426, 'rgba(34,20,50,0.97)');
  text(ctx, 'PROGRESS & COLLECTION', 374, 142, 25, '#ffd94d', 'center', '900');
  text(ctx, 'SEASON GOALS (400c each)', 48, 168, 15, '#ffb7d5', 'left', '900');
  SEASONS.forEach((season, s) => {
    const ry = 182 + s * 25;
    text(ctx, season.name, 48, ry + 8, 14, '#fff7e8', 'left', '800');
    meterBar(ctx, 128, ry, 170, 15, Math.min(1, state.seasonEarned[s] / SEASON_GOAL), state.seasonEarned[s] >= SEASON_GOAL ? '#aed581' : '#ffb36b', `${state.seasonEarned[s]}/${SEASON_GOAL}c`);
    if (state.seasonEarned[s] >= SEASON_GOAL) text(ctx, '★', 306, ry + 8, 16, '#ffd94d', 'left', '900');
  });
  text(ctx, 'SECRET HYBRIDS', 360, 168, 15, '#ffb7d5', 'left', '900');
  ALL_CROPS.filter((c) => c.parents).forEach((hybrid, idx) => {
    const cx = 360 + (idx % 3) * 118;
    const cy = 180 + Math.floor(idx / 3) * 54;
    const found = state.hybridsFound.includes(hybrid.id);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.roundRect(cx, cy, 108, 50, 8);
    ctx.fill();
    if (found) {
      drawCropIcon(ctx, hybrid, cx + 54, cy + 19, 1);
      text(ctx, hybrid.short, cx + 54, cy + 39, 11, '#ffe9b0', 'center', '900');
    } else {
      text(ctx, '?', cx + 54, cy + 19, 20, '#9a93ad', 'center', '900');
      text(ctx, hybrid.parents.map((p) => cropById(p)?.short).join('+'), cx + 54, cy + 39, 9, '#9a93ad', 'center', '800');
    }
  });
  text(ctx, 'Parents side by side, feed one, both ripe.', 360, 298, 11, '#cfc4e8', 'left', '700');
  text(ctx, 'REGULARS', 48, 296, 15, '#ffb7d5', 'left', '900');
  ['sari', 'darto', 'wulan', 'bimo', 'ratna', 'laras'].forEach((id, idx) => {
    const customer = customerById(id);
    const ry = 310 + idx * 22;
    text(ctx, customer.name, 48, ry + 6, 13, '#fff7e8', 'left', '800');
    hearts(ctx, 168, ry + 6, state.friendship[id] ?? 0);
  });
  text(ctx, 'TOOL SHOP', 360, 320, 15, '#ffb7d5', 'left', '900');
  UPGRADES.forEach((up, idx) => {
    const ry = 332 + idx * 34;
    const avail = upgradeAvailable(state, up.id);
    text(ctx, `${up.name} — ${up.blurb}`, 360, ry + 10, 12, '#fff7e8', 'left', '700');
    button(ctx, ui, `buy-${up.id}`, 616, ry, 92, 25, avail ? `${up.cost}c` : 'OWNED', { fill: '#2e7d32', size: 12, disabled: !avail || state.coins < up.cost });
  });
  text(ctx, 'Fertiliser bag — feeds a bed, wakes hybrids', 360, 478, 12, '#fff7e8', 'left', '700');
  button(ctx, ui, 'buyfert', 616, 468, 92, 25, '8c', { fill: '#2e7d32', size: 12, disabled: state.coins < 8 });
  text(ctx, 'GARDEN LOG', 48, 452, 15, '#ffb7d5', 'left', '900');
  state.log.slice(-4).forEach((line, idx) => {
    text(ctx, line.length > 48 ? `${line.slice(0, 48)}…` : line, 48, 470 + idx * 17, 11, '#cfc4e8', 'left', '700');
  });
  button(ctx, ui, 'close', 616, 506, 96, 30, 'CLOSE', { size: 13 });
}

/** Year-complete summary: stars, medals, season grades, endless next year. */
export function drawSummaryPanel(ctx, state, ui) {
  panel(ctx, 24, 116, 700, 426, 'rgba(34,20,50,0.97)');
  const sum = state.summary;
  text(ctx, `YEAR ${state.year} COMPLETE`, 374, 150, 32, '#ffd94d', 'center', '900');
  if (sum) {
    text(ctx, `${'★'.repeat(sum.stars)}${'☆'.repeat(5 - sum.stars)}`, 374, 190, 40, '#ffd94d', 'center', '900');
    text(ctx, `SCORE ${sum.score}`, 374, 226, 23, '#fff7e8', 'center', '900');
    const rows = [
      ['Coins earned', `${sum.earned}c`],
      ['Customers served', `${sum.served}`],
      ['Crops harvested', `${sum.harvested}`],
      ['Crafts made', `${sum.crafted}`],
      ['Hybrids found', `${sum.hybrids}/6`],
      ['Critic stars', `${sum.criticStars}`],
    ];
    rows.forEach(([label, value], idx) => {
      const ry = 254 + idx * 25;
      text(ctx, label, 170, ry, 16, '#cfc4e8', 'left', '700');
      text(ctx, value, 578, ry, 16, '#ffe9b0', 'right', '900');
    });
    text(ctx, 'Season grades:', 170, 414, 14, '#ffb7d5', 'left', '900');
    SEASONS.forEach((season, s) => {
      text(ctx, `${season.name} ${sum.seasonGrades[s] ? '★' : '☆'}`, 282 + s * 106, 414, 13, sum.seasonGrades[s] ? '#aed581' : '#9a93ad', 'left', '800');
    });
    text(ctx, sum.medals.length > 0 ? `Medals: ${sum.medals.join(' · ')}` : 'No medals yet — serve more regulars, hunt hybrids!', 374, 442, 14, '#fff7e8', 'center', '800');
    text(ctx, `Overnight: ${state.lastNight.ripened} ripened · ${state.lastNight.grew} grew on the last night.`, 374, 464, 13, '#bfe3ff', 'center', '700');
  }
  button(ctx, ui, 'continue-year', 224, 484, 300, 46, `START YEAR ${state.year + 1} →`, { fill: '#f9a825', color: '#3e2723', size: 19, ring: '#ffe082' });
}

/** How to garden, in the game's own numbers. */
export function drawHelpPanel(ctx, state, ui) {
  panel(ctx, 24, 116, 700, 426, 'rgba(34,20,50,0.97)');
  text(ctx, 'HOW TO GARDEN', 374, 142, 26, '#ffd94d', 'center', '900');
  const lines = [
    '1 · Pick a tool (keys 1-5), click a hero bed to work it.',
    'Every bed prints its stage + ripe-in days + Soil % / Fertility %.',
    'PLANT seeds, WATER thirsty beds (+55 soil), HARVEST when RIPE!',
    'FEED (+25 fertility) grows faster and wakes hybrids. HOE pests.',
    '2 · END DAY: crops grow on wet, fertile soil. Rain soaks every bed.',
    'Tonight\u2019s line under the beds tells you exactly how soil dries.',
    '3 · TODAY\u2019S ORDERS: plant for the regulars, or for the season —',
    'in-season produce sells x1.5. That choice is the game.',
    '4 · MARKET (M): serve 3 regulars a day; favourites grow friendship.',
    'One customer in four days is secretly the CRITIC: variety + crafts',
    '+ hybrids earn stars and bonus coins.',
    '5 · CRAFTS (C) turn harvest into jams and bouquets worth more.',
    '6 · SECRET HYBRIDS: parents side by side, feed one, both ripe.',
    '7 · Earn 400c each season for its star. Year ends day 28 — endless after.',
  ];
  lines.forEach((line, idx) => {
    text(ctx, line, 64, 172 + idx * 24, 15, '#fff7e8', 'left', '700');
  });
  button(ctx, ui, 'close', 324, 502, 100, 32, 'CLOSE', { size: 13 });
}
