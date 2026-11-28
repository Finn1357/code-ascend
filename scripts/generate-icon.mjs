// Generates media/icon.png (128×128) deterministically: an ascending chevron over a "//" glyph.
// Pure Node (zlib) — no image libraries, no external assets.
import { deflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const SIZE = 128;
const SS = 4; // supersampling per axis for anti-aliasing
const BG = [0, 0, 0];

const strokes = [
  // ascending chevron (neon green)
  { a: [30, 74], b: [64, 40], w: 11, color: [57, 255, 136] },
  { a: [64, 40], b: [98, 74], w: 11, color: [57, 255, 136] },
  // "//" (electric purple)
  { a: [48, 108], b: [60, 82], w: 7, color: [180, 107, 255] },
  { a: [66, 108], b: [78, 82], w: 7, color: [180, 107, 255] },
];
const frame = { inset: 6, w: 2.5, color: [34, 229, 255] };

function distToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function sample(x, y) {
  for (const s of strokes) if (distToSegment(x, y, s.a, s.b) <= s.w / 2) return s.color;
  // chamfered frame (cyber cyan), top-right and bottom-left corners cut
  const i = frame.inset;
  const c = 16;
  const pts = [
    [i, i],
    [SIZE - i - c, i],
    [SIZE - i, i + c],
    [SIZE - i, SIZE - i],
    [i + c, SIZE - i],
    [i, SIZE - i - c],
  ];
  for (let k = 0; k < pts.length; k++) {
    if (distToSegment(x, y, pts[k], pts[(k + 1) % pts.length]) <= frame.w / 2) return frame.color;
  }
  return BG;
}

const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0; // filter: none
  for (let x = 0; x < SIZE; x++) {
    let r = 0;
    let g = 0;
    let b = 0;
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const [cr, cg, cb] = sample(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS);
        r += cr;
        g += cg;
        b += cb;
      }
    }
    const n = SS * SS;
    const o = y * (SIZE * 4 + 1) + 1 + x * 4;
    raw[o] = Math.round(r / n);
    raw[o + 1] = Math.round(g / n);
    raw[o + 2] = Math.round(b / n);
    raw[o + 3] = 255;
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'media', 'icon.png');
writeFileSync(out, png);
console.log(`wrote ${out} (${png.length} bytes)`);
