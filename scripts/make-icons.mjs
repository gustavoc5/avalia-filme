import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "public", "icons");
await mkdir(outDir, { recursive: true });

function svgFor(size, { pad = 0 } = {}) {
  const inner = size - pad * 2;
  const cx = size / 2;
  const fontSize = Math.round(inner * 0.36);
  const textY = Math.round(size * 0.56);
  const barW = Math.round(inner * 0.34);
  const barH = Math.max(4, Math.round(size * 0.02));
  const barY = Math.round(size * 0.64);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" fill="#0c0b0a"/>
  <text x="${cx}" y="${textY}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="${fontSize}" font-weight="700" fill="#f3ebe0">MB</text>
  <rect x="${(size - barW) / 2}" y="${barY}" width="${barW}" height="${barH}" rx="${barH / 2}" fill="#e8a54b"/>
</svg>`);
}

async function writePng(name, size, opts) {
  const buf = await sharp(svgFor(size, opts)).png().toBuffer();
  await writeFile(path.join(outDir, name), buf);
  console.log("wrote", name, size);
}

await writePng("icon-192.png", 192);
await writePng("icon-512.png", 512);
// Maskable: keep full dark canvas; content already centered with margin.
await writePng("icon-maskable-512.png", 512, { pad: Math.round(512 * 0.1) });
