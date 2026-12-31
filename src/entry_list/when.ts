// The spans of time by which the entries are filtered, and the moments that each asks the API for
// (`Dlg-10-Filters.dc.html`).

import type { ComponentProps } from 'react';
import { type DateField, formatDate } from '../components';
import { say } from './words';

/** A day of a date field, as React Aria gives it, or `null` while the field holds none. */
export type Day = NonNullable<ComponentProps<typeof DateField>['value']> | null;

/** The spans, by the value of the radio that chooses each. */
export type Span = 'any' | 'today' | 'seven' | 'thirty' | 'between';

/** The span that is chosen, with the two days of {@link Span}'s `between`, which stay as another is chosen. */
export interface When {
  readonly span: Span;
  readonly from: Day;
  readonly to: Day;
}

/** Any time, as the list shows at first. */
export const ANY_TIME: When = { span: 'any', from: null, to: null };

/** Each span, in the order of the boards, with its words. */
export const SPANS: readonly (readonly [Span, string])[] = [
  ['any', say.anyTime],
  ['today', say.today],
  ['seven', say.lastSeven],
  ['thirty', say.lastThirty],
  ['between', say.betweenDays],
];

/** How many days each ready span holds, today among them. */
const DAYS = { today: 1, seven: 7, thirty: 30 } as const;

/** What a page of the entries is asked for of the time: from which moment on, and up to which. */
export interface Moments {
  readonly from?: string;
  readonly to?: string;
}

/** The first moment of the day that is `days` after the day `month` `day` of `year`, in the device's time zone. */
function startOf(year: number, month: number, day: number, days: number): Date {
  // Set by its parts, since the constructor reads a year under 100 as one of the 20th century.
  const at = new Date(2000, 0, 1);
  at.setFullYear(year, month - 1, day + days);
  return at;
}

/**
 * The first moment of the day that is `days` after `day`, or `null` while the field holds no whole date: it
 * gives one from the first digit of the year that is typed on, so a year of fewer than four is none yet.
 */
function momentOf(day: Day, days = 0): Date | null {
  return day === null || day.year < 1000 ? null : startOf(day.year, day.month, day.day, days);
}

/** `at` as the contract writes a moment, or `null` past the year 9999, of which it has none: its years have four digits. */
function textOf(at: Date | null): string | null {
  return at === null || at.getUTCFullYear() > 9999 ? null : at.toISOString();
}

/** The moments of `when`, as it is chosen now: the ready spans end with today, and hold today's first moment on. */
export function momentsOf({ span, from, to }: When): Moments {
  if (span === 'any') {
    return {};
  }
  if (span === 'between') {
    const [first, end] = [textOf(momentOf(from)), textOf(momentOf(to, 1))];
    return { ...(first === null ? {} : { from: first }), ...(end === null ? {} : { to: end }) };
  }
  const now = new Date();
  const first = startOf(now.getFullYear(), now.getMonth() + 1, now.getDate(), 1 - DAYS[span]);
  return { from: first.toISOString() };
}

/** The words of the filter's button while `when` is chosen: those of the span, or the days between which it is. */
export function wordsOf({ span, from, to }: When): string {
  const [first, last] = span === 'between' ? [momentOf(from), momentOf(to)] : [null, null];
  if (first !== null && last !== null) {
    return say.fromTo(formatDate(first, 'date'), formatDate(last, 'date'));
  }
  if (first !== null) {
    return say.fromDay(formatDate(first, 'date'));
  }
  if (last !== null) {
    return say.untilDay(formatDate(last, 'date'));
  }
  return SPANS.find(([each]) => each === span)?.[1] ?? say.anyTime;
}
