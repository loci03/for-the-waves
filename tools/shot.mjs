#!/usr/bin/env node
/**
 * Takes pictures of the game on any screen in tools/devices.mjs, at any moment you can set up.
 *
 *   node tools/shot.mjs --out /tmp/x --device pro15,duoWide --scene ride --secs 3
 *   node tools/shot.mjs --out /tmp/x --device all --scene title
 *   node tools/shot.mjs --out /tmp/x --js "g.run.laps = 12; sim.shark.startAttack(g, 'A', 'B')" --secs 1.5 --name hunt
 *
 * --scene  title, ride (default), pause or over. --seed picks the run, --secs how long to play first.
 * --js     runs before those seconds, --then after them. In scope: f (the hooks), g (the game), sim (its modules),
 *          and step(secs, each?) to play on. --frames N --gap S takes N pictures S seconds apart.
 * --zoom   screen pixels per point (default 2 for a look, use 3 for a device's true pixels). --sheet makes one picture.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { bundle } from './build.mjs';
import { DEVICES } from './devices.mjs';

const { values: o } = parseArgs({
  options: {
    out: { type: 'string', default: '/tmp/shots' }, device: { type: 'string', default: 'pro15' }, scene: { type: 'string', default: 'ride' },
    secs: { type: 'string', default: '2' }, seed: { type: 'string', default: '7' }, js: { type: 'string', default: '' },
    then: { type: 'string', default: '' }, name: { type: 'string' }, frames: { type: 'string', default: '1' }, gap: { type: 'string', default: '0.1' },
    zoom: { type: 'string' }, sheet: { type: 'boolean', default: false },
  },
});
let playwright;
try { playwright = createRequire(import.meta.url)('playwright'); } catch { playwright = createRequire('/opt/node22/lib/node_modules/')('playwright'); }

mkdirSync(o.out, { recursive: true });
const html = await bundle({ dev: true });
const names = o.device === 'all' ? Object.keys(DEVICES) : o.device.split(',');
const browser = await playwright.chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const files = [];
try {
  for (const name of names) {
    const d = DEVICES[name], base = o.name ?? o.scene;
    if (!d) throw new Error(`no device called ${name}: ${Object.keys(DEVICES).join(', ')}`);
    const page = await browser.newPage({ viewport: { width: d.w, height: d.h }, deviceScaleFactor: Number(o.zoom ?? d.dpr) });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e.stack ?? e)));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) errors.push(m.text()); });
    await page.addInitScript((s) => { window.__ftwDeviceState = s; },
      { v: 1, w: d.w, h: d.h, safe: d.safe, fold: d.fold ?? null, blocked: [], angle: d.fold ? (d.fold.active ? 110 : 180) : null });
    await page.route('**/*', (r) => (r.request().url().includes('/play') ? r.fulfill({ contentType: 'text/html', body: html }) : r.abort()));
    await page.goto(`http://ftw.test/play?still=1&seed=${o.seed}${o.scene === 'title' ? '' : '&autoplay=1'}`);
    await page.waitForFunction('window.__ftwReady', null, { timeout: 15000 });
    for (let i = 0; i < Number(o.frames); i++) {
      const problem = await page.evaluate(([js, then, secs, scene]) => {
        const f = window.__ftw, sim = f.sim;
        const step = (s, each) => { for (let n = Math.round(s * 60); n > 0; n--) { each?.(f.g); f.tick(1 / 60); } };
        const run = (code) => { if (code) new Function('f', 'g', 'sim', 'step', code)(f, f.g, sim, step); };
        try {
          run(js); step(secs); run(then);
          if (scene === 'pause') { sim.game.pauseGame(f.g); step(0.5); }
          if (scene === 'over') { sim.progress.endRun(f.g, 'EATEN'); step(3); }
          f.settle(); f.render(); f.render();
        } catch (e) { return String(e.stack ?? e); }
        return null;
      }, i ? ['', '', Number(o.gap), ''] : [o.js, o.then, Number(o.secs), o.scene]);
      if (problem) errors.push(problem);
      const file = join(o.out, `${name}-${base}${Number(o.frames) > 1 ? '-' + String(i).padStart(2, '0') : ''}.png`);
      await page.locator('#g').screenshot({ path: file });
      files.push(file);
    }
    if (errors.length) { console.error(`${name}:`, [...new Set(errors)].join('\n')); process.exitCode = 1; }
    await page.close();
  }
} finally { await browser.close(); }
if (o.sheet && files.length > 1) {
  const sheet = join(o.out, `${o.name ?? o.scene}-sheet.png`);
  execFileSync('montage', [...files, '-geometry', 'x900+12+12', '-background', '#111', '-tile', `${Math.min(files.length, 6)}x`, sheet]);
  files.push(sheet);
}
console.log(files.join('\n'));
