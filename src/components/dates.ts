// The one function that writes a date or a time, as the device's region writes it, and how far off
// a time is, in the window's words (UI-12).

import { language } from './language';
import { say } from './words';

/** A minute, an hour and a day, in milliseconds. */
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * The locale of what `formatDate` writes: the window's language, with the device's region, as
 * `en-SE`, or the language alone while the device names no region.
 */
let locale: string = language;

/**
 * Makes `formatDate` write in the form of `region`, the device's region as the shell names it,
 * such as `SE`, with the months' names in the window's language, or in the form of the language
 * alone, where `region` is `null`.
 */
export function followRegion(region: string | null): void {
  locale = region === null ? language : `${language}-${region}`;
}

/** The locale that `formatDate` writes in, in which `WindowLocale` has React Aria's parts write too. */
export function dateLocale(): string {
  return locale;
}

/** How a time is written: its day, its day and its time, its time with the seconds, or how far off it is from now. */
type DateForm = 'date' | 'dateTime' | 'moment' | 'until';

/**
 * Writes `at` in `form`, in the device's time zone: with the region `SE`, its day as
 * `3 Dec 2026`, its day and its time as the webview's `Intl` joins them, as `3 Dec 2026, 14:02`
 * where the window tests run, the same with its seconds, as `3 Dec 2026, 14:02:11`, and how far off it is as
 * `in 6 days`. How far off reads in minutes
 * while it is, rounded up to a whole minute, under 60 of them, in hours while it is, rounded up
 * to a whole hour, under 24 of them, and in days, rounded up to a whole day, from there, and
 * never less than 1 minute.
 */
export function formatDate(at: Date, form: DateForm): string {
  switch (form) {
    case 'date':
      return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(at);
    case 'dateTime':
      return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(at);
    case 'moment':
      return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium' }).format(at);
    case 'until':
      return until(at.getTime() - Date.now());
  }
}

/** How far off a time is that is `left` milliseconds from now. */
function until(left: number): string {
  const minutes = Math.max(1, Math.ceil(left / MINUTE));
  if (minutes < 60) {
    return say.inMinutes(minutes, written(minutes));
  }
  const hours = Math.ceil(left / HOUR);
  if (hours < 24) {
    return say.inHours(hours, written(hours));
  }
  const days = Math.ceil(left / DAY);
  return say.inDays(days, written(days));
}

/** `count` as the device's region writes a number. */
function written(count: number): string {
  return new Intl.NumberFormat(locale).format(count);
}
