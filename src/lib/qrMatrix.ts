/**
 * Zero-dependency standard QR Code (ISO/IEC 18004) Byte-mode generator
 * Supporting Versions 1..5 (up to 106 UTF-8 bytes) at Error Correction Level L.
 * Generates genuine camera-scannable matrices for shop-floor machine QR stickers.
 */

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(ecCount: number): number[] {
  let poly = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEc(data: number[], ecCount: number): number[] {
  const gen = rsGeneratorPoly(ecCount);
  const res = [...data, ...new Array<number>(ecCount).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

interface VersionSpec {
  version: number;
  size: number;
  totalDataCodewords: number;
  ecPerBlock: number;
  blocks: number;
  alignCenters: number[];
}

// Level L specs for Versions 1..6 (handles up to 134 bytes cleanly)
const VERSION_SPECS: VersionSpec[] = [
  { version: 1, size: 21, totalDataCodewords: 19, ecPerBlock: 7, blocks: 1, alignCenters: [] },
  { version: 2, size: 25, totalDataCodewords: 34, ecPerBlock: 10, blocks: 1, alignCenters: [6, 18] },
  { version: 3, size: 29, totalDataCodewords: 55, ecPerBlock: 15, blocks: 1, alignCenters: [6, 22] },
  { version: 4, size: 33, totalDataCodewords: 80, ecPerBlock: 20, blocks: 1, alignCenters: [6, 26] },
  { version: 5, size: 37, totalDataCodewords: 108, ecPerBlock: 26, blocks: 1, alignCenters: [6, 30] },
  { version: 6, size: 41, totalDataCodewords: 136, ecPerBlock: 18, blocks: 2, alignCenters: [6, 34] },
];

function chooseVersion(byteLen: number): VersionSpec {
  const needed = byteLen + 2; // mode (4b) + len (8b) + term (4b) ~ 2 bytes overhead
  for (const spec of VERSION_SPECS) {
    if (spec.totalDataCodewords >= needed) return spec;
  }
  return VERSION_SPECS[VERSION_SPECS.length - 1];
}

function encodeDataBits(bytes: Uint8Array, totalCodewords: number): number[] {
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  // Byte mode (0100) + 8-bit length
  pushBits(0b0100, 4);
  const maxBytes = totalCodewords - 2;
  const payload = bytes.slice(0, maxBytes);
  pushBits(payload.length, 8);
  for (const b of payload) pushBits(b, 8);

  const maxBits = totalCodewords * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < termLen; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < maxBits) {
    pushBits(padBytes[padIdx % 2], 8);
    padIdx++;
  }

  const out: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
    out.push(val);
  }
  return out;
}

function buildFinalBytes(dataCodewords: number[], spec: VersionSpec): number[] {
  if (spec.blocks === 1) {
    const ec = rsComputeEc(dataCodewords, spec.ecPerBlock);
    return [...dataCodewords, ...ec];
  }
  const blockSize = Math.floor(dataCodewords.length / spec.blocks);
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  for (let b = 0; b < spec.blocks; b++) {
    const chunk = dataCodewords.slice(b * blockSize, (b + 1) * blockSize);
    dataBlocks.push(chunk);
    ecBlocks.push(rsComputeEc(chunk, spec.ecPerBlock));
  }
  const interleaved: number[] = [];
  for (let i = 0; i < blockSize; i++) {
    for (let b = 0; b < spec.blocks; b++) interleaved.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) interleaved.push(ecBlocks[b][i]);
  }
  return interleaved;
}

