// Why the API refused a password that the person chose.

import { say } from './words';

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
