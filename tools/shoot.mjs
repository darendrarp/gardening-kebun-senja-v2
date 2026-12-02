// KEBUN SENJA v2 — tools/shoot.mjs
// Take the entry's screenshots with headless Chromium (playwright-core from
// the workspace tooling dir). Serves game/ locally, opens each ?shot= scene,
// waits for __shotReady, captures the canvas as JPEG q82. Screenshots are
// real renders of the game's own code, never edited.
//
//   node tools/shoot.mjs [repo-dir] [port]
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/makefun/.tools/pwtest/node_modules/playwright-core');
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import { extname, join, resolve, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url)));
const port = Number(process.argv[3] ?? 8917);
const gameRoot = join(repo, 'game');
const shots = JSON.parse(await readFile(join(repo, 'shots.json'), 'utf8'));
await mkdir(join(repo, 'screenshots'), { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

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
  let data;
  try {
    data = await readFile(file);
  } catch {
    res.writeHead(404).end('not found');
    return;
  }
  res.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream' });
  res.end(data);
});
await new Promise((r) => server.listen(port, '127.0.0.1', r));

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (msg) => { if (msg.type() === 'error') console.log('PAGE ERROR:', msg.text()); });
page.on('pageerror', (err) => console.log('PAGE EXCEPTION:', String(err)));

for (const shot of shots) {
  const url = `http://localhost:${port}/index.html?shot=${shot.scene}&seed=${shot.seed}`;
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 60000 });
  const summary = await page.evaluate(() => window.__kebun?.summary ?? null);
  await page.locator('#game').screenshot({ path: join(repo, 'screenshots', shot.file), type: 'jpeg', quality: 74 });
  console.log(`shot ${shot.file} (${shot.scene}, seed ${shot.seed}):`, JSON.stringify(summary));
}
await browser.close();
server.close();
console.log('done.');
