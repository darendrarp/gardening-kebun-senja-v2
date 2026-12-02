// KEBUN SENJA v2 — shared canvas UI kit: view size, tools, panels, text,
// buttons, crop icons and customer portraits. The bed and HUD renderers
// build on these so every panel speaks the same sunset language.

/** Logical canvas size; the page scales it to the window. */
export const VIEW_W = 1280;
export const VIEW_H = 720;

/** Tools in hotkey order; `hand` is what the gardener visibly holds. */
export const TOOLS = [
  { id: 'water', name: 'WATER', hand: 'WATERING CAN', key: '1' },
  { id: 'plant', name: 'PLANT', hand: 'SEED POUCH', key: '2' },
  { id: 'harvest', name: 'HARVEST', hand: 'BASKET', key: '3' },
  { id: 'fertilize', name: 'FEED', hand: 'FERTILISER', key: '4' },
  { id: 'hoe', name: 'HOE', hand: 'HOE', key: '5' },
];

/** Fresh UI state. v2 boots straight into play: no title banner, ever. */
export function createUi() {
  return {
    mode: 'play',
    tool: 'water',
    selectedSeed: 'tomato',
    cursorBed: 7,
    hoverBed: null,
    mouse: { x: 640, y: 360, inside: false },
    message: 'Plant, water, harvest — sell at dusk.',
    toast: null,
    marketSlot: 0,
    criticReveal: null,
    lastServe: null,
    particles: [],
    floaters: [],
    buttons: [],
    time: 0,
    sound: true,
  };
}

/** Blend two hex colours; soil darkens as moisture rises. */
export function lerpColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const mix = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${mix[0]},${mix[1]},${mix[2]})`;
}

/** A rounded sunset panel. */
export function panel(ctx, x, y, w, h, fill = 'rgba(38,24,52,0.94)', border = '#ffb36b') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

/** One line of UI text. */
export function text(ctx, str, x, y, size, color = '#fff7e8', align = 'left', weight = '700') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** A clickable button; registers itself in ui.buttons for input. */
export function button(ctx, ui, id, x, y, w, h, label, opts = {}) {
  const { fill = '#4a2f5e', color = '#fff7e8', size = 16, ring = null, disabled = false } = opts;
  ctx.fillStyle = disabled ? '#3a3348' : fill;
  ctx.strokeStyle = ring ?? '#ffb36b';
  ctx.lineWidth = ring ? 3 : 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, size, disabled ? '#9a93ad' : color, 'center');
  if (!disabled) ui.buttons.push({ id, x, y, w, h });
}

/** A small tag chip (THIRSTY, IN SEASON x1.5, RIPE!) with a filled pill. */
export function tag(ctx, label, x, y, fill, color = '#fff7e8', align = 'left', size = 11) {
  ctx.font = `800 ${size}px "Segoe UI", system-ui, sans-serif`;
  const w = ctx.measureText(label).width + 12;
  const bx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(bx, y - size / 2 - 4, w, size + 8, 6);
  ctx.fill();
  text(ctx, label, bx + w / 2, y + 1, size, color, 'center', '800');
  return w;
}

/** A numeric meter bar: track, fill, and the % printed on it. */
export function meterBar(ctx, x, y, w, h, fraction, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(0, Math.min(1, fraction)) * w;
  if (fw > 2) {
    ctx.beginPath();
    ctx.roundRect(x, y, fw, h, 4);
    ctx.fill();
  }
  text(ctx, label, x + w / 2, y + h / 2 + 1, Math.max(10, h - 3), '#fff7e8', 'center', '800');
}

/** A crop's pocket portrait: fruit dots on leaves, readable at any size. */
export function drawCropIcon(ctx, crop, cx, cy, scale = 1) {
  const s = scale;
  ctx.fillStyle = crop.leaf;
  ctx.fillRect(cx - 9 * s, cy - 2 * s, 18 * s, 7 * s);
  ctx.fillRect(cx - 6 * s, cy - 7 * s, 12 * s, 6 * s);
  ctx.fillStyle = crop.fruit;
  ctx.beginPath();
  ctx.arc(cx - 5 * s, cy - 4 * s, 3.4 * s, 0, Math.PI * 2);
  ctx.arc(cx + 5 * s, cy - 5 * s, 3.4 * s, 0, Math.PI * 2);
  ctx.arc(cx, cy - 9 * s, 3.8 * s, 0, Math.PI * 2);
  ctx.fill();
}

/** Five friendship hearts. */
export function hearts(ctx, x, y, filled) {
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i < filled ? '#ec407a' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(x + i * 16, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A customer's portrait for order cards and the market panel. */
export function drawPortrait(ctx, customer, cx, cy, scale = 1) {
  const s = scale;
  ctx.fillStyle = customer.cloth;
  ctx.fillRect(cx - 16 * s, cy + 8 * s, 32 * s, 20 * s);
  ctx.fillStyle = customer.skin;
  ctx.beginPath();
  ctx.arc(cx, cy, 13 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = customer.hat;
  ctx.fillRect(cx - 15 * s, cy - 13 * s, 30 * s, 5 * s);
  ctx.fillRect(cx - 9 * s, cy - 20 * s, 18 * s, 8 * s);
  ctx.fillStyle = '#263238';
  ctx.fillRect(cx - 6 * s, cy - 2 * s, 3 * s, 3 * s);
  ctx.fillRect(cx + 3 * s, cy - 2 * s, 3 * s, 3 * s);
  ctx.fillRect(cx - 4 * s, cy + 5 * s, 8 * s, 2 * s);
}

/** Particles (water droplets) and floating pop text (+55 soil, +3 TOMATO). */
export function drawParticles(ctx, ui) {
  for (const p of ui.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillRect(p.x, p.y + p.t * p.vy, 3, 7);
  }
  ctx.globalAlpha = 1;
  for (const f of ui.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    text(ctx, f.str, f.x, f.y - f.t * 34, 20, f.color, 'center', '900');
  }
  ctx.globalAlpha = 1;
}
