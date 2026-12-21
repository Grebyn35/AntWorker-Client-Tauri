import { createHash } from 'node:crypto';
import { screen } from '@testing-library/dom';
import { expect, test } from 'vitest';
import { draw } from '../../tests/window/draw';
import { expectAccessible } from '../../tests/window/page';
import { QrCode } from './index';
import type { Level } from './qr-matrix';

/**
 * A code that the kit's script draws: the length of its text of `textOf`, in bytes, its version,
 * and the digest of its modules of `modulesOf` by SHA-256. The kit's `qrMatrix`, in its compiled
 * script, drew each, and Project Nayuki's QR Code generator 1.8.0 draws each the same at its
 * version and its mask.
 */
interface Code {
  readonly bytes: number;
  readonly version: number;
  readonly sha256: string;
}

/** The longest text that each version up to 10 holds at the level `M`. */
const SMALL_VERSIONS: readonly Code[] = [
  { bytes: 14, version: 1, sha256: '428b5f951fa71bd8d01cfc417720c2a9360e43097e3dc72dc35e95006713d336' },
  { bytes: 26, version: 2, sha256: '6731bad2c0c5909d1e10613dcbe62a8ef97dc17b63f3db16ca6c306af30bac74' },
  { bytes: 42, version: 3, sha256: '3fd1004fd51c82fa2d0ad3ebd6df5ccec820446ed01ba32b485a79d41ba022d8' },
  { bytes: 62, version: 4, sha256: '0211e10e6073062078e00c4bbfe4ab2898dcaba1b87086626075605bc39be737' },
  { bytes: 84, version: 5, sha256: '3a58e2a163cbd3be0a41ff77fa8f7d45ee165442be09ccc50094625634acb693' },
  { bytes: 106, version: 6, sha256: '3d0ffb03e528558129d43e76f01c788a1387fd10bf30d003b7ecc57ab55e792c' },
  { bytes: 122, version: 7, sha256: '2220af19bd7896b7bc0a57675fd5f802227d8b90fd6a8953142433c63298d89f' },
  { bytes: 152, version: 8, sha256: '35bf023638c8f0fbaa5489dab36938db43d0d8176c20a2ef1e6b36ede5981083' },
  { bytes: 180, version: 9, sha256: '92948a900fff704599ee46de25d1c9e85124b735174aa96e44b6b215fa903bd8' },
  { bytes: 213, version: 10, sha256: '900f871b7e1be5f7d7caba1da250e4fc2bddc33ff74c4fff5daa96646132a2cb' },
];

/**
 * The longest text that versions 14, 21, 28 and 35 hold at `M`, the first of each count of
 * alignment patterns in a row past 3, and version 32, whose patterns stand at a step of their own.
 */
const LARGE_VERSIONS: readonly Code[] = [
  { bytes: 362, version: 14, sha256: '7b98eea4df8172bbe2ae6dfc893b627d0a1ba117244351619c28a6ae1d03dd7b' },
  { bytes: 711, version: 21, sha256: '4c1819f62a4a0baad43f6ab9fa9d2ffff6e0d3f0ab223362912817a02751cdea' },
  { bytes: 1190, version: 28, sha256: 'cf9ebbe2fe8a818dddc88a9e1237a25409a990a43d06a5891043ce6d839b86c9' },
  { bytes: 1538, version: 32, sha256: 'e28923e38982b5f4652127dde2cc1a4df9f9e2979ed0cbd9f06c382ae1cab52c' },
  { bytes: 1809, version: 35, sha256: '4dd772b900cfc42173faf01378eb7f4736a5804ad81c4497dc69b16efcb2313f' },
];

/** A byte more than the longest text that versions 1, 9 and 10 hold at `M`. */
const ONE_BYTE_MORE: readonly Code[] = [
  { bytes: 15, version: 2, sha256: '70f233cd9557e09e6ec9f45bd908ce5d846a12ae29342c9a35198d2a6a6fa1b3' },
  { bytes: 181, version: 10, sha256: 'a9d0e2987cf59851075de667081c120655eb0f5b7b3e308311976a27abe6e92f' },
  { bytes: 214, version: 11, sha256: 'a5772557fb4e841454b542bb4bcd255bdd8e7d890f79471f436ed7f87b7bdf8a' },
];

/**
 * The longest text that a version holds at each level but `M`, among them codes of the masks 0
 * and 5, which no code of `M` above takes.
 */