function computeFormatBits(ecLevelBits: number, maskPattern: number): number {
  const data = (ecLevelBits << 3) | maskPattern;
  let rem = data << 10;
  const gen = 0x537;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= gen << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

export interface QrMatrixResult {
  size: number;
  version: number;
  modules: boolean[][];
}

export function generateQrMatrix(text: string): QrMatrixResult {
  const encoder = new TextEncoder();
  const rawBytes = encoder.encode(text);
  const spec = chooseVersion(rawBytes.length);
  const size = spec.size;

  const dataCw = encodeDataBits(rawBytes, spec.totalDataCodewords);
  const finalBytes = buildFinalBytes(dataCw, spec);

  const modules: number[][] = Array.from({ length: size }, () => new Array(size).fill(-1));
  const reserved: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));

  const setFixed = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    modules[r][c] = dark ? 1 : 0;
    reserved[r][c] = true;
  };

  const placeFinder = (row: number, col: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = row + dr;
        const c = col + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isDark =
          inOuter &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFixed(r, c, isDark);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  for (const rCenter of spec.alignCenters) {
    for (const cCenter of spec.alignCenters) {
      if (reserved[rCenter][cCenter]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isDark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
          setFixed(rCenter + dr, cCenter + dc, isDark);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    if (!reserved[6][i]) setFixed(6, i, i % 2 === 0);
    if (!reserved[i][6]) setFixed(i, 6, i % 2 === 0);
  }

  // Dark module & reserve format info areas
  setFixed(size - 8, 8, true);
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      reserved[8][i] = true;
      reserved[i][8] = true;
    }
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][size - 1 - i] = true;
    if (size - 1 - i !== size - 8) {
      reserved[size - 1 - i][8] = true;
    }
  }

  // Place data bits zigzag upward/downward
  const bitStream: number[] = [];
  for (const b of finalBytes) {
    for (let i = 7; i >= 0; i--) bitStream.push((b >> i) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let colOffset = 0; colOffset < 2; colOffset++) {
        const c = right - colOffset;
        if (!reserved[r][c]) {
          const bit = bitIdx < bitStream.length ? bitStream[bitIdx++] : 0;
          modules[r][c] = bit;
        }
      }
    }
    upward = !upward;
  }

  // Pick mask 0 ((r + c) % 2 === 0) vs mask 2 (c % 3 === 0) with simple run penalty check
  const applyMaskAndScore = (maskId: number): { grid: boolean[][]; penalty: number } => {
    const grid: boolean[][] = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (__, c) => {
        const base = modules[r][c] === 1;
        if (reserved[r][c]) return base;
        const flip = maskId === 0 ? (r + c) % 2 === 0 : c % 3 === 0;
        return flip ? !base : base;
      })
    );
    // Write format info for EC level L (01)
    const fmt = computeFormatBits(0b01, maskId);
    for (let i = 0; i <= 5; i++) {
      const dark = Boolean((fmt >> (14 - i)) & 1);
      grid[8][i] = dark;
      grid[size - 1 - i][8] = dark;
    }
    grid[8][7] = Boolean((fmt >> 8) & 1);
    grid[8][8] = Boolean((fmt >> 7) & 1);
    grid[7][8] = Boolean((fmt >> 6) & 1);
    for (let i = 0; i <= 7; i++) {
      const dark = Boolean((fmt >> i) & 1);
      grid[8][size - 1 - i] = dark;
      if (i <= 5) grid[i][8] = dark;
    }

    // Balance penalty + adjacent same color check
    let darkCount = 0;
    let runPenalty = 0;
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 0; c < size; c++) {
        if (grid[r][c]) darkCount++;
        if (c > 0 && grid[r][c] === grid[r][c - 1]) {
          run++;
          if (run === 5) runPenalty += 3;
          else if (run > 5) runPenalty += 1;
        } else {
          run = 1;
        }
      }
    }
    const pct = Math.abs((darkCount * 100) / (size * size) - 50);
    return { grid, penalty: runPenalty + pct * 2 };
  };

  const m0 = applyMaskAndScore(0);
  const m2 = applyMaskAndScore(2);
  const chosen = m0.penalty <= m2.penalty ? m0.grid : m2.grid;

  return {
    size,
    version: spec.version,
    modules: chosen,
  };
}

export function buildQrSvgMarkup(text: string, pxSize = 180): string {
  const { size, modules } = generateQrMatrix(text);
  const quiet = 2;
  const total = size + quiet * 2;
  const rects: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (modules[r][c]) {
        rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="#09090B" />`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${pxSize}" height="${pxSize}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#FFFFFF" />${rects.join('')}</svg>`;
}
