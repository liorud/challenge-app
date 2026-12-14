// Verkleinert die Icons aus "app icons/" auf App-Größe und legt sie in src/assets/icons ab.
// Aufruf: npm run icons:ui
import { readdir, mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const src = path.resolve('app icons');
const out = path.resolve('src/assets/icons');
await mkdir(out, { recursive: true });

const files = (await readdir(src)).filter((f) => f.toLowerCase().endsWith('.png'));
for (const f of files) {
  const name = f.toLowerCase().replace(/\s+/g, '-');
  await sharp(path.join(src, f))
    .resize(96, 96, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9, palette: true })
    .toFile(path.join(out, name));
}
console.log(`${files.length} Icons nach src/assets/icons geschrieben.`);
