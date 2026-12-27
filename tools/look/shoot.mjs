/* node tools/look/shoot.mjs <folder> [WxH] <shot>...   Pictures of the real view, without the app around it.
   A shot is a scene name from look.js, or preset:seconds[:seed[:bot]], for example Normal:60:3.
   quality:-2 lowers the automatic quality by two steps for the shots after it. */
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { createServer } from 'vite';
import { open, ROOT } from '../bake/browser.mjs';

const [folder, ...rest] = process.argv.slice(2);
const size = /^\d+x\d+$/.test(rest[0] ?? '') ? rest.shift() : '1280x720';
const [width, height] = size.split('x').map(Number);
await mkdir(folder, { recursive: true });
const server = await createServer({ root: ROOT, configFile: false, logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false }, optimizeDeps: { entries: ['tools/look/index.html'] } });
await server.listen();
const { browser, page, problems } = await open({ width, height });
try {
  const began = Date.now();
  await page.goto(`${server.resolvedUrls.local[0]}tools/look/index.html`);
  await page.waitForFunction('window.look', null, { timeout: 60000 });
  console.log(`ready after ${((Date.now() - began) / 1000).toFixed(1)} s`);
  for (const shot of rest) {
    const [name, seconds, seed, bot] = shot.split(':');
    if (name === 'quality') {
      await page.evaluate((steps) => window.look.quality(steps), Number(seconds));
      continue;
    }
    const result = await page.evaluate(([n, s, k, b]) => (s ? window.look.play(n, Number(s), Number(k ?? 1), b) : window.look.pose(n)), [name, seconds, seed, bot]);
    const file = join(folder, `${shot.replaceAll(':', '-')}-${size}.png`);
    await page.screenshot({ path: file });
    console.log(file, JSON.stringify({ calls: result.calls, triangles: Math.round(result.triangles) }), `${((Date.now() - began) / 1000).toFixed(1)} s`);
  }
} finally {
  problems.forEach((problem) => console.log('PROBLEM', problem.slice(0, 1500)));
  await browser.close();
  await server.close();
}