const AT_LEVELS: readonly (Code & { readonly level: Level })[] = [
  {
    level: 'L',
    bytes: 17,
    version: 1,
    sha256: '0ac7d06d54a4a336c13998cfdbf18fb701e99836404e0ad4d414463bb58d9afc',
  },
  {
    level: 'L',
    bytes: 367,
    version: 12,
    sha256: 'b4324265c5fe18d459e0a78b6d674e257111a46389b00cf2761fc1214db0df45',
  },
  {
    level: 'Q',
    bytes: 20,
    version: 2,
    sha256: '9cd2bda376158cac5804ea4385f1ac5448d3d1dd7fb82a404f54965e46d190e0',
  },
  {
    level: 'Q',
    bytes: 241,
    version: 13,
    sha256: '9a8fe3b33c29b5341643f909f2828d0429c028aea4e6d250a24bcd5e67155fd6',
  },
  {
    level: 'H',
    bytes: 119,
    version: 10,
    sha256: 'bcfb884c59bf3d00945d173eaa341450231e4269b295a71f0b0ef9df3c296250',
  },
  {
    level: 'H',
    bytes: 280,
    version: 17,
    sha256: '66d4aa24d4cfb85570c80f75239c7731a4d3cfd53bad794be4c697038b7156af',
  },
];

/** A text of `length` characters, each of one byte as UTF-8, the same for the same length. */
function textOf(length: number): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789:/?=&%.';
  let state = 1;
  let text = '';
  for (let at = 0; at < length; at++) {
    state = (state * 69069 + 1) % 4294967296;
    text += alphabet[Math.floor(state / 65536) % alphabet.length];
  }
  return text;
}

/**
 * Texts at `M` of which a small change of the kit's count of the penalties chooses another mask:
 * of 36 and 48 bytes, and of 37 bytes of 0, which leave each mask a share of dark modules of its
 * own.
 */
const CLOSE_MASKS: readonly { readonly text: string; readonly version: number; readonly sha256: string }[] = [
  {
    text: textOf(36),
    version: 3,
    sha256: '0cc319213031695b6f52b773da9f7e9aa96a3c7b6f203bdba5179483e6b5a8b8',
  },
  {
    text: textOf(48),
    version: 4,
    sha256: '7bf660b36be017a739df6082a7ac6537f1482784393bb8d9a5a3f7ac8b036a8c',
  },
  {
    text: '\u0000'.repeat(37),
    version: 3,
    sha256: '8b7137cdcc12424be791e091c6eabf3858121217b698525a8ad44eb7ed285a51',
  },
];

/** The path that draws the dark modules of the QR code on the page. */
function path(): string {
  return screen.getByRole('img').querySelector('path')?.getAttribute('d') ?? '';
}

/**
 * The modules that the QR code on the page draws, inside a quiet zone of `quiet` modules on each
 * side of its view box: its version, and the digest by SHA-256 of its rows, each of a `1` for a
 * dark module and a `0` for a light one, joined by line feeds. It fails where the path draws
 * anything but squares of one module, or a square in the quiet zone.
 */
function modulesOf(quiet: number): { version: number; sha256: string } {
  const box = screen
    .getByRole('img')
    .getAttribute('viewBox')
    ?.match(/^0 0 (\d+) \1$/);
  const side = Number(box?.[1]) - 2 * quiet;
  const squares = [...path().matchAll(/M(\d+) (\d+)h1v1h-1z/g)];
  expect(squares.map((square) => square[0]).join('')).toBe(path());
  const rows = Array.from({ length: side }, () => Array.from({ length: side }, () => '0'));
  for (const [, x, y] of squares) {
    const row = rows[Number(y) - quiet];
    expect(row?.[Number(x) - quiet]).toBe('0');
    row?.splice(Number(x) - quiet, 1, '1');
  }
  const text = rows.map((row) => row.join('')).join('\n');
  return { version: (side - 17) / 4, sha256: createHash('sha256').update(text).digest('hex') };
}

test('components_028_a_qr_code_of_a_text_that_no_version_holds_draws_an_empty_tile_at_its_size', async () => {
  const { root } = draw(<QrCode value={'x'.repeat(3000)} size={200} />);

  expect(path()).toBe('');
  expect(screen.getByRole('img').getAttribute('width')).toBe('200');
  expect(screen.getByRole('img').getAttribute('height')).toBe('200');
  await expectAccessible(root);
});

