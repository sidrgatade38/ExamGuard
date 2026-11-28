/**
 * ExamGuard - PWA Icon Generator
 * Generates all standard and maskable icon assets for PWA manifest, iOS Apple Touch Icon, and favicon.
 * Pure Node.js (uses zlib without external image dependencies).
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// CRC32 Table for PNG chunk integrity
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createPngChunk(type, data) {
  const len = data.length;
  const chunk = Buffer.alloc(12 + len);
  chunk.writeUInt32BE(len, 0);
  chunk.write(type, 4, 4, 'ascii');
  data.copy(chunk, 8);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  chunk.writeUInt32BE(crc32(typeAndData), 8 + len);
  return chunk;
}

function generatePngBuffer(size, isMaskable = false) {
  const width = size;
  const height = size;

  // Raw pixel array: height rows, each with 1 filter byte + width * 4 bytes RGBA
  const rowLength = 1 + width * 4;
  const rawData = Buffer.alloc(height * rowLength);

  // Background color: #0f172a (Navy)
  const bgR = 15, bgG = 23, bgB = 42, bgA = 255;
  // Shield color: #2563eb (ExamGuard Primary Blue)
  const shieldR = 37, shieldG = 99, shieldB = 235, shieldA = 255;
  // Shield border/accent: #38bdf8 (Light Blue)
  const borderR = 56, borderG = 189, borderB = 248, borderA = 255;
  // Checkmark color: #ffffff (White)
  const checkR = 255, checkG = 255, checkB = 255, checkA = 255;

  const scale = isMaskable ? 0.6 : 0.78; // Safe-zone padding for maskable
  const cx = width / 2;
  const cy = height / 2;
  const shieldWidth = width * scale;
  const shieldHeight = height * scale;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * rowLength;
    rawData[rowOffset] = 0; // Filter: None

    for (let x = 0; x < width; x++) {
      const pixelOffset = rowOffset + 1 + x * 4;

      // Base: Dark Background
      let r = bgR, g = bgG, b = bgB, a = isMaskable ? 255 : (size <= 48 ? 255 : 255);

      // Normalized coordinates relative to center [-1, 1]
      const nx = (x - cx) / (shieldWidth / 2);
      const ny = (y - (cy - shieldHeight * 0.05)) / (shieldHeight / 2);

      // Shield Geometry definition
      // Top flat: ny >= -0.85
      // Sides curve downward towards bottom tip (0, 1)
      const inShieldTop = ny >= -0.85 && ny <= 0.2 && Math.abs(nx) <= 0.85;
      const bottomCurve = 0.85 * (1 - Math.pow(Math.max(0, (ny - 0.2) / 0.8), 1.6));
      const inShieldBottom = ny > 0.2 && ny <= 1.0 && Math.abs(nx) <= bottomCurve;
      const inShield = inShieldTop || inShieldBottom;

      // Border outer detection
      const outerCurve = 0.95 * (1 - Math.pow(Math.max(0, (ny - 0.2) / 0.85), 1.6));
      const inBorder = (ny >= -0.92 && ny <= 0.2 && Math.abs(nx) <= 0.95) || (ny > 0.2 && ny <= 1.05 && Math.abs(nx) <= outerCurve);

      if (inBorder && !inShield) {
        r = borderR; g = borderG; b = borderB; a = borderA;
      } else if (inShield) {
        // Subtle vertical gradient on shield
        const grad = Math.max(0, Math.min(1, (ny + 0.85) / 1.85));
        r = Math.round(shieldR + grad * 15);
        g = Math.round(shieldG + grad * 20);
        b = Math.round(shieldB + grad * 10);
        a = shieldA;

        // Inner Checkmark: Checkmark points (p1 -> p2 -> p3)
        // p1: (-0.35, -0.05), p2: (-0.1, 0.25), p3: (0.4, -0.35)
        const inCheck = isPointOnCheckmark(nx, ny, size);
        if (inCheck) {
          r = checkR; g = checkG; b = checkB; a = checkA;
        }
      }

      rawData[pixelOffset] = r;
      rawData[pixelOffset + 1] = g;
      rawData[pixelOffset + 2] = b;
      rawData[pixelOffset + 3] = a;
    }
  }

  // Deflate raw image bytes
  const idatData = zlib.deflateSync(rawData, { level: 9 });

  // PNG Header Chunk
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;  // bit depth
  ihdrData[9] = 6;  // RGBA
  ihdrData[10] = 0; // compression
  ihdrData[11] = 0; // filter
  ihdrData[12] = 0; // interlace

  const ihdrChunk = createPngChunk('IHDR', ihdrData);
  const idatChunk = createPngChunk('IDAT', idatData);
  const iendChunk = createPngChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function isPointOnCheckmark(nx, ny, size) {
  // Checkmark segments
  const thick = size < 64 ? 0.16 : 0.12;

  // Segment 1: from (-0.32, -0.02) to (-0.08, 0.25)
  const d1 = distToSegment(nx, ny, -0.32, -0.02, -0.08, 0.25);
  if (d1 <= thick) return true;

  // Segment 2: from (-0.08, 0.25) to (0.38, -0.32)
  const d2 = distToSegment(nx, ny, -0.08, 0.25, 0.38, -0.32);
  if (d2 <= thick) return true;

  return false;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// Generate Vector SVG
function generateVectorSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
  <rect width="512" height="512" rx="96" fill="#0f172a"/>
  <path d="M256 64 C350 64 416 96 416 96 V256 C416 360 256 448 256 448 C256 448 96 360 96 256 V96 C96 96 162 64 256 64 Z" fill="#2563eb" stroke="#38bdf8" stroke-width="16" stroke-linejoin="round"/>
  <path d="M180 250 L236 306 L340 196" fill="none" stroke="#ffffff" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}

// Output directories
const publicDir = path.resolve(__dirname, '../Frontend/public');
const iconsDir = path.resolve(publicDir, 'icons');

if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });
if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir, { recursive: true });

// Required sizes per Section 5
const sizes = [48, 72, 96, 128, 144, 152, 180, 192, 384, 512];

console.log('[IconGenerator] Generating Standard PWA Icons...');
for (const s of sizes) {
  const buf = generatePngBuffer(s, false);
  const filePath = path.join(iconsDir, `icon-${s}x${s}.png`);
  fs.writeFileSync(filePath, buf);
  console.log(`  ✓ Created ${filePath} (${buf.length} bytes)`);
}

console.log('[IconGenerator] Generating Maskable PWA Icons (Safe-zone padded)...');
const maskableSizes = [192, 512];
for (const s of maskableSizes) {
  const buf = generatePngBuffer(s, true);
  const filePath = path.join(iconsDir, `icon-maskable-${s}x${s}.png`);
  fs.writeFileSync(filePath, buf);
  console.log(`  ✓ Created ${filePath} (${buf.length} bytes)`);
}

// Apple Touch Icon (180x180)
const appleIcon = generatePngBuffer(180, false);
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), appleIcon);
console.log('  ✓ Created apple-touch-icon.png (180x180)');

// Browser Favicons
const fav32 = generatePngBuffer(32, false);
fs.writeFileSync(path.join(publicDir, 'favicon-32x32.png'), fav32);
const fav16 = generatePngBuffer(16, false);
fs.writeFileSync(path.join(publicDir, 'favicon-16x16.png'), fav16);
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), fav32); // Valid PNG in ico path accepted by modern browsers
console.log('  ✓ Created favicon-32x32.png, favicon-16x16.png, favicon.ico');

// Vector SVG
const svgContent = generateVectorSvg();
fs.writeFileSync(path.join(iconsDir, 'icon.svg'), svgContent);
fs.writeFileSync(path.join(publicDir, 'icon.svg'), svgContent);
console.log('  ✓ Created icon.svg');

console.log('[IconGenerator] All PWA icon assets generated successfully.');
