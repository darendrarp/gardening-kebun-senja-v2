// KEBUN SENJA v2 — the hero beds. Big square beds are the game's face: each
// one prints its crop name, growth stage (Seed/Sprout/Leafy/Flower/Ripe),
// ripe-in days, numeric soil and fertility bars, and THIRSTY / RIPE! /
// IN SEASON tags. Crop silhouettes differ by family at every stage, and the
// gardener stands large beside the cursor bed, watering can in hand.
import { cropById, stageOf } from './crops.js';
import { BED_COLS, BED_ROWS, bedReport } from './engine.js';
import { lerpColor, meterBar, tag, text } from './render-ui.js';

/** Hero-bed geometry: 6 x 4 large square beds filling the garden area. */
export const BED_W = 136;
export const BED_H = 96;
const BED_GAP = 6;
const GRID_X = 14;
const GRID_Y = 116;

/** Screen rectangle of a bed. */
export function bedRect(index) {
  const col = index % BED_COLS;
  const row = Math.floor(index / BED_COLS);
  return { x: GRID_X + col * (BED_W + BED_GAP), y: GRID_Y + row * (BED_H + BED_GAP), w: BED_W, h: BED_H };
}

/** Screen centre of a bed (particles and floaters anchor here). */
export function bedCenter(index) {
  const r = bedRect(index);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

/** Which bed a screen point falls in, or null. */
export function pickBed(px, py) {
  for (let i = 0; i < BED_COLS * BED_ROWS; i += 1) {
    const r = bedRect(i);
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
  }
  return null;
}

function ellipse(ctx, cx, cy, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function circle(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * One crop's silhouette at one stage. Seed: mound + pale seeds. Sprout: two
 * leaves. Leafy: family-shaped bush. Flower: bush + blossoms. Ripe: the
 * family's fruit, big and unmistakable (round tomatoes, grape clusters,
 * ground gourds, carrot shoulders, sunflower heads, corn cobs...).
 */
export function drawCropSilhouette(ctx, crop, stage, cx, baseY, t, index) {
  const bob = Math.sin(t * 2 + index * 1.7) * 1.2;
  if (stage === 0) {
    ctx.fillStyle = '#8a6844';
    ellipse(ctx, cx, baseY - 3, 26, 9);
    ctx.fillStyle = '#ffe9b0';
    for (const dx of [-14, 0, 14]) circle(ctx, cx + dx, baseY - 8, 4);
    ctx.fillStyle = crop.leaf;
    ctx.fillRect(cx - 2, baseY - 16, 4, 8);
    return;
  }
  const tall = crop.family === 'stalk' || crop.family === 'flower' || crop.family === 'vine';
  const stemH = stage === 1 ? 15 : tall ? 37 : 22;
  ctx.fillStyle = '#3e7d3a';
  ctx.fillRect(cx - 2.5, baseY - stemH + bob, 5, stemH);
  if (crop.family === 'vine') {
    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 24, baseY - 40 + bob);
    ctx.lineTo(cx + 24, baseY - 40 + bob);
    ctx.stroke();
  }
  if (stage === 1) {
    ctx.fillStyle = crop.leaf;
    ellipse(ctx, cx - 11, baseY - stemH - 4 + bob, 12, 6);
    ellipse(ctx, cx + 11, baseY - stemH - 7 + bob, 12, 6);
    return;
  }
  const bushW = stage === 2 ? 54 : 66;
  const bushH = stage === 2 ? 28 : 34;
  const bushY = baseY - stemH - bushH + 12 + bob;
  ctx.fillStyle = crop.leaf;
  ellipse(ctx, cx, bushY + bushH / 2, bushW / 2, bushH / 2);
  ellipse(ctx, cx - bushW / 4, bushY + bushH / 2 - 5, bushW / 3, bushH / 2.4);
  ellipse(ctx, cx + bushW / 4, bushY + bushH / 2 - 4, bushW / 3, bushH / 2.4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ellipse(ctx, cx - bushW / 4, bushY + 7, 10, 5);
  if (stage === 2) {
    // Leafy: small fruit-coloured buds promise what's coming.
    ctx.fillStyle = crop.fruit;
    for (const [dx, dy] of [[-14, 10], [2, 5], [16, 12]]) circle(ctx, cx + dx, bushY + dy, 3.6);
    return;
  }
  if (stage === 3) {
    // Flower: blossoms in the crop's fruit colour with pale centres.
    for (const [dx, dy] of [[-18, 9], [0, 4], [18, 10], [-8, 18], [10, 19]]) {
      ctx.fillStyle = crop.fruit;
      for (let p = 0; p < 5; p += 1) {
        const a = (p / 5) * Math.PI * 2;
        circle(ctx, cx + dx + Math.cos(a) * 4.5, bushY + dy + Math.sin(a) * 4.5, 3.4);
      }
      ctx.fillStyle = '#fff7e8';
      circle(ctx, cx + dx, bushY + dy, 2.4);
    }
    if (crop.family === 'flower') {
      ctx.fillStyle = crop.fruit;
      circle(ctx, cx, bushY - 10, 10);
      ctx.fillStyle = '#6d4c2f';
      circle(ctx, cx, bushY - 10, 4.5);
    }
    return;
  }
  // Ripe: the family's fruit, big.
  ctx.fillStyle = crop.fruit;
  if (crop.family === 'flower') {
    circle(ctx, cx, bushY - 14, 17);
    ctx.fillStyle = '#6d4c2f';
    circle(ctx, cx, bushY - 14, 8);
  } else if (crop.family === 'stalk') {
    ctx.fillRect(cx - 7, bushY, 14, 30);
    ctx.fillStyle = '#fff59d';
    ctx.fillRect(cx - 3, bushY + 4, 4, 22);
    ctx.fillStyle = crop.fruit;
    ctx.fillRect(cx + 12, bushY + 8, 10, 22);
  } else if (crop.family === 'vine') {
    for (const [dx, dy] of [[-14, 6], [0, 10], [14, 6], [-7, 19], [7, 19], [0, 27]]) circle(ctx, cx + dx, bushY + dy, 6.5);
  } else if (crop.family === 'gourd') {
    ellipse(ctx, cx - 16, baseY - 8, 19, 13);
    ellipse(ctx, cx + 17, baseY - 7, 15, 11);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(cx - 16, baseY - 8, 8, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (crop.family === 'root') {
    for (const dx of [-20, -7, 6, 19]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx - 6, baseY - 6);
      ctx.lineTo(cx + dx + 6, baseY - 6);
      ctx.lineTo(cx + dx, baseY + 9);
      ctx.closePath();
      ctx.fill();
    }
  } else if (crop.family === 'pepper') {
    for (const [dx, dy] of [[-19, 8], [0, 15], [19, 8]]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx - 4.5, bushY + dy);
      ctx.lineTo(cx + dx + 4.5, bushY + dy);
      ctx.lineTo(cx + dx + 1.5, bushY + dy + 17);
      ctx.closePath();
      ctx.fill();
    }
  } else if (crop.family === 'drop') {
    for (const dx of [-17, 2, 19]) ellipse(ctx, cx + dx, bushY + 20, 8, 13);
  } else if (crop.family === 'leaf') {
    ctx.fillRect(cx - 32, baseY - 16, 64, 12);
    ctx.fillRect(cx - 22, baseY - 24, 44, 9);
  } else if (crop.family === 'bulb') {
    for (const dx of [-19, -6, 7, 20]) circle(ctx, cx + dx, baseY - 6, 7);
  } else {
    // round + berry: plump fruit with a shine.
    for (const [dx, dy] of [[-19, 7], [0, 2], [19, 8], [-8, 19], [9, 20]]) circle(ctx, cx + dx, bushY + dy, 7.5);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    circle(ctx, cx - 3, bushY, 2.6);
  }
  // Ripe sparkle: growth you can see, and a harvest invitation.
  const tw = 0.5 + 0.5 * Math.sin(t * 4 + index * 2.3);
  ctx.fillStyle = `rgba(255,240,170,${0.55 + tw * 0.45})`;
  const sx = cx + 30;
  const sy = bushY - 12 + bob;
  ctx.fillRect(sx - 2, sy - 10, 4, 20);
  ctx.fillRect(sx - 10, sy - 2, 20, 4);
}

/**
 * The bed's printed label: "TOMATO · Leafy" on line one, "ripe in 2d" (or
 * RIPE!) on line two, five stage pips, and the numeric soil/fertility bars.
 */
export function drawBedLabel(ctx, report, r) {
  const plateY = r.y + r.h - 40;
  ctx.fillStyle = 'rgba(24,14,36,0.88)';
  ctx.beginPath();
  ctx.roundRect(r.x + 4, plateY, r.w - 8, 36, 6);
  ctx.fill();
  if (!report.crop) {
    text(ctx, 'EMPTY BED', r.x + r.w / 2, plateY + 10, 13, '#cfc4e8', 'center', '900');
    text(ctx, `soil ${report.soil}% · fert ${report.fertility}%`, r.x + r.w / 2, plateY + 26, 11, '#9a93ad', 'center', '700');
    return;
  }
  text(ctx, `${report.crop.short} · ${report.stage}`, r.x + r.w / 2, plateY + 9, 13, '#fff7e8', 'center', '900');
  const ripeText = report.ripeIn === 0 ? 'RIPE! harvest me' : `ripe in ${report.ripeIn}d${report.finishesThisSeason ? '' : ' (next season)'}`;
  text(ctx, ripeText, r.x + r.w / 2, plateY + 22, 11, report.ripeIn === 0 ? '#ffd94d' : '#bfe3ff', 'center', '800');
  for (let p = 0; p < 5; p += 1) {
    ctx.fillStyle = p <= report.stageIndex ? '#ffe082' : 'rgba(255,255,255,0.28)';
    circle(ctx, r.x + r.w / 2 - 24 + p * 12, plateY + 32, 2.8);
  }
  meterBar(ctx, r.x + 6, r.y + 4, 58, 13, report.soil / 100, '#29b6f6', `S ${report.soil}%`);
  meterBar(ctx, r.x + r.w - 64, r.y + 4, 58, 13, report.fertility / 100, '#7cb342', `F ${report.fertility}%`);
}

/** One hero bed: soil, silhouette, label, tags, cursor ring. */
export function drawHeroBed(ctx, state, ui, index) {
  const bed = state.beds[index];
  const r = bedRect(index);
  const report = bedReport(state, index);
  const soil = lerpColor('#d8b078', '#4a2f1c', bed.moisture / 100);
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.roundRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 10);
  ctx.fill();
  ctx.fillStyle = soil;
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.strokeStyle = '#3e2a18';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(r.x + 12, r.y + 30);
  ctx.lineTo(r.x + r.w - 12, r.y + 30);
  ctx.moveTo(r.x + 12, r.y + 44);
  ctx.lineTo(r.x + r.w - 12, r.y + 44);
  ctx.stroke();
  if (bed.fertilized) {
    ctx.fillStyle = '#ffd94d';
    for (const [dx, dy] of [[18, 24], [r.w - 22, 34], [r.w / 2, 20]]) ctx.fillRect(r.x + dx, r.y + dy, 4, 4);
  }
  if (bed.crop) {
    const crop = cropById(bed.crop);
    drawCropSilhouette(ctx, crop, stageOf(bed.growth), r.x + r.w / 2, r.y + r.h - 44, ui.time, index);
    if (report.thirsty) tag(ctx, 'THIRSTY', r.x + r.w / 2, r.y + 26, '#0288d1', '#fff7e8', 'center', 11);
    else if (report.ripeIn === 0) tag(ctx, 'RIPE!', r.x + r.w / 2, r.y + 26, '#f9a825', '#3e2723', 'center', 12);
    else if (report.inSeason) tag(ctx, 'IN SEASON x1.5', r.x + r.w / 2, r.y + 26, '#2e7d32', '#fff7e8', 'center', 10);
    if (bed.pest) tag(ctx, 'PEST!', r.x + r.w - 8, r.y + 44, '#b71c1c', '#fff7e8', 'right', 11);
  }
  drawBedLabel(ctx, report, r);
  if (index === ui.cursorBed || index === ui.hoverBed) {
    const pulse = 0.65 + 0.35 * Math.sin(ui.time * 5);
    ctx.strokeStyle = index === ui.cursorBed ? `rgba(255,235,160,${pulse})` : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 11);
    ctx.stroke();
  }
}

