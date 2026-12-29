// What the forms of the area read of a refusal: the field that its field errors name, and why the API
// refused a password that the person chose.

import type { SendFailure } from '../shell';
import { say } from './words';

/** Whether `failure` is a refusal whose code is `code`. */
export function refusedAs(failure: SendFailure, code: string): boolean {
  return failure.kind === 'refusal' && failure.code === code;
}

/** Whether `failure` is a refusal of `request.invalid_fields` whose field errors name `field`, by its JSON Pointer. */
export function names(failure: SendFailure, field: string): boolean {
  return (
    failure.kind === 'refusal' &&
    failure.code === 'request.invalid_fields' &&
    (failure.errors ?? []).some((error) => error.field === field)
  );
}

/** The fewest and the most characters of a password that a person chooses, as the copy's `Password` bounds it. */
const LENGTH = { fewest: 8, most: 128 } as const;

/**
 * Why the API refused `password`, which the person chose: its length, where it is outside the bounds
 * of the copy's `Password`, and otherwise that it is easy to guess. The copy names no code of a field
 * error of a password, so its length says which it is.
 */
export function refusedPassword(password: string): string {
  const length = [...password].length;
  if (length < LENGTH.fewest) {
    return say.atLeast8;
  }
  return length > LENGTH.most ? say.atMost128 : say.easyToGuess;
}
