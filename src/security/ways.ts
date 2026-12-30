// The ways into the account, as the page Security lists them, by what the API answered of the account and
// what the deployment offers (SECURITY-006 to SECURITY-008).

import { language } from '../components';
import type { Capabilities, Identities, ProviderIdentity, SignInProvider } from '../contract';
import { usableProviders } from '../shell';

/** A provider's row: the provider, by its key and the name that shows, and whether the account is connected to it. */
export interface ProviderWay {
  readonly key: string;
  readonly name: string;
  /** The account's identity there, or `null` where it has none. */
  readonly identity: ProviderIdentity | null;
  /** The provider as the capabilities list it, or `null` where they don't. */
  readonly listed: SignInProvider | null;
  /** Whether the account keeps a way in without it. */
  readonly mayGo: boolean;
}

/** The ways into the account. */
export interface Ways {
  /** The names of the providers that the password may go for, joined as a sentence names them, or `null` where there is none. */
  readonly through: string | null;
  readonly providers: readonly ProviderWay[];
}

/** `names` as a sentence gives a choice of them, such as `GitHub or Google`. */
function either(names: readonly string[]): string | null {
  return names.length === 0
    ? null
    : new Intl.ListFormat(language, { style: 'long', type: 'disjunction' }).format(names);
}

/**
 * The ways into the account that `identities` hold, on a deployment that offers `capabilities`: the
 * providers that it lists, in its order, of those that this app can ask or that the account is connected to,
 * and then the account's others. A provider that the deployment doesn't list, or that this app can't ask,
 * signs nobody in here, so it is no way that another may go for.
 */
export function waysOf({ password, providers }: Identities, capabilities: Capabilities): Ways {
  const listed = capabilities.sign_in_providers;
  const usable = usableProviders(capabilities);
  const identityAt = (key: string): ProviderIdentity | null =>
    providers.find(({ provider }) => provider === key) ?? null;
  const connected = usable.filter(({ provider }) => identityAt(provider) !== null);
  const mayGo = (key: string): boolean =>
    password !== null || connected.some(({ provider }) => provider !== key);
  const offered = listed
    .filter((provider) => identityAt(provider.provider) !== null || usable.includes(provider))
    .map((provider) => ({
      key: provider.provider,
      name: provider.name,
      identity: identityAt(provider.provider),
      listed: provider,
      mayGo: mayGo(provider.provider),
    }));
  const others = providers
    .filter(({ provider }) => !listed.some((each) => each.provider === provider))
    .map((identity) => ({
      key: identity.provider,
      name: identity.provider,
      identity,
      listed: null,
      mayGo: mayGo(identity.provider),
    }));
  return {
    through: either(connected.map(({ name }) => name)),
    providers: [...offered, ...others],
  };
}
