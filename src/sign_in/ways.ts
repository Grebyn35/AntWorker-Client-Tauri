// The ways in which the account of the window's session signs in, which Confirm it's you offers, as the
// API answers them as the dialog opens (SIGN_IN-086).

import { useState } from 'react';
import type { SignInProvider } from '../contract';
import { send, usableProviders } from '../shell';
import { useCapabilities, useSession } from '../startup';
import { useOnceShown } from './once_shown';

/** What a person can prove who they are with. */
interface Ways {
  /** Whether the account has a password. */
  readonly password: boolean;
  /** The providers that the account is connected to, of those that this app can ask. */
  readonly providers: readonly SignInProvider[];
  /** Whether the account has an authenticator app, whose code goes with a provider's answer. */
  readonly app: boolean;
}

/** What the API answered of the account: whether it has a password, the keys of its providers, and whether it has an app. */
interface Read {
  readonly password: boolean;
  readonly connected: readonly (string | null)[];
  readonly app: boolean;
}

/** What an account of a deployment that lists no provider that this app can ask signs in with: its password. */
const BY_PASSWORD: Read = { password: true, connected: [], app: false };

/**
 * The account's ways, or `null` until the API has answered them. A deployment that lists no provider that
 * this app can ask is asked nothing. Where the account's identities can't be read, as while the account
 * owes the setup of an authenticator app, its ways are a password, which the API then refuses where the
 * account has none, and the provider that the session began through, if any; and where its second factors
 * can't be, no app, whose code the API then asks for. A provider that the capabilities list no more goes.
 */
export function useWays(): Ways | null {
  const usable = usableProviders(useCapabilities());
  const held = useSession();
  const [read, setRead] = useState<Read | null>(usable.length === 0 ? BY_PASSWORD : null);
  useOnceShown(() => {
    if (read !== null) {
      return;
    }
    const through = held.kind === 'signed_in' ? held.session.provider : null;
    const identities = send({ operation: 'GET /v1/users/me/identities' }).then(
      ({ body }) => ({
        password: body.password !== null,
        connected: body.providers.map(({ provider }) => provider),
      }),
      () => ({ password: true, connected: [through] }),
    );
    const app = send({ operation: 'GET /v1/users/me/second-factors' }).then(
      ({ body }) => body.totp !== null,
      () => false,
    );
    void Promise.all([identities, app]).then(([signsIn, hasApp]) => setRead({ ...signsIn, app: hasApp }));
  });
  if (read === null) {
    return null;
  }
  const { password, connected, app } = read;
  return { password, providers: usable.filter(({ provider }) => connected.includes(provider)), app };
}
