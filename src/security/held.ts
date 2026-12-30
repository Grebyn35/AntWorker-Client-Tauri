// The two things of the API's that the page Security holds while it shows (ARCH-13): the ways into the
// person's account, `GET /v1/users/me/identities`, and its second factors, `GET /v1/users/me/second-factors`
// (SECURITY-002, SECURITY-005).

import type { Identities, SecondFactorsResponse } from '../contract';
import { type HeldRead, type ReadState, send, useHeldRead } from '../shell';
import { useFrames } from '../startup';

/** A thing that the page holds: where its read is, and what reads and changes it. */
export interface HeldThing<T> {
  readonly state: ReadState<T>;
  readonly reads: HeldRead<T>;
}

/** The ways into the account, which the frames of an identity have read again. */
export function useIdentities(): HeldThing<Identities> {
  const [state, reads] = useHeldRead(() =>
    send({ operation: 'GET /v1/users/me/identities' }).then(({ body }) => body),
  );
  useFrames('identity.added', reads.told);
  useFrames('identity.removed', reads.told);
  useFrames('stream.opened', reads.told);
  return { state, reads };
}

/** The account's second factors, which the frames of its app and of its recovery codes have read again. */
export function useSecondFactors(): HeldThing<SecondFactorsResponse> {
  const [state, reads] = useHeldRead(() =>
    send({ operation: 'GET /v1/users/me/second-factors' }).then(({ body }) => body),
  );
  useFrames('second_factor.enabled', reads.told);
  useFrames('second_factor.removed', reads.told);
  useFrames('recovery_codes.issued', reads.told);
  useFrames('stream.opened', reads.told);
  return { state, reads };
}
