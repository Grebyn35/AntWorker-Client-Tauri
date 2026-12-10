// The modules of a QR code (ISO/IEC 18004) for a text, in byte mode, at the smallest of the 40
// versions that holds it, as the kit's script encodes one (ADR-0028): the encoding is that of
// Project Nayuki's QR Code generator library, release 1.8.0 (MIT), as the kit's script holds it,
// whose notice is in `src/components/licenses/qr-code-generator.txt`.

/** How much of the code may be lost and still be read: about 7, 15, 25 or 30 percent. */
export type Level = 'L' | 'M' | 'Q' | 'H';

/** The tables of a level, by version, from 1 to 40 (at index 0, nothing). */
interface LevelTable {
  /** The level's two bits in the format's word. */
  readonly formatBits: number;
  /** How many codewords of error correction each block holds. */
  readonly eccCodewords: readonly number[];
  /** How many blocks the codewords stand in. */
  readonly eccBlocks: readonly number[];
}

/** The tables of `level`. */
function tableOf(level: Level): LevelTable {
  switch (level) {
    case 'L':
      return {
        formatBits: 1,
        eccCodewords: [
          -1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30,
          26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
        ],
        eccBlocks: [
          -1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15,
          16, 17, 18, 19, 19, 20, 21, 22, 24, 25,
        ],
      };
    case 'M':
      return {
        formatBits: 0,
        eccCodewords: [
          -1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28,
          28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
        ],
        eccBlocks: [
          -1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25,
          26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49,
        ],
      };
    case 'Q':
      return {
        formatBits: 3,
        eccCodewords: [
          -1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30,
          30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
        ],
        eccBlocks: [
          -1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34,
          35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68,
        ],
      };
    case 'H':
      return {
        formatBits: 2,
        eccCodewords: [
          -1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30,
          30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
        ],
        eccBlocks: [
          -1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37,
          40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81,
        ],
      };
  }
}

/** How many modules of `version` hold data and its error correction. */
function rawModules(version: number): number {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const align = Math.floor(version / 7) + 2;
    result -= (25 * align - 10) * align - 55;
    if (version >= 7) {
      result -= 36;
    }
  }
  return result;
}

/** How many codewords of data `version` holds at the level of `table`. */
function dataCodewords(version: number, table: LevelTable): number {
  const ecc = (table.eccCodewords[version] ?? 0) * (table.eccBlocks[version] ?? 0);
  return Math.floor(rawModules(version) / 8) - ecc;
}

/** `x` times `y` in the field of 256 elements that the error correction counts in. */
function gfMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

