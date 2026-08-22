/**
 * Minimal self-contained QR code encoder (byte mode, error-correction
 * level L only, no external network dependency). Adapted/condensed from
 * the public-domain algorithm popularized by Kazuhiko Arase's
 * `qrcode-generator`. Good enough for short URLs like campaign share
 * links -- not a general-purpose QR library.
 */

const PAD0 = 0xec;
const PAD1 = 0x11;

// [total data codewords, ec codewords per block, blocks] for EC level L,
// indexed by version 1..40.
const RS_BLOCK_TABLE: [number, number, number][] = [
  [19, 7, 1], [34, 10, 1], [55, 15, 1], [80, 20, 1], [108, 26, 1],
  [136, 18, 2], [156, 20, 2], [194, 24, 2], [232, 30, 2], [274, 18, 4],
  [324, 20, 4], [370, 24, 4], [428, 26, 4], [461, 30, 4], [523, 22, 6],
  [589, 24, 6], [647, 28, 6], [721, 30, 6], [795, 28, 8], [861, 30, 8],
  [932, 30, 8], [1006, 26, 10], [1094, 28, 8], [1174, 30, 8], [1276, 30, 11],
  [1370, 30, 8], [1468, 30, 10], [1531, 30, 8], [1631, 30, 9], [1735, 30, 8],
];

function bytesToUtf8(str: string): number[] {
  return Array.from(new TextEncoder().encode(str));
}

class BitBuffer {
  bits: number[] = [];
  put(num: number, length: number) {
    for (let i = 0; i < length; i++) {
      this.bits.push((num >>> (length - i - 1)) & 1);
    }
  }
  get length() {
    return this.bits.length;
  }
}

class GaloisField {
  expTable = new Array(256);
  logTable = new Array(256);
  constructor() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      this.expTable[i] = x;
      this.logTable[x] = i;
      x <<= 1;
      if (x >= 256) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) this.expTable[i] = this.expTable[i - 255];
  }
  mul(a: number, b: number) {
    if (a === 0 || b === 0) return 0;
    return this.expTable[this.logTable[a] + this.logTable[b]];
  }
}
const GF = new GaloisField();

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= GF.mul(poly[j], 1);
      next[j + 1] ^= GF.mul(poly[j], GF.expTable[i]);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: number[], ecLen: number): number[] {
  const gen = rsGeneratorPoly(ecLen);
  const result = data.concat(new Array(ecLen).fill(0));
  for (let i = 0; i < data.length; i++) {
    const coef = result[i];
    if (coef === 0) continue;
    for (let j = 0; j < gen.length; j++) {
      result[i + j] ^= GF.mul(gen[j], coef);
    }
  }
  return result.slice(data.length);
}

function pickVersion(dataLen: number): number {
  for (let v = 1; v <= 30; v++) {
    const [totalData] = RS_BLOCK_TABLE[v - 1];
    // 4 bits mode + up to 16 bits length header, roughly 3 bytes overhead
    if (totalData - 3 >= dataLen) return v;
  }
  return 30;
}

function moduleCount(version: number): number {
  return 4 * version + 17;
}

export function generateQrMatrix(text: string): boolean[][] {
  const dataBytes = bytesToUtf8(text);
  const version = pickVersion(dataBytes.length);
  const [totalDataCodewords, ecPerBlock, numBlocks] = RS_BLOCK_TABLE[version - 1];

  const buffer = new BitBuffer();
  buffer.put(0b0100, 4); // byte mode
  const lengthBits = version < 10 ? 8 : 16;
  buffer.put(dataBytes.length, lengthBits);
  dataBytes.forEach((b) => buffer.put(b, 8));

  const totalDataBits = totalDataCodewords * 8;
  if (buffer.length + 4 <= totalDataBits) buffer.put(0, 4);
  while (buffer.length % 8 !== 0) buffer.bits.push(0);
  let padToggle = true;
  while (buffer.length < totalDataBits) {
    buffer.put(padToggle ? PAD0 : PAD1, 8);
    padToggle = !padToggle;
  }

  const dataCodewords: number[] = [];
  for (let i = 0; i < buffer.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | buffer.bits[i + j];
    dataCodewords.push(byte);
  }

  const perBlockData = Math.floor(totalDataCodewords / numBlocks);
  const extraBlocks = totalDataCodewords % numBlocks;
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (let b = 0; b < numBlocks; b++) {
    const len = perBlockData + (b < numBlocks - extraBlocks ? 0 : 1);
    const block = dataCodewords.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(block);
    ecBlocks.push(rsEncode(block, ecPerBlock));
  }

  const interleaved: number[] = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) if (i < block.length) interleaved.push(block[i]);
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const block of ecBlocks) interleaved.push(block[i]);
  }

  return renderMatrix(version, interleaved);
}

