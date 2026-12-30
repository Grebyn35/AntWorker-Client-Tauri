// What a form of an area reads of a refusal: its code, and the fields that its field errors name.

import type { SendFailure } from './bridge';

/** Whether `failure` is a refusal whose code is `code`. */
export function refusedAs(failure: SendFailure, code: string): boolean {
  return failure.kind === 'refusal' && failure.code === code;
}

/** Whether `failure` is a refusal of `request.invalid_fields` whose field errors name `field`, by its JSON Pointer. */
export function namesField(failure: SendFailure, field: string): boolean {
  return (
    failure.kind === 'refusal' &&
    failure.code === 'request.invalid_fields' &&
    (failure.errors ?? []).some((error) => error.field === field)
  );
}
