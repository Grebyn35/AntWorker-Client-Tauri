// What a schema's `format` and `pattern` say of a value, as the stand-in for the shell reads them
// (TEST-04): a `pattern` is a regular expression of ECMA-262, as JSON Schema says, which the
// stand-in reads with the flag `u`, so that `.`, a class and a count such as `{1,255}` read a
// character, and not half of one.

/**
 * Throws, with why, where `value` isn't of the format `named`: a text of the format `uuid` is a
 * UUID ({@link isUuid}), one of `date-time` a time of RFC 3339 ({@link isDateTime}), and a number
 * of `int32` or `int64` an integer that 32 or 64 bits hold with its sign. `binary` and `password`
 * say nothing of a value, and a format holds of a value of a type that it doesn't name. Throws,
 * too, where `named` is another format.
 */
export function checkFormat(named: string, value: unknown): void {
  const text = typeof value === 'string' ? value : null;
  const number = typeof value === 'number' ? value : null;
  let holds: boolean;
  switch (named) {
    case 'uuid':
      holds = text === null || isUuid(text);
      break;
    case 'date-time':
      holds = text === null || isDateTime(text);
      break;
    case 'int32':
      holds = number === null || (Number.isInteger(number) && number >= -(2 ** 31) && number < 2 ** 31);
      break;
    case 'int64':
      holds = number === null || (Number.isInteger(number) && number >= -(2 ** 63) && number < 2 ** 63);
      break;
    case 'binary':
    case 'password':
      holds = true;
      break;
    default:
      throw new Error(`the copy's schema holds the format \`${named}\`, which the stand-in doesn't read`);
  }
  if (!holds) {
    throw new Error(`${JSON.stringify(value)} is of no value of the format \`${named}\``);
  }
}

/** The regular expression `written`, read with the flag `u`. Throws where it can't be read so. */
export function pattern(written: string): RegExp {
  try {
    return new RegExp(written, 'u');
  } catch {
    throw new Error(`the stand-in can't read the pattern ${JSON.stringify(written)}`);
  }
}

/**
 * Whether `text` is a UUID: 32 digits of hexadecimal, in groups of 8, 4, 4, 4 and 12, apart by
 * `-`.
 */
function isUuid(text: string): boolean {
  return /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(text);
}

/**
 * Whether `text` is a `date-time` of RFC 3339, section 5.6: a date, `T`, a time of day with its
 * seconds and any fraction of them, and `Z` or an offset of hours and minutes, with `t` and `z`
 * for `T` and `Z`, as its grammar lets them be. The month is one of 12, the day one that the
 * month has in that year, the hour one of 24 and the minute one of 60, in the offset too, and the
 * second one of 60, or the 61st, which is a leap second, where the time is the last minute of a
 * day in Coordinated Universal Time (UTC).
 */
function isDateTime(text: string): boolean {
  const parts =
    /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:[Zz]|([+-])(\d{2}):(\d{2}))$/.exec(text);
  if (parts === null) {
    return false;
  }
  const [year = 0, month = 0, day = 0, hour = 0, minute = 0, second = 0] = parts.slice(1, 7).map(Number);
  const sign = parts[7] === '-' ? -1 : 1;
  const offsetHours = Number(parts[8] ?? 0);
  const offsetMinutes = Number(parts[9] ?? 0);
  // The offset, in minutes, that the local time is ahead of UTC.
  const offset = sign * (offsetHours * 60 + offsetMinutes);
  const inUtc = (((hour * 60 + minute - offset) % (24 * 60)) + 24 * 60) % (24 * 60);
  return (
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysOf(year, month) &&
    hour < 24 &&
    minute < 60 &&
    offsetHours < 24 &&
    offsetMinutes < 60 &&
    (second < 60 || (second === 60 && inUtc === 24 * 60 - 1))
  );
}

/** How many days `month` has in `year`, of the Gregorian calendar. */
function daysOf(year: number, month: number): number {
  switch (month) {
    case 2:
      return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}
