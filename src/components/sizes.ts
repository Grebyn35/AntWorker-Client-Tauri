// The functions that write how large a file is, in the window's words, and how much of it went, each
// with its number as the device's region writes one (UI-12).

import { dateLocale } from './dates';
import { say } from './words';

/** A unit of a size: what writes a number of it, and to how many decimals the number reads. */
interface Unit {
  readonly written: (count: string) => string;
  readonly decimals: 0 | 1;
}

/** The units, each a thousand of the one before. */
const UNITS: readonly [Unit, ...Unit[]] = [
  { written: say.inBytes, decimals: 0 },
  { written: say.inKilobytes, decimals: 0 },
  { written: say.inMegabytes, decimals: 1 },
  { written: say.inGigabytes, decimals: 1 },
];

/** `count` rounded to `decimals` decimals. */
function rounded(count: number, { decimals }: Unit): number {
  const scale = 10 ** decimals;
  return Math.round(count * scale) / scale;
}

/**
 * Writes `bytes`, the size of a file, in a unit up to a thousand of it once the number is rounded,
 * and from there in the next: as `512 B` and `48 KB`, whole, and as `1.2 MB` and `3.4 GB`, to one decimal, or whole
 * where the decimal is 0. A unit is a thousand of the one before, and gigabytes are the largest.
 */
export function formatSize(bytes: number): string {
  let [unit] = UNITS;
  let count = bytes;
  for (const next of UNITS.slice(1)) {
    if (rounded(count, unit) < 1_000) {
      break;
    }
    unit = next;
    count /= 1_000;
  }
  return unit.written(new Intl.NumberFormat(dateLocale()).format(rounded(count, unit)));
}

/** Writes `percent`, how many percent of a file went, as `34%`. */
export function formatPercent(percent: number): string {
  return new Intl.NumberFormat(dateLocale(), { style: 'percent' }).format(percent / 100);
}