/** The gardener, large, standing at the cursor bed with the tool in hand. */
export function drawGardener(ctx, x, y, tool, t) {
  ctx.save();
  ctx.translate(x, y + 44);
  ctx.scale(1.55, 1.55);
  ctx.translate(-x, -(y + 44));
  const bob = Math.sin(t * 3) * 2;
  ctx.fillStyle = 'rgba(255,240,200,0.28)';
  ellipse(ctx, x + 6, y + 2, 34, 52);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ellipse(ctx, x, y + 44, 24, 7);
  ctx.fillStyle = '#37474f';
  ctx.fillRect(x - 11, y + 20 + bob, 9, 22);
  ctx.fillRect(x + 3, y + 20 + bob, 9, 22);
  ctx.fillStyle = '#14b8a6';
  ctx.fillRect(x - 14, y - 10 + bob, 28, 32);
  ctx.fillStyle = '#c68642';
  ctx.fillRect(x - 9, y - 29 + bob, 18, 19);
  ctx.fillStyle = '#f4c542';
  ctx.fillRect(x - 17, y - 33 + bob, 34, 6);
  ctx.fillRect(x - 9, y - 43 + bob, 18, 11);
  ctx.fillStyle = '#c68642';
  ctx.fillRect(x + 12, y - 4 + bob, 16, 8);
  const hx = x + 32;
  const hy = y + 3 + bob;
  if (tool === 'water') {
    ctx.fillStyle = '#29b6f6';
    ctx.fillRect(hx - 12, hy - 9, 24, 18);
    ctx.fillRect(hx + 9, hy - 3, 15, 6);
    ctx.fillStyle = '#0288d1';
    ctx.fillRect(hx - 12, hy - 14, 15, 5);
    ctx.fillStyle = 'rgba(129,212,250,0.95)';
    for (let i = 0; i < 4; i += 1) ctx.fillRect(hx + 22 + i * 4, hy + 4 + ((t * 40 + i * 9) % 16), 3, 7);
  } else if (tool === 'plant') {
    ctx.fillStyle = '#a1887f';
    ctx.fillRect(hx - 10, hy - 6, 20, 16);
    ctx.fillStyle = '#ffe9b0';
    ctx.fillRect(hx - 6, hy - 11, 12, 6);
  } else if (tool === 'harvest') {
    ctx.fillStyle = '#8d6e63';
    ctx.fillRect(hx - 13, hy - 4, 26, 15);
    ctx.fillStyle = '#ff6b4a';
    ctx.fillRect(hx - 9, hy - 11, 8, 8);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(hx + 3, hy - 11, 8, 8);
  } else if (tool === 'fertilize') {
    ctx.fillStyle = '#7cb342';
    ctx.fillRect(hx - 10, hy - 8, 20, 18);
    ctx.fillStyle = '#33691e';
    ctx.fillRect(hx - 6, hy - 3, 12, 4);
  } else {
    ctx.strokeStyle = '#8d6e63';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy - 15);
    ctx.lineTo(hx + 9, hy + 12);
    ctx.stroke();
    ctx.fillStyle = '#b0bec5';
    ctx.fillRect(hx + 6, hy + 9, 13, 6);
  }
  ctx.restore();
}

/** All 24 hero beds. The gardener is drawn later, above the HUD strips. */
export function drawGardenBeds(ctx, state, ui) {
  for (let i = 0; i < BED_COLS * BED_ROWS; i += 1) drawHeroBed(ctx, state, ui, i);
}

/** The gardener at the cursor bed, drawn above beds and strips alike. */
export function drawCursorGardener(ctx, state, ui) {
  const gc = bedRect(ui.cursorBed);
  drawGardener(ctx, gc.x + 34, gc.y + gc.h - 22, ui.tool, ui.time);
}
