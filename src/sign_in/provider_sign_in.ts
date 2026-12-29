// The sign-in through a provider: its page in the system's browser, `POST /v1/sessions/provider` with
// what the page gave, and what becomes of each answer (SIGN_IN-078 to SIGN_IN-085).

import { useRef, useState } from 'react';
import type { Session, SignInProvider } from '../contract';
import {
  type ProviderAnswer,
  type SendFailure,
  send,
  toastFailed,
  toastFailure,
  usableProviders,
  useProviderPage,
  useWait,
} from '../shell';
import { useCapabilities, useReadCapabilitiesAgain } from '../startup';
import type { ProviderLine, ProvidersProps } from './providers';
import { refusedAs } from './refusals';
import { say } from './words';

/** What a sign-in through a provider tells of each answer that has a screen of its own. */
interface Tells {
  /** Holds the session that the API answered (STARTUP-024). */
  readonly signedIn: (session: Session) => void;
  /** Asks for the code of the account's second factor, of `challenge`. */
  readonly challenged: (challenge: string) => void;
  /** Says that an account uses the address of the person's account at the provider `name`. */
  readonly inUse: (name: string) => void;
  /** Says that the terms of service changed since the person pressed the button. */
  readonly termsChanged: () => void;
}

/** The line of a refusal of the API that a line under the buttons says, or `null` of any other failure. */
function lineOf(failure: SendFailure, name: string): ProviderLine | null {
  if (refusedAs(failure, 'auth.provider_unavailable')) {
    return { words: say.didNotAnswer(name), isAlert: true };
  }
  return refusedAs(failure, 'auth.provider_address_missing')
    ? { words: say.gaveNoAddress(name), isAlert: true }
    : null;
}

/** The state and the requests of the sign-in through a provider. */
export function useProviderSignIn({ signedIn, challenged, inUse, termsChanged }: Tells) {
  const capabilities = useCapabilities();
  const readCapabilitiesAgain = useReadCapabilitiesAgain();
  const [until, waitOn] = useWait();
  const [line, setLine] = useState<ProviderLine | null>(null);
  const [focusOn, setFocusOn] = useState<string | null>(null);
  /** The provider that sent the person back, while the API is asked for the session. */
  const [back, setBack] = useState<SignInProvider | null>(null);
  // The version of the terms of service that stood under the button as the person pressed it.
  const accepted = useRef<string | null>(null);

  const refused = (failure: SendFailure, { name }: SignInProvider): void => {
    const isGone = refusedAs(failure, 'auth.provider_not_found');
    if (isGone || refusedAs(failure, 'auth.terms_version_not_current')) {
      // The form shows again with what the capabilities then name: without the provider, or with the terms.
      if (isGone) {
        toastFailure(say.couldntContinueWith(name), failure);
      } else {
        termsChanged();
      }
      readCapabilitiesAgain(() => setBack(null));
      return;
    }
    setBack(null);
    const said = lineOf(failure, name);
    if (refusedAs(failure, 'auth.email_in_use')) {
      setFocusOn(null);
      inUse(name);
    } else if (said !== null) {
      setLine(said);
    } else if (!waitOn(failure)) {
      toastFailure(say.couldntContinueWith(name), failure);
    }
  };
  const came = (answer: ProviderAnswer, provider: SignInProvider): void => {
    setBack(provider);
    const terms = accepted.current === null ? {} : { terms_version: accepted.current };
    send({ operation: 'POST /v1/sessions/provider', body: { ...answer, ...terms } }).then(
      (answered) => {
        setBack(null);
        if (answered.status === 201) {
          signedIn(answered.body);
        } else if (answered.body.challenge === undefined) {
          // This client carries no cookie, in which the challenge would come in its place.
          toastFailure(say.couldntContinueWith(provider.name), { kind: 'undocumented' });
        } else {
          challenged(answered.body.challenge);
        }
      },
      (failure: SendFailure) => refused(failure, provider),
    );
  };
  const page = useProviderPage({
    came,
    failed: (failure, { name }) => {
      if (failure === 'cancelled') {
        setLine({ words: say.wasCancelled(name), isAlert: false });
      } else if (failure === 'unanswered') {
        setLine({ words: say.didNotAnswer(name), isAlert: true });
      } else {
        toastFailed(say.couldntContinueWith(name), say.nothingChanged);
      }
    },
  });
  const usable = usableProviders(capabilities);
  const providers: ProvidersProps = {
    providers: usable,
    until,
    line,
    // The provider can have gone meanwhile, and focus then starts as the form has it start.
    focusOn: usable.some(({ provider }) => provider === focusOn) ? focusOn : null,
    onPress: (provider) => {
      accepted.current = capabilities.terms_of_service?.version ?? null;
      setLine(null);
      setFocusOn(provider.provider);
      page.open(provider);
    },
  };
  /** Forgets how the last attempt ended, as another screen shows. */
  const forget = (): void => {
    setLine(null);
    setFocusOn(null);
  };
  return { through: page.waitsFor ?? back, isBack: back !== null, providers, giveUp: page.giveUp, forget };
}