function renderMatrix(version: number, codewords: number[]): boolean[][] {
  const n = moduleCount(version);
  const matrix: (boolean | null)[][] = Array.from({ length: n }, () => new Array(n).fill(null));
  const reserved: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));

  const placeFinder = (row: number, col: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = row + r;
        const cc = col + c;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const isSquare =
          (r >= 0 && r <= 6 && (c === 0 || c === 6)) ||
          (c >= 0 && c <= 6 && (r === 0 || r === 6)) ||
          (r >= 2 && r <= 4 && c >= 2 && c <= 4);
        matrix[rr][cc] = isSquare;
        reserved[rr][cc] = true;
      }
    }
  };
  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // timing patterns
  for (let i = 8; i < n - 8; i++) {
    matrix[6][i] = i % 2 === 0;
    reserved[6][i] = true;
    matrix[i][6] = i % 2 === 0;
    reserved[i][6] = true;
  }

  // dark module
  matrix[n - 8][8] = true;
  reserved[n - 8][8] = true;

  // reserve format info areas
  for (let i = 0; i < 9; i++) {
    reserved[8][i] = true;
    reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][n - 1 - i] = true;
    reserved[n - 1 - i][8] = true;
  }

  // alignment patterns (versions >= 2)
  if (version >= 2) {
    const positions = alignmentPositions(version);
    for (const row of positions) {
      for (const col of positions) {
        if ((row === 6 && col === 6) || (row === 6 && col === n - 7) || (row === n - 7 && col === 6)) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const on = r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0);
            matrix[row + r][col + c] = on;
            reserved[row + r][col + c] = true;
          }
        }
      }
    }
  }

  // place data bits in zig-zag, skipping reserved cells
  const bits: number[] = [];
  codewords.forEach((byte) => {
    for (let i = 7; i >= 0; i--) bits.push((byte >>> i) & 1);
  });
  let bitIndex = 0;
  let dir = -1;
  let col = n - 1;
  while (col > 0) {
    if (col === 6) col--;
    for (let i = 0; i < n; i++) {
      const row = dir < 0 ? n - 1 - i : i;
      for (const c of [col, col - 1]) {
        if (!reserved[row][c]) {
          const bit = bitIndex < bits.length ? bits[bitIndex] : 0;
          bitIndex++;
          const masked = (row + c) % 2 === 0 ? bit ^ 1 : bit;
          matrix[row][c] = masked === 1;
        }
      }
    }
    dir = -dir;
    col -= 2;
  }

  // format info for EC level L (bits 01) with mask pattern 0
  const formatBits = computeFormatBits();
  for (let i = 0; i < 6; i++) matrix[8][i] = ((formatBits >> i) & 1) === 1;
  matrix[8][7] = ((formatBits >> 6) & 1) === 1;
  matrix[8][8] = ((formatBits >> 7) & 1) === 1;
  matrix[7][8] = ((formatBits >> 8) & 1) === 1;
  for (let i = 9; i < 15; i++) matrix[14 - i][8] = ((formatBits >> i) & 1) === 1;
  for (let i = 0; i < 8; i++) matrix[n - 1 - i][8] = ((formatBits >> i) & 1) === 1;
  for (let i = 8; i < 15; i++) matrix[8][n - 15 + i] = ((formatBits >> i) & 1) === 1;

  return matrix.map((row) => row.map((cell) => cell === true));
}

function alignmentPositions(version: number): number[] {
  if (version === 1) return [];
  const n = moduleCount(version);
  const first = 6;
  const last = n - 7;
  const count = Math.floor(version / 7) + 2;
  const step = Math.ceil((last - first) / (count - 1) / 2) * 2;
  const positions = [first];
  for (let p = last; p > first; p -= step) positions.unshift(p);
  return Array.from(new Set(positions)).sort((a, b) => a - b);
}

function computeFormatBits(): number {
  // EC level L = 01, mask pattern = 000
  const data = 0b01000;
  let d = data << 10;
  const gen = 0b10100110111;
  let temp = d;
  while (bitLength(temp) - bitLength(gen) >= 0) {
    temp ^= gen << (bitLength(temp) - bitLength(gen));
  }
  const format = (data << 10) | temp;
  return format ^ 0b101010000010010;
}

function bitLength(n: number): number {
  let len = 0;
  while (n > 0) {
    len++;
    n >>>= 1;
  }
  return len;
}
