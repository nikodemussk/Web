/* node tools/bake/bake.mjs [name ...]   Builds public/models/*.glb from the look test generator beside this file.
   With names it builds only those. The result is the same on every run. */
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Logger, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import * as rules from '../../src/data/kitchen.ts';
import { open, ROOT, serve } from './browser.mjs';

const { ROOM, DOOR, FURNITURE, STATIONS, SEATS } = rules;
const JOBS = {
  kitchen: ['kitchen', { ROOM, DOOR, FURNITURE, STATIONS, SEATS }],
  food: ['food'],
  chef: ['chef'],
  critic: ['zombie', 'critic'], madame: ['zombie', 'madame'], glutton: ['zombie', 'glutton'],
  influencer: ['guest', 'influencer'], tycoon: ['guest', 'tycoon'], date: ['guest', 'date'],
};

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

async function pack(page, bytes) {
  const doc = await io.readBinary(bytes);
  doc.setLogger(new Logger(Logger.Verbosity.ERROR));
  for (const texture of doc.getRoot().listTextures()) {
    const webp = await page.evaluate(([data, type]) => window.toWebp(data, type, 0.88), [Buffer.from(texture.getImage()).toString('base64'), texture.getMimeType()]);
    texture.setImage(new Uint8Array(Buffer.from(webp, 'base64'))).setMimeType('image/webp');
    doc.createExtension(EXTTextureWebP).setRequired(true);
  }
  /* Positions stay as they are: the shaders need them in metres. */
  await doc.transform(dedup(), prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }), reorder({ encoder: MeshoptEncoder, target: 'size' }),
    quantize({ pattern: /^(?!POSITION)/, quantizeColor: 12, quantizeNormal: 10, quantizeGeneric: 8, quantizeTexcoord: 14 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  return io.writeBinary(doc);
}

const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(JOBS);
const server = await serve();
const { browser, page, problems } = await open();
try {
  const folder = join(ROOT, 'public/models');
  await mkdir(folder, { recursive: true });
  for (const name of names) {
    if (!JOBS[name]) throw new Error(`no model "${name}". Known: ${Object.keys(JOBS).join(', ')}`);
    /* A fresh page per file, so no file depends on what was built before it. */
    await page.goto(`${server.url}/tools/bake/page.html`);
    await page.waitForFunction('window.READY');
    const { glb, triangles } = await page.evaluate(([kind, argument]) => window.bake(kind, argument), JOBS[name]);
    const file = join(folder, `${name}.glb`);
    await writeFile(file, await pack(page, new Uint8Array(Buffer.from(glb, 'base64'))));
    const total = Object.values(triangles).reduce((a, b) => a + b, 0);
    console.log(`${name.padEnd(11)} ${((await stat(file)).size / 1e6).toFixed(2)} MB  ${total} triangles `, JSON.stringify(triangles));
    if (problems.length) throw new Error(problems.join('\n'));
  }
} finally {
  await browser.close();
  server.close();
}
