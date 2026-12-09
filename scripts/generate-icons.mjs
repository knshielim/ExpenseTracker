// Generates favicon / PWA / OG images from the SVG logomark. Run: node scripts/generate-icons.mjs
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';

const mark = readFileSync('src/assets/brand/saku-mark.svg');
const out = (n) => `public/${n}`;

await sharp(mark, { density: 400 }).resize(32, 32).png().toFile(out('favicon-32.png'));
await sharp(mark, { density: 400 }).resize(180, 180).flatten({ background: '#047857' }).png().toFile(out('apple-touch-icon.png'));
await sharp(mark, { density: 400 }).resize(192, 192).png().toFile(out('pwa-192.png'));
await sharp(mark, { density: 600 }).resize(512, 512).png().toFile(out('pwa-512.png'));

// Maskable: full-bleed background with the mark inside the 80% safe zone
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#047857"/>
  <g transform="translate(96 96) scale(5)">
    <path d="M17 27h30v9a15 15 0 0 1-30 0z" fill="none" stroke="#fff" stroke-width="5.5" stroke-linejoin="round"/>
    <circle cx="32" cy="18" r="7.5" fill="#FDBA74"/>
    <path d="M29.5 18h5" stroke="#C2410C" stroke-width="2.2" stroke-linecap="round"/>
  </g></svg>`;
await sharp(Buffer.from(maskable)).png().toFile(out('maskable-512.png'));

// favicon.ico — a single 32px PNG wrapped in an ICO container
const png = await sharp(mark, { density: 400 }).resize(32, 32).png().toBuffer();
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4);
header.writeUInt8(32, 6); header.writeUInt8(32, 7); header.writeUInt8(0, 8); header.writeUInt8(0, 9);
header.writeUInt16LE(1, 10); header.writeUInt16LE(32, 12); header.writeUInt32LE(png.length, 14); header.writeUInt32LE(22, 18);
writeFileSync(out('favicon.ico'), Buffer.concat([header, png]));

// Open Graph image
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ECFDF5"/><stop offset="1" stop-color="#D1FAE5"/></linearGradient>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#10B981"/><stop offset="1" stop-color="#047857"/></linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <circle cx="1060" cy="120" r="220" fill="#A7F3D0" opacity=".5"/>
  <circle cx="1120" cy="560" r="160" fill="#FED7AA" opacity=".6"/>
  <g transform="translate(96 150) scale(2.2)">
    <rect width="64" height="64" rx="18" fill="url(#g)"/>
    <path d="M17 27h30v9a15 15 0 0 1-30 0z" fill="none" stroke="#fff" stroke-width="5.5" stroke-linejoin="round"/>
    <circle cx="32" cy="18" r="7.5" fill="#FDBA74"/>
  </g>
  <text x="270" y="270" font-family="sans-serif" font-size="110" font-weight="800" fill="#064E3B" letter-spacing="-4">saku</text>
  <text x="100" y="400" font-family="sans-serif" font-size="54" font-weight="700" fill="#111816">Money, calmly kept.</text>
  <text x="100" y="470" font-family="sans-serif" font-size="30" fill="#34433F">Budgets, goals and gentle insights — private, offline, on your device.</text>
</svg>`;
await sharp(Buffer.from(og)).png().toFile(out('og-image.png'));
console.log('icons generated');
