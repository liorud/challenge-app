// Erzeugt die iOS-Startbildschirme (apple-touch-startup-image) für alle iPhones und iPads
// und trägt die passenden <link>-Tags in index.html ein.
// Aufruf: npm run icons:splash
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { appleSplashScreenSizes } from '@vite-pwa/assets-generator/config';

const outDir = path.resolve('public/splash');
await mkdir(outDir, { recursive: true });

// Gleicher Verlauf wie der App-Hintergrund, damit der Übergang nahtlos ist.
const svg = (w, h, s) => {
  const ring = Math.round(Math.min(w, h) * 0.13); // Radius des Rings
  const stroke = Math.round(ring * 0.32);
  const cx = w / 2;
  const cy = h / 2;
  const a = (deg) => [cx + ring * Math.cos((deg * Math.PI) / 180), cy + ring * Math.sin((deg * Math.PI) / 180)];
  const [sx, sy] = a(-45);
  const [ex, ey] = a(0);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1a1a1d"/>
      <stop offset="0.4" stop-color="#0a0a0b"/>
      <stop offset="0.78" stop-color="#000"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="-6%" r="60%" gradientTransform="scale(1.2 0.5)">
      <stop offset="0" stop-color="#fff" stop-opacity="0.11"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="arc" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFB36B"/>
      <stop offset="0.5" stop-color="#FF6F7E"/>
      <stop offset="1" stop-color="#6FB8FF"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <rect width="${w}" height="${h}" fill="url(#glow)"/>
  <circle cx="${cx}" cy="${cy}" r="${ring}" fill="none" stroke="#fff" stroke-opacity="0.08" stroke-width="${stroke}"/>
  <path d="M ${sx} ${sy} A ${ring} ${ring} 0 1 0 ${ex} ${ey}" fill="none" stroke="url(#arc)" stroke-width="${stroke}" stroke-linecap="round"/>
</svg>`;
};

const seen = new Set();
const links = [];
for (const d of Object.values(appleSplashScreenSizes)) {
  const key = `${d.width}x${d.height}@${d.scaleFactor}`;
  if (seen.has(key)) continue;
  seen.add(key);
  const file = `apple-splash-${d.width}x${d.height}.png`;
  await sharp(Buffer.from(svg(d.width, d.height, d.scaleFactor)))
    .png({ compressionLevel: 9 })
    .toFile(path.join(outDir, file));
  const media = `(device-width: ${d.width / d.scaleFactor}px) and (device-height: ${d.height / d.scaleFactor}px) and (-webkit-device-pixel-ratio: ${d.scaleFactor}) and (orientation: portrait)`;
  links.push(`    <link rel="apple-touch-startup-image" media="${media}" href="/splash/${file}" />`);
}

const html = await readFile('index.html', 'utf8');
const block = `    <!-- splash:start (erzeugt von scripts/build-splash.mjs) -->\n${links.join('\n')}\n    <!-- splash:end -->`;
const next = /    <!-- splash:start[\s\S]*?<!-- splash:end -->/.test(html)
  ? html.replace(/    <!-- splash:start[\s\S]*?<!-- splash:end -->/, block)
  : html.replace('    <title>', `${block}\n    <title>`);
await writeFile('index.html', next);
console.log(`${links.length} Startbildschirme erzeugt.`);
