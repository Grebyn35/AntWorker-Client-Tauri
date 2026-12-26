import { afterEach, expect, test } from 'vitest';
import { followRegion, formatPercent, formatSize } from './index';

afterEach(() => followRegion(null));

test('components_046_a_size_reads_in_a_unit_until_it_rounds_to_a_thousand_of_it', () => {
  followRegion('US');

  expect([0, 1, 999, 1_000, 48_400, 999_499].map(formatSize)).toEqual([
    '0 B',
    '1 B',
    '999 B',
    '1 KB',
    '48 KB',
    '999 KB',
  ]);
  expect(
    [999_500, 1_200_000, 3_000_000, 999_949_999, 999_950_000, 2_550_000_000_000].map(formatSize),
  ).toEqual(['1 MB', '1.2 MB', '3 MB', '999.9 MB', '1 GB', '2,550 GB']);
  expect(formatSize(3_440_000_000)).toBe('3.4 GB');
});

test('components_046_the_number_of_a_size_reads_as_the_devices_region_writes_one', () => {
  followRegion('SE');
  const sweden = formatSize(1_200_000);
  followRegion(null);

  expect([sweden, formatSize(1_200_000)]).toEqual(['1,2 MB', '1.2 MB']);
});

test('components_050_how_much_of_a_file_went_reads_as_the_devices_region_writes_a_percent', () => {
  followRegion('US');
  const us = [0, 34, 100].map(formatPercent);
  followRegion('SE');

  expect([us, formatPercent(34)]).toEqual([['0%', '34%', '100%'], '34\u00a0%']);
});