/** The divisor of Reed and Solomon's code of `degree`. */
function rsDivisor(degree: number): number[] {
  const result: number[] = Array.from({ length: degree - 1 }, () => 0);
  result.push(1);
  let root = 1;
  for (let j = 0; j < degree; j++) {
    for (let k = 0; k < result.length; k++) {
      result[k] = gfMultiply(result[k] ?? 0, root) ^ (k + 1 < result.length ? (result[k + 1] ?? 0) : 0);
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

/** The codewords of error correction of `data`, for `divisor`. */
function rsRemainder(data: readonly number[], divisor: readonly number[]): number[] {
  const result = divisor.map(() => 0);
  for (const byte of data) {
    const factor = byte ^ (result.shift() ?? 0);
    result.push(0);
    divisor.forEach((coefficient, i) => {
      result[i] = (result[i] ?? 0) ^ gfMultiply(coefficient, factor);
    });
  }
  return result;
}

/** The smallest version that holds `length` bytes at the level of `table`, or `null` for none. */
function versionFor(length: number, table: LevelTable): number | null {
  for (let version = 1; version <= 40; version++) {
    const needed = 4 + (version < 10 ? 8 : 16) + length * 8;
    if (needed <= dataCodewords(version, table) * 8) {
      return version;
    }
  }
  return null;
}

/** The codewords of data of `bytes` in byte mode, padded to what `version` holds. */
function dataOf(bytes: Uint8Array, version: number, table: LevelTable): number[] {
  const capacityBits = dataCodewords(version, table) * 8;
  const bits: number[] = [];
  const append = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) {
      bits.push((value >>> i) & 1);
    }
  };
  append(4, 4);
  append(bytes.length, version < 10 ? 8 : 16);
  for (const byte of bytes) {
    append(byte, 8);
  }
  append(0, Math.min(4, capacityBits - bits.length));
  append(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < capacityBits; pad ^= 0xec ^ 0x11) {
    append(pad, 8);
  }
  const data: number[] = [];
  for (let at = 0; at < bits.length; at += 8) {
    data.push(bits.slice(at, at + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
  }
  return data;
}

/** `data` in its blocks, each with its error correction, the blocks' codewords interleaved. */
function codewordsOf(data: readonly number[], version: number, table: LevelTable): number[] {
  const blockCount = table.eccBlocks[version] ?? 1;
  const eccLength = table.eccCodewords[version] ?? 0;
  const rawCodewords = Math.floor(rawModules(version) / 8);
  const shortBlocks = blockCount - (rawCodewords % blockCount);
  const shortLength = Math.floor(rawCodewords / blockCount);
  const divisor = rsDivisor(eccLength);
  const blocks: number[][] = [];
  for (let i = 0, k = 0; i < blockCount; i++) {
    const chunk = data.slice(k, k + shortLength - eccLength + (i < shortBlocks ? 0 : 1));
    k += chunk.length;
    const ecc = rsRemainder(chunk, divisor);
    if (i < shortBlocks) {
      chunk.push(0);
    }
    blocks.push(chunk.concat(ecc));
  }
  const codewords: number[] = [];
  for (let col = 0; col < (blocks[0]?.length ?? 0); col++) {
    blocks.forEach((block, row) => {
      if (col !== shortLength - eccLength || row >= shortBlocks) {
        codewords.push(block[col] ?? 0);
      }
    });
  }
  return codewords;
}

/** The modules of a code as they are drawn: which are dark, and which the patterns hold. */
class Grid {
  readonly size: number;
  private readonly dark: boolean[];
  private readonly reserved: boolean[];

  constructor(size: number) {
    this.size = size;
    this.dark = Array.from({ length: size * size }, () => false);
    this.reserved = Array.from({ length: size * size }, () => false);
  }

  /** Whether the module at `x`, `y` is dark. */
  isDark(x: number, y: number): boolean {
    return this.dark[y * this.size + x] === true;
  }

  /** Whether a pattern holds the module at `x`, `y`, so that no data goes there. */
  isReserved(x: number, y: number): boolean {
    return this.reserved[y * this.size + x] === true;
  }

  /** Makes the module at `x`, `y` dark or light, as a module of data. */
  put(x: number, y: number, dark: boolean): void {
    this.dark[y * this.size + x] = dark;
  }

  /** Makes the module at `x`, `y` dark or light, as a module of a pattern. */
  set(x: number, y: number, dark: boolean): void {
    this.put(x, y, dark);
    this.reserved[y * this.size + x] = true;
  }

  /** The rows of modules, each dark one `true`. */
  rows(): boolean[][] {
    return Array.from({ length: this.size }, (_, y) =>
      Array.from({ length: this.size }, (_, x) => this.isDark(x, y)),
    );
  }
}

/** Draws the timing lines, the three finders and the alignment patterns of `version` on `grid`. */
function drawPatterns(grid: Grid, version: number): void {
  const size = grid.size;
  for (let t = 0; t < size; t++) {
    grid.set(6, t, t % 2 === 0);
    grid.set(t, 6, t % 2 === 0);
  }
  const finder = (centerX: number, centerY: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        const [x, y] = [centerX + dx, centerY + dy];
        if (x >= 0 && x < size && y >= 0 && y < size) {
          grid.set(x, y, distance !== 2 && distance !== 4);
        }
      }
    }
  };
  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);
  const positions: number[] = [];
  if (version > 1) {
    const count = Math.floor(version / 7) + 2;
    const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
    positions.push(6);
    for (let at = size - 7; positions.length < count; at -= step) {
      positions.splice(1, 0, at);
    }
  }
  const last = positions.length - 1;
  positions.forEach((alignX, i) => {
    positions.forEach((alignY, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) {
        return;
      }
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          grid.set(alignX + dx, alignY + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    });
  });
}

/** Draws the format's word of `table`'s level and `mask` on `grid`, with its dark module. */
function drawFormat(grid: Grid, table: LevelTable, mask: number): void {
  const size = grid.size;
  const value = (table.formatBits << 3) | mask;
  let rem = value;
  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  const format = ((value << 10) | rem) ^ 0x5412;
  const bit = (i: number) => ((format >>> i) & 1) !== 0;
  for (let i = 0; i <= 5; i++) {
    grid.set(8, i, bit(i));
  }
  grid.set(8, 7, bit(6));
  grid.set(8, 8, bit(7));
  grid.set(7, 8, bit(8));
  for (let i = 9; i < 15; i++) {
    grid.set(14 - i, 8, bit(i));
  }
  for (let i = 0; i < 8; i++) {
    grid.set(size - 1 - i, 8, bit(i));
  }
  for (let i = 8; i < 15; i++) {
    grid.set(8, size - 15 + i, bit(i));
  }
  grid.set(8, size - 8, true);
}

