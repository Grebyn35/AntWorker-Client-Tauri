import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { followRegion, formatDate } from './index';

/** 14:02 on 3 December 2026, in the time zone of the window tests' device, UTC (vite.config.ts). */
const AT = new Date(Date.UTC(2026, 11, 3, 14, 2));

/** A space that doesn't break, which the region `SE` puts between the thousands of a number. */
const SPACE = '\u00a0';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(AT);
});

afterEach(() => {
  vi.useRealTimers();
  followRegion(null);
});

/** How far off a time is that is `left` milliseconds from now. */
function until(left: number): string {
  return formatDate(new Date(AT.getTime() + left), 'until');
}

test('components_003_a_date_and_a_time_read_at_the_devices_time_zone', () => {
  followRegion('SE');
  const zone = process.env.TZ;
  // The device's time zone for this test alone, 9 hours ahead of UTC, which the others run at.
  process.env.TZ = 'Asia/Tokyo';
  try {
    expect(formatDate(AT, 'dateTime')).toBe('3 Dec 2026, 23:02');
    expect(formatDate(AT, 'moment')).toBe('3 Dec 2026, 23:02:00');
  } finally {
    process.env.TZ = zone;
  }
});

test('components_003_a_date_and_a_time_read_in_the_form_of_the_devices_region', () => {
  followRegion('SE');
  const written = () => (['date', 'dateTime', 'moment'] as const).map((form) => formatDate(AT, form));
  const sweden = written();
  followRegion('US');
  const states = written();

  expect(sweden).toEqual(['3 Dec 2026', '3 Dec 2026, 14:02', '3 Dec 2026, 14:02:00']);
  expect(states).toEqual(['Dec 3, 2026', 'Dec 3, 2026, 2:02 PM', 'Dec 3, 2026, 2:02:00 PM']);
});

test('components_004_where_the_device_names_no_region_a_date_reads_in_the_form_of_the_language_alone', () => {
  followRegion('SE');
  followRegion(null);

  expect([formatDate(AT, 'date'), formatDate(AT, 'dateTime')]).toEqual([
    'Dec 3, 2026',
    'Dec 3, 2026, 2:02 PM',
  ]);
});

test('components_005_how_far_off_a_time_is_reads_in_minutes_under_an_hour', () => {
  expect([until(MINUTE), until(12 * MINUTE), until(59 * MINUTE)]).toEqual([
    'in 1 minute',
    'in 12 minutes',
    'in 59 minutes',
  ]);
});

test('components_005_how_far_off_a_time_is_reads_in_hours_from_an_hour_to_under_a_day', () => {
  expect([until(HOUR), until(20 * HOUR), until(23 * HOUR)]).toEqual([
    'in 1 hour',
    'in 20 hours',
    'in 23 hours',
  ]);
});

test('components_005_how_far_off_a_time_is_reads_in_days_from_a_day', () => {
  expect([until(DAY), until(6 * DAY)]).toEqual(['in 1 day', 'in 6 days']);
});

test('components_005_how_far_off_a_time_is_is_rounded_up_to_its_unit', () => {
  expect([
    until(12 * MINUTE - SECOND),
    until(59 * MINUTE + SECOND),
    until(20 * HOUR - MINUTE),
    until(23 * HOUR + SECOND),
    until(5 * DAY + SECOND),
  ]).toEqual(['in 12 minutes', 'in 1 hour', 'in 20 hours', 'in 1 day', 'in 6 days']);
});

test('components_005_how_far_off_a_time_is_is_never_less_than_a_minute', () => {
  expect([until(SECOND), until(0), until(-6 * DAY)]).toEqual(['in 1 minute', 'in 1 minute', 'in 1 minute']);
});

test('components_005_how_far_off_a_time_is_holds_its_number_as_the_devices_region_writes_it', () => {
  followRegion('SE');
  const sweden = until(1500 * DAY);
  followRegion('US');
  const states = until(1500 * DAY);

  expect([sweden, states]).toEqual([`in 1${SPACE}500 days`, 'in 1,500 days']);
});
