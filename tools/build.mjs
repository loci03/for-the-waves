#!/usr/bin/env node
/**
 * Bundles the game into one self-contained page.
 *   node tools/build.mjs                    writes index.html and stamps sw.js (what the site and the app ship)
 *   node tools/build.mjs --dev --out file   a readable build with the developer hooks in it
 *   node tools/build.mjs --serve [port]     the same, rebuilt on every reload
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => join(root, ...p);

export async function bundle({ dev = false } = {}) {
  const out = await build({
    entryPoints: [at('src/app/main.ts')], bundle: true, write: false, format: 'iife', target: ['safari17', 'chrome115'],
    minify: !dev, legalComments: 'none', charset: 'utf8', define: { __DEV__: String(dev) }, sourcemap: dev ? 'inline' : false,
  });
  const js = out.outputFiles[0].text.trim().replaceAll('</script', '<\\/script');
  return readFileSync(at('src/app/page.html'), 'utf8').replace('/*GAME*/', () => js);
}

/** The offline cache is named after the page in it: a new build replaces the old one, and sw.js can tell which it got. */
export const buildId = (html) => createHash('sha256').update(html).digest('hex').slice(0, 12);

async function ship() {
  const html = await bundle(), id = buildId(html);
  writeFileSync(at('index.html'), html);
  writeFileSync(at('sw.js'), readFileSync(at('sw.js'), 'utf8').replace(/const CACHE = '[^']*'/, `const CACHE = 'ftw-${id}'`));
  console.log(`index.html ${(html.length / 1024).toFixed(0)} KB, build ${id}`);
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
function serve(port) {
  createServer(async (req, res) => {
    const path = new URL(req.url, 'http://x').pathname;
    try {
      const body = path === '/' ? await bundle({ dev: true }) : readFileSync(at(path.replaceAll('..', '')));
      res.writeHead(200, { 'content-type': TYPES[path === '/' ? '.html' : extname(path)] ?? 'application/octet-stream' }).end(body);
    } catch (e) { res.writeHead(404).end(String(e)); }
  }).listen(port, () => console.log(`http://localhost:${port}`));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), after = (f) => args[args.indexOf(f) + 1];
  if (args.includes('--serve')) serve(Number(after('--serve')) || 8123);
  else if (args.includes('--dev')) {
    const file = resolve(after('--out'));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, await bundle({ dev: true }));
  } else await ship();
}