/** Draws the two copies of the version's word on `grid`, which versions from 7 have. */
function drawVersion(grid: Grid, version: number): void {
  if (version < 7) {
    return;
  }
  let rem = version;
  for (let i = 0; i < 12; i++) {
    rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  }
  const bits = (version << 12) | rem;
  for (let i = 0; i < 18; i++) {
    const dark = ((bits >>> i) & 1) !== 0;
    const [a, b] = [grid.size - 11 + (i % 3), Math.floor(i / 3)];
    grid.set(a, b, dark);
    grid.set(b, a, dark);
  }
}

/** Puts `codewords` in the modules that no pattern holds, in the zigzag from the bottom right. */
function drawData(grid: Grid, codewords: readonly number[]): void {
  const size = grid.size;
  let index = 0;
  let right = size - 1;
  while (right >= 1) {
    if (right === 6) {
      right = 5;
    }
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!grid.isReserved(x, y) && index < codewords.length * 8) {
          grid.put(x, y, (((codewords[index >>> 3] ?? 0) >>> (7 - (index & 7))) & 1) !== 0);
          index++;
        }
      }
    }
    right -= 2;
  }
}

/** Whether `mask` flips the module at `x`, `y`. */
function masked(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

/** Flips each module of data on `grid` that `mask` flips: a second call undoes the first. */
function applyMask(grid: Grid, mask: number): void {
  for (let y = 0; y < grid.size; y++) {
    for (let x = 0; x < grid.size; x++) {
      if (!grid.isReserved(x, y) && masked(mask, x, y)) {
        grid.put(x, y, !grid.isDark(x, y));
      }
    }
  }
}

/** The run of modules that looks like a finder, which costs a code its readability. */
const FINDER_LIKE = [true, false, true, true, true, false, true, false, false, false, false];

/** What the runs and the finder-like stretches of one line of `size` modules, read by `at`, cost. */
function linePenalty(size: number, at: (i: number) => boolean): number {
  let score = 0;
  let run = 1;
  for (let i = 1; i < size; i++) {
    if (at(i) === at(i - 1)) {
      run++;
      if (run === 5) {
        score += 3;
      } else if (run > 5) {
        score++;
      }
    } else {
      run = 1;
    }
  }
  for (let start = 0; start + 11 <= size; start++) {
    const forward = FINDER_LIKE.every((dark, p) => at(start + p) === dark);
    const backward = FINDER_LIKE.every((dark, p) => at(start + 10 - p) === dark);
    score += (forward ? 40 : 0) + (backward ? 40 : 0);
  }
  return score;
}

/** What `grid` costs to read: its runs, its finder-like stretches, its blocks and its balance. */
function penalty(grid: Grid): number {
  const size = grid.size;
  let score = 0;
  let darkCount = 0;
  for (let y = 0; y < size; y++) {
    score += linePenalty(size, (i) => grid.isDark(i, y));
    score += linePenalty(size, (i) => grid.isDark(y, i));
    for (let x = 0; x < size; x++) {
      const dark = grid.isDark(x, y);
      darkCount += dark ? 1 : 0;
      const block =
        x + 1 < size &&
        y + 1 < size &&
        dark === grid.isDark(x + 1, y) &&
        dark === grid.isDark(x, y + 1) &&
        dark === grid.isDark(x + 1, y + 1);
      score += block ? 3 : 0;
    }
  }
  const total = size * size;
  return score + (Math.ceil(Math.abs(darkCount * 20 - total * 10) / total) - 1) * 10;
}

/**
 * The modules of a QR code of `text`, as UTF-8, at `level`: its rows, each dark module `true`,
 * with the mask that costs least, or `null` where no version holds the text.
 */
export function qrMatrix(text: string, level: Level): boolean[][] | null {
  const table = tableOf(level);
  const bytes = new TextEncoder().encode(text);
  const version = versionFor(bytes.length, table);
  if (version === null) {
    return null;
  }
  const grid = new Grid(version * 4 + 17);
  drawPatterns(grid, version);
  drawFormat(grid, table, 0);
  drawVersion(grid, version);
  drawData(grid, codewordsOf(dataOf(bytes, version, table), version, table));
  let best = 0;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < 8; mask++) {
    applyMask(grid, mask);
    drawFormat(grid, table, mask);
    const score = penalty(grid);
    if (score < bestScore) {
      bestScore = score;
      best = mask;
    }
    applyMask(grid, mask);
  }
  applyMask(grid, best);
  drawFormat(grid, table, best);
  return grid.rows();
}
