// What the area says of a name of a workspace that the API refused, as the person created one or renamed it.

import { namesField, type SendFailure } from '../shell';
import { say } from './words';

/** The line of the name `typed` that `failure` refuses, or `null` where the failure is no refusal of the name. */
export function refusedName(failure: SendFailure, typed: string): string | null {
  if (!namesField(failure, '/name')) {
    return null;
  }
  return typed.trim() === '' ? say.enterName : say.nameOfLength;
}
