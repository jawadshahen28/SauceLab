/* global Image, document */
import { chromium } from '@playwright/test';
import { Buffer } from 'node:buffer';
import console from 'node:console';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const names = ['paprika', 'black_pepper', 'garlic_powder', 'chili_flakes', 'onion_powder', 'dried_oregano', 'honey', 'lemon_juice', 'vinegar', 'olive_oil', 'fresh_garlic', 'water'];
const directory = 'client/public/assets/ingredients';
await mkdir(directory, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
const manifest = [];
try {
  for (const name of names) {
    const source = `saucelab_transparent_assets/${name}.png`;
    const bytes = await readFile(source);
    const { webp, ...stats } = await page.evaluate(async base64 => {
      const image = new Image(); image.src = `data:image/png;base64,${base64}`; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.drawImage(image, 0, 0);
      const original = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let transparent = 0, partial = 0, opaque = 0;
      const bounds = { left: canvas.width, top: canvas.height, right: 0, bottom: 0 };
      for (let i = 0; i < original.length; i += 4) {
        const alpha = original[i + 3];
        if (alpha === 0) transparent++; else if (alpha === 255) opaque++; else partial++;
        if (alpha > 0) { const x = (i / 4) % canvas.width, y = Math.floor(i / 4 / canvas.width); bounds.left = Math.min(bounds.left, x); bounds.top = Math.min(bounds.top, y); bounds.right = Math.max(bounds.right, x); bounds.bottom = Math.max(bounds.bottom, y); }
      }
      const output = canvas.toDataURL('image/webp', .94);
      const decoded = new Image(); decoded.src = output; await decoded.decode();
      ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(decoded, 0, 0);
      const converted = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let alphaDifferences = 0;
      for (let i = 3; i < original.length; i += 4) if (original[i] !== converted[i]) alphaDifferences++;
      return { width: canvas.width, height: canvas.height, transparent, partial, opaque, bounds, alphaDifferences, webp: output.split(',')[1] };
    }, bytes.toString('base64'));
    if (!stats.transparent || stats.alphaDifferences) throw new Error(`${name}: transparency check failed`);
    const output = Buffer.from(webp, 'base64');
    const destination = `${directory}/${name}.webp`;
    await writeFile(destination, output);
    manifest.push({ source, destination, sourceBytes: bytes.length, outputBytes: output.length, sourceSha256: createHash('sha256').update(bytes).digest('hex'), outputSha256: createHash('sha256').update(output).digest('hex'), ...stats });
  }
  await writeFile('docs/INGREDIENT_ASSET_MANIFEST.json', JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify(manifest.map(({ source, outputBytes, width, height, transparent, alphaDifferences, bounds }) => ({ source, outputBytes, width, height, transparent, alphaDifferences, bounds })), null, 2));
} finally { await browser.close(); }
