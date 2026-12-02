// KEBUN SENJA v2 — keyboard and mouse input. Clicks hit HUD buttons first,
// then hero beds; keys drive tools, seeds, panels and the end of the day.
import { BED_COLS, BED_ROWS } from './engine.js';
import { VIEW_W, VIEW_H } from './render-ui.js';
import { pickBed } from './render-beds.js';

/** Action names the input layer emits; main.js maps them to engine calls. */
export const ACT = {
  BUTTON: 'button',
  BED: 'bed',
  TOOL: 'tool',
  SEED_CYCLE: 'seed-cycle',
  CURSOR: 'cursor',
  APPLY: 'apply',
  END_DAY: 'end-day',
  MODE: 'mode',
  REFILL: 'refill',
  BUY_SEED: 'buy-seed',
  CLOSE: 'close',
};

const TOOL_KEYS = { 1: 'water', 2: 'plant', 3: 'harvest', 4: 'fertilize', 5: 'hoe' };

/** Attach listeners. `emit(action, payload)` handles every action. */
export function createInput(canvas, ui, emit) {
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((event.clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    ui.mouse.x = p.x;
    ui.mouse.y = p.y;
    ui.mouse.inside = true;
    ui.hoverBed = pickBed(p.x, p.y);
  });
  canvas.addEventListener('pointerleave', () => {
    ui.mouse.inside = false;
    ui.hoverBed = null;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    ui.mouse.x = p.x;
    ui.mouse.y = p.y;
    for (let i = ui.buttons.length - 1; i >= 0; i -= 1) {
      const b = ui.buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        emit(ACT.BUTTON, b.id);
        return;
      }
    }
    const bed = pickBed(p.x, p.y);
    if (bed !== null) emit(ACT.BED, bed);
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (TOOL_KEYS[key]) { emit(ACT.TOOL, TOOL_KEYS[key]); return; }
    if (key === 'q') emit(ACT.SEED_CYCLE, -1);
    else if (key === 'e') emit(ACT.SEED_CYCLE, 1);
    else if (key === 'arrowleft' || key === 'a') emit(ACT.CURSOR, -1);
    else if (key === 'arrowright' || key === 'd') emit(ACT.CURSOR, 1);
    else if (key === 'arrowup' || key === 'w') emit(ACT.CURSOR, -BED_COLS);
    else if (key === 'arrowdown' || key === 's') emit(ACT.CURSOR, BED_COLS);
    else if (key === 'enter') emit(ACT.APPLY);
    else if (key === ' ') { event.preventDefault(); emit(ACT.END_DAY); }
    else if (key === 'm') emit(ACT.MODE, 'market');
    else if (key === 'c') emit(ACT.MODE, 'craft');
    else if (key === 'p') emit(ACT.MODE, 'progress');
    else if (key === 'h') emit(ACT.MODE, 'help');
    else if (key === 'r') emit(ACT.REFILL);
    else if (key === 'b') emit(ACT.BUY_SEED);
    else if (key === 'escape') emit(ACT.CLOSE);
  });

  return {
    /** Move the keyboard cursor by a bed delta, clamped to the grid. */
    moveCursor(delta) {
      const total = BED_COLS * BED_ROWS;
      ui.cursorBed = Math.min(total - 1, Math.max(0, ui.cursorBed + delta));
    },
  };
}
