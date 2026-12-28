// The version of the account that a change of it is sent against, so that the API refuses a change of
// what another device has changed since (ARCH-13).

import type { SendFailure } from '../shell';
import type { Account } from './account';

/** What a request that changes `account` carries of its `etag`: its `If-Match`, or nothing where there is none. */
export function ifMatch(account: Pick<Account, 'etag'> | null): { readonly if_match?: string } {
  return account?.etag === undefined ? {} : { if_match: account.etag };
}

/** Whether `failure` says that the account has changed since the version that the request named (UI-06). */
export function isOutdated(failure: SendFailure): boolean {
  return failure.kind === 'refusal' && failure.code === 'request.precondition_failed';
}
