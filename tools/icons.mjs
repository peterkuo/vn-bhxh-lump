// Generate clean geometric icons for VN BHXH Lump-Sum Calc (1.5x & 2.0x tiers on warm forest backdrop).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function inRoundedRect(x, y, rx, ry, rw, rh, rad) {
  if (x < rx || x > rx + rw || y < ry || y > ry + rh) return false;
  const cx = Math.max(rx + rad, Math.min(x, rx + rw - rad));
  const cy = Math.max(ry + rad, Math.min(y, ry + rh - rad));
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= rad * rad;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const pad = n * 0.2;
  const barH = n * 0.14;
  const gap = n * 0.08;
  const r = n * 0.04;
  // Two stepped horizontal ledger bars (1.5x pre-2014 shorter, 2.0x 2014+ full) + gold-cream divider line
  const y1 = n * 0.29;
  const y2 = y1 + barH + gap;
  const yLine = y2 + barH + gap * 0.9;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const topBar = inRoundedRect(px, py, pad, y1, n * 0.43, barH, r);
      const botBar = inRoundedRect(px, py, pad, y2, n * 0.60, barH, r);
      const baseLine = inRoundedRect(px, py, pad, yLine, n * 0.60, n * 0.055, n * 0.025);
      const color = topBar || botBar ? 0xf5f3ec : baseLine ? 0xb8cbbd : 0x2f5746;
      data.writeUIntBE(color, y * (n * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
