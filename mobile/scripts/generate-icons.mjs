// Erzeugt schlichte Tab-Icons (PNG, RGBA) fuer die NativeTabs-Trigger.
// renderingMode="template" nutzt nur den Alphakanal, die Farbe kommt vom System.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SIZE = 96;

function crc32(buf) {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const byte of buf) crc = table[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(SIZE, 0);
  ihdr.writeUInt32BE(SIZE, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
  for (let y = 0; y < SIZE; y++) {
    raw[y * (SIZE * 4 + 1)] = 0;
    pixels.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function render(shape) {
  const buf = Buffer.alloc(SIZE * SIZE * 4);
  const uv = (x, y) => [(x / (SIZE - 1)) * 2 - 1, (y / (SIZE - 1)) * 2 - 1];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [nx, ny] = uv(x, y);
      if (shape(nx, ny)) {
        const i = (y * SIZE + x) * 4;
        buf[i] = 0x60;
        buf[i + 1] = 0x64;
        buf[i + 2] = 0x6c;
        buf[i + 3] = 255;
      }
    }
  }
  return buf;
}

const inCircle = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const inRoundedRect = (x, y, x0, x1, y0, y1, r) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const dx = Math.max(x0 + r - x, 0, x - (x1 - r));
  const dy = Math.max(y0 + r - y, 0, y - (y1 - r));
  return dx * dx + dy * dy <= r * r;
};

const shapes = {
  ticket: (x, y) => {
    if (!inRoundedRect(x, y, -0.85, 0.85, -0.45, 0.45, 0.18)) return false;
    if (inCircle(x, y, -0.85, 0, 0.14) || inCircle(x, y, 0.85, 0, 0.14)) return false;
    if (x > 0.38 && x < 0.44 && ((y * 10) % 2 > -1 && Math.abs((y * 6) % 2) < 1)) return false;
    return true;
  },
  heart: (x, y) => {
    const nx = x * 1.35;
    const ny = -(y - 0.25) * 1.35;
    return (
      inCircle(nx, ny, -0.35, 0.35, 0.42) ||
      inCircle(nx, ny, 0.35, 0.35, 0.42) ||
      inRoundedRect(nx, ny, -0.62, 0.62, -0.3, 0.25, 0.02) ||
      (ny <= 0 && Math.abs(nx) <= 0.62 * (1 + ny) && ny >= -1.05)
    );
  },
  person: (x, y) =>
    inCircle(x, y, 0, -0.32, 0.34) ||
    inRoundedRect(x, y, -0.52, 0.52, 0.18, 0.85, 0.3),
};

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'images', 'tabIcons');
for (const [name, shape] of Object.entries(shapes)) {
  writeFileSync(path.join(outDir, `${name}.png`), encodePng(render(shape)));
  console.log(`geschrieben: tabIcons/${name}.png`);
}
