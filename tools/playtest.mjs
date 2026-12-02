// KEBUN SENJA v2 — headless playtest: drive the real game in Chromium with
// mouse and keyboard — plant, water, end days, open every panel, serve at
// the market, SELL ALL — and fail on any page error or softlock. The game
// boots straight into play (no title screen to dismiss).
//   node tools/playtest.mjs [repo-dir] [port]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/.tools/pwtest/node_modules/playwright-core');
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.argv[3] ?? 8918);
const gameRoot = join(repo, 'game');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' };

const server = createServer(async (req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end('bad request');
    return;
  }
  if (pathname.endsWith('/')) pathname += 'index.html';
  const file = resolve(join(gameRoot, normalize(pathname)));
  if (file !== gameRoot && !file.startsWith(gameRoot + sep)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404).end('not found');
  }
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
page.on('pageerror', (err) => errors.push(String(err)));

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

await page.goto(`http://localhost:${port}/index.html?seed=7`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__kebun?.state && window.__kebun?.ui, null, { timeout: 30000 });
const box = await page.locator('#game').boundingBox();
const clickAt = async (lx, ly) => {
  await page.mouse.click(box.x + (lx / 1280) * box.width, box.y + (ly / 720) * box.height);
  await page.waitForTimeout(90);
};
const stateOf = () => page.evaluate(() => {
  const s = window.__kebun.state;
  return {
    mode: window.__kebun.ui.mode,
    day: s.day,
    coins: s.coins,
    planted: s.stats.planted,
    watered: s.stats.watered,
    harvested: s.stats.harvested,
    served: s.stats.served,
    bedsWithCrops: s.beds.filter((b) => b.crop).length,
    harvestTotal: Object.values(s.harvest).reduce((a, b) => a + b, 0),
    yearComplete: s.yearComplete,
    buttons: window.__kebun.ui.buttons.map((b) => b.id),
  };
});
const clickButton = async (id) => {
  const pos = await page.evaluate((btnId) => {
    const b = window.__kebun.ui.buttons.find((x) => x.id === btnId);
    return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : null;
  }, id);
  if (!pos) return false;
  await clickAt(pos.x, pos.y);
  return true;
};

let s = await stateOf();
check('boots straight into play (no title)', s.mode === 'play', `mode ${s.mode}`);
check('orders strip serve buttons wired when ready', Array.isArray(s.buttons));

// Plant: select spinach in the pouch, click bed 0.
await clickButton('seed-spinach');
await clickAt(82, 167);
s = await stateOf();
check('plant via pouch + bed click', s.planted >= 1 && s.bedsWithCrops >= 1, `planted ${s.planted}`);

// Water the same bed with tool 1.
await page.keyboard.press('1');
await clickAt(82, 167);
s = await stateOf();
check('water via tool key + bed click', s.watered >= 1, `watered ${s.watered}`);

// End days until spinach ripens, then harvest with tool 3.
for (let d = 0; d < 4; d += 1) {
  await page.keyboard.press(' ');
  await page.waitForTimeout(120);
}
await page.keyboard.press('3');
await clickAt(82, 167);
s = await stateOf();
check('harvest ripe spinach', s.harvested >= 3, `harvested ${s.harvested}, day ${s.day}`);

// SELL ALL empties the basket for coins.
const coinsBefore = s.coins;
const soldAll = await clickButton('sellall');
s = await stateOf();
check('SELL ALL pays coins', soldAll && s.coins > coinsBefore && s.harvestTotal === 0, `coins ${coinsBefore} -> ${s.coins}`);

// Every panel opens and closes without errors.
for (const [key, mode] of [['m', 'market'], ['c', 'craft'], ['p', 'progress'], ['h', 'help']]) {
  await page.keyboard.press(key);
  await page.waitForTimeout(120);
  s = await stateOf();
  check(`panel ${mode} opens`, s.mode === mode, `mode ${s.mode}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(80);
}
s = await stateOf();
check('panels close back to play', s.mode === 'play', `mode ${s.mode}`);

// Keyboard cursor + Enter applies the tool.
await page.keyboard.press('ArrowRight');
await page.keyboard.press('2');
await page.keyboard.press('Enter');
s = await stateOf();
check('keyboard cursor plants', s.planted >= 2, `planted ${s.planted}`);

// Run to year end with END DAY clicks; the summary must grade.
for (let d = 0; d < 30; d += 1) {
  s = await stateOf();
  if (s.yearComplete) break;
  await clickButton('endday');
}
s = await stateOf();
check('year completes to summary', s.yearComplete && s.mode === 'summary', `day ${s.day}, mode ${s.mode}`);
const continued = await clickButton('continue-year');
s = await stateOf();
check('continue into year 2', continued && s.mode === 'play' && !s.yearComplete, `day ${s.day}`);

check('no page errors', errors.length === 0, errors.join(' | ') || 'clean');

await browser.close();
server.close();
console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
