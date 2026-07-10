// Generates solid-style PWA icons (purple bg + white step-grid glyph) with zero deps.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

function crc32(buf) {
  let c, table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function makeIcon(size) {
  const px = Buffer.alloc(size * (1 + size * 4));
  const bg = [124, 92, 246], fg = [255, 255, 255];
  // 4x4 step grid glyph, some cells "on"
  const on = new Set(['0,0', '1,1', '2,0', '3,2', '0,3', '2,3', '3,0']);
  const m = size * 0.2, cell = (size - 2 * m) / 4, gap = cell * 0.12;
  for (let y = 0; y < size; y++) {
    const row = y * (1 + size * 4);
    px[row] = 0; // filter none
    for (let x = 0; x < size; x++) {
      let c = bg;
      const gx = Math.floor((x - m) / cell), gy = Math.floor((y - m) / cell);
      if (gx >= 0 && gx < 4 && gy >= 0 && gy < 4) {
        const lx = (x - m) % cell, ly = (y - m) % cell;
        if (lx > gap && lx < cell - gap && ly > gap && ly < cell - gap) {
          c = on.has(`${gx},${gy}`) ? fg : [104, 74, 216];
        }
      }
      const i = row + 1 + x * 4;
      px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(px)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}
mkdirSync('public', { recursive: true });
writeFileSync('public/pwa-192.png', makeIcon(192));
writeFileSync('public/pwa-512.png', makeIcon(512));
console.log('icons written');
