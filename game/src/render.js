// KEBUN SENJA v2 — frame composition: sunset sky, hero beds, HUD, panels.
// Everything is chunky canvas pixels (no images). The right-hand HUD and
// the orders strip are always on screen; panels cover only the left beds,
// leaving beds, gardener, calendar and inventories visible in every shot.
import { SEASONS } from './seasons.js';
import { VIEW_H, VIEW_W, createUi, drawParticles, text } from './render-ui.js';
import { bedCenter, drawCursorGardener, drawGardenBeds, drawGardener, pickBed } from './render-beds.js';
import {
  drawBasketPanel, drawBedInspector, drawBottomBar, drawCalendarPanel,
  drawCraftPanel, drawHelpPanel, drawMarketPanel, drawOrdersStrip,
  drawProgressPanel, drawSeedPouch, drawSummaryPanel, drawToast,
  drawToolsPanel, drawTopBar,
} from './render-hud.js';

export { VIEW_W, VIEW_H, createUi, bedCenter, pickBed };

function drawSky(ctx, season, t) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, season.sky[2]);
  grad.addColorStop(0.45, season.sky[1]);
  grad.addColorStop(0.72, season.sky[0]);
  grad.addColorStop(1, '#3a2b4f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const sunGrad = ctx.createRadialGradient(830, 120, 8, 830, 120, 110);
  sunGrad.addColorStop(0, 'rgba(255,236,170,0.9)');
  sunGrad.addColorStop(0.35, 'rgba(255,180,90,0.45)');
  sunGrad.addColorStop(1, 'rgba(255,140,80,0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(710, 10, 240, 230);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(830, 120, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = season.grass;
  ctx.fillRect(0, 540, VIEW_W, VIEW_H - 540);
  ctx.fillStyle = 'rgba(0,0,0,0.1)';
  ctx.fillRect(0, 540, VIEW_W, 10);
  // String lights over the garden.
  ctx.strokeStyle = 'rgba(60,40,30,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 112);
  ctx.quadraticCurveTo(440, 122, 860, 110);
  ctx.stroke();
  for (let i = 0; i <= 14; i += 1) {
    const u = i / 14;
    const glow = 0.65 + 0.35 * Math.sin(t * 3 + i * 1.3);
    ctx.fillStyle = `rgba(255,220,130,${glow})`;
    ctx.beginPath();
    ctx.arc(20 + u * 840, 114 + Math.sin(u * Math.PI) * 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draw the whole frame and rebuild ui.buttons. Play mode shows the hero
 * beds full-screen (the cover shot); panels slide over the left beds while
 * the gardener, right beds and full HUD stay visible.
 */
export function draw(ctx, state, ui) {
  ui.buttons = [];
  drawSky(ctx, SEASONS[state.season], ui.time);
  drawGardenBeds(ctx, state, ui);
  drawParticles(ctx, ui);
  if (ui.mode === 'market') drawMarketPanel(ctx, state, ui);
  if (ui.mode === 'craft') drawCraftPanel(ctx, state, ui);
  if (ui.mode === 'progress') drawProgressPanel(ctx, state, ui);
  if (ui.mode === 'summary') drawSummaryPanel(ctx, state, ui);
  if (ui.mode === 'help') drawHelpPanel(ctx, state, ui);
  drawTopBar(ctx, state);
  drawOrdersStrip(ctx, state, ui);
  drawCalendarPanel(ctx, state);
  drawSeedPouch(ctx, state, ui);
  drawBasketPanel(ctx, state, ui);
  drawToolsPanel(ctx, state, ui);
  drawBedInspector(ctx, state, ui);
  if (ui.mode === 'play') drawCursorGardener(ctx, state, ui);
  else drawGardener(ctx, 792, 492, ui.tool, ui.time);
  drawBottomBar(ctx, state, ui);
  drawToast(ctx, ui);
  if (ui.mouse.inside && ui.mode === 'play') {
    const bed = pickBed(ui.mouse.x, ui.mouse.y);
    if (bed !== null) {
      ctx.fillStyle = 'rgba(255,240,170,0.9)';
      ctx.beginPath();
      ctx.arc(ui.mouse.x + 14, ui.mouse.y - 10, 9, 0, Math.PI * 2);
      ctx.fill();
      text(ctx, ui.tool.toUpperCase(), ui.mouse.x + 14, ui.mouse.y - 10, 7, '#4a2f1a', 'center', '900');
    }
  }
}

/** Create the renderer bound to a canvas (1280x720 logical pixels). */
export function createRenderer(canvas) {
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return {
    draw(state, ui) {
      draw(ctx, state, ui);
    },
  };
}
