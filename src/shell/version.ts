// The version of a thing of the API's that a change of it is sent against, so that the API refuses a
// change of what someone else has changed since (ARCH-13).

import type { SendFailure } from './bridge';
import { refusedAs } from './refusals';

/** What a request that changes the thing whose version is `etag` carries of it: its `If-Match`, or nothing where the API gave none. */
export function ifMatch(etag: string | undefined): { readonly if_match?: string } {
  return etag === undefined ? {} : { if_match: etag };
}

/** Whether `failure` says that the thing has changed since the version that the request named (UI-06). */
export function isOutdated(failure: SendFailure): boolean {
  return refusedAs(failure, 'request.precondition_failed');
}
