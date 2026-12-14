import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "public", "icons");
const sourceJpg = path.join(outDir, "icon-source.jpg");
const sourceSvg = path.join(outDir, "icon.svg");

await mkdir(outDir, { recursive: true });

let input;
try {
  input = await readFile(sourceJpg);
} catch {
  input = await readFile(sourceSvg);
}

for (const size of [192, 512]) {
  const buf = await sharp(input)
    .resize(size, size, { fit: "cover" })
    .png()
    .toBuffer();
  await writeFile(path.join(outDir, `icon-${size}.png`), buf);
  console.log(`wrote icon-${size}.png`);
}
