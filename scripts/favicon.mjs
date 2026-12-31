// Draws public/favicon.ico from public/favicon.svg, for browsers and tools that ask for /favicon.ico.
// Run it again when the SVG changes.
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';

const SIZES = [16, 32, 48];
const svg = readFileSync('public/favicon.svg', 'base64');

const browser = await chromium.launch();
const pictures = [];
for (const size of SIZES) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<style>* { margin: 0 } img { display: block }</style>` +
      `<img width="${size}" height="${size}" src="data:image/svg+xml;base64,${svg}" />`,
  );
  pictures.push(await page.screenshot({ omitBackground: true }));
  await page.close();
}
await browser.close();

// ICO: a 6-byte header, one 16-byte entry per picture, then the pictures as PNG files.
const header = Buffer.alloc(6);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(pictures.length, 4);
let offset = header.length + 16 * pictures.length;
const entries = pictures.map((png, index) => {
  const entry = Buffer.alloc(16);
  entry.writeUInt8(SIZES[index], 0);
  entry.writeUInt8(SIZES[index], 1);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(offset, 12);
  offset += png.length;
  return entry;
});
writeFileSync('public/favicon.ico', Buffer.concat([header, ...entries, ...pictures]));
console.log(`public/favicon.ico: ${SIZES.join(', ')} px, ${offset} bytes`);