test('components_028_the_longest_text_that_version_40_holds_at_its_level_draws_its_modules_and_one_byte_more_an_empty_tile', () => {
  const { redraw } = draw(<QrCode value={textOf(2331)} />);
  expect(modulesOf(4)).toEqual({
    version: 40,
    sha256: 'c2ad13495450e3f1be4b300e3d1f031672c8eb4366aa60ae623aaf99ebf8a515',
  });

  redraw(<QrCode value={textOf(2332)} />);
  expect(path()).toBe('');

  redraw(<QrCode value={textOf(1274)} level="H" />);
  expect(path()).toBe('');
});

test('components_028_a_qr_code_of_a_text_that_a_version_holds_draws_the_modules_of_that_text', async () => {
  const { root, redraw } = draw(<QrCode value="otpauth://totp/Northwind:ava?secret=JBSWY3DPEHPK3PXP" />);
  const first = path();
  await expectAccessible(root);

  redraw(<QrCode value="otpauth://totp/Northwind:omar?secret=KRSXG5CTMVRXEZLU" />);

  expect(first).not.toBe('');
  expect(path()).not.toBe('');
  expect(path()).not.toBe(first);
});

test('components_028_a_qr_code_draws_the_modules_that_the_kits_script_draws_at_the_smallest_version_that_holds_its_text', () => {
  const { redraw } = draw(null);
  for (const code of [...SMALL_VERSIONS, ...ONE_BYTE_MORE]) {
    redraw(<QrCode value={textOf(code.bytes)} />);

    expect(modulesOf(4), `${code.bytes} bytes`).toEqual({ version: code.version, sha256: code.sha256 });
  }
});

test('components_028_a_qr_code_of_a_large_version_draws_the_modules_that_the_kits_script_draws', () => {
  const { redraw } = draw(null);
  for (const code of LARGE_VERSIONS) {
    redraw(<QrCode value={textOf(code.bytes)} />);

    expect(modulesOf(4), `${code.bytes} bytes`).toEqual({ version: code.version, sha256: code.sha256 });
  }
});

test('components_028_a_qr_code_draws_the_modules_that_the_kits_script_draws_at_the_level_that_it_is_given', () => {
  const { redraw } = draw(null);
  for (const code of [...AT_LEVELS, { ...(SMALL_VERSIONS[0] as Code), level: 'M' as const }]) {
    redraw(<QrCode value={textOf(code.bytes)} level={code.level} />);

    expect(modulesOf(4), `${code.bytes} bytes at ${code.level}`).toEqual({
      version: code.version,
      sha256: code.sha256,
    });
  }
});

test('components_028_a_qr_code_takes_the_mask_that_the_kits_count_of_the_penalties_finds_cheapest', () => {
  const { redraw } = draw(null);
  for (const code of CLOSE_MASKS) {
    redraw(<QrCode value={code.text} />);

    expect(modulesOf(4), `${code.text.length} characters`).toEqual({
      version: code.version,
      sha256: code.sha256,
    });
  }
});

test('components_028_a_qr_code_encodes_its_text_as_utf_8_whose_bytes_choose_its_version', () => {
  const { redraw } = draw(<QrCode value={'å'.repeat(7)} />);
  expect(modulesOf(4)).toEqual({
    version: 1,
    sha256: 'e8cf39a2a34e5a81f3032f28b47faf8a463e46378e22e686658087ada9ecb55f',
  });

  redraw(<QrCode value={`${'å'.repeat(7)}a`} />);
  expect(modulesOf(4)).toEqual({
    version: 2,
    sha256: '1e97d8515cb1e11c276be547513ea232c69f893af7ada4d462260287a1882476',
  });
});

test('components_028_a_qr_code_stands_in_a_quiet_zone_of_4_modules_or_of_the_margin_that_it_is_given_and_of_none_below_0', () => {
  const smallest = { version: 1, sha256: SMALL_VERSIONS[0]?.sha256 };
  const { redraw } = draw(<QrCode value={textOf(14)} />);
  expect(modulesOf(4)).toEqual(smallest);

  redraw(<QrCode value={textOf(14)} margin={2} />);
  expect(modulesOf(2)).toEqual(smallest);

  redraw(<QrCode value={textOf(14)} margin={-3} />);
  expect(modulesOf(0)).toEqual(smallest);
});
