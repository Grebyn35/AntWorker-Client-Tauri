// The connection of a provider to the account: the provider's page in the system's browser,
// `POST /v1/users/me/identities/provider` with what the page gave, and what becomes of each
// (SECURITY-009 to SECURITY-012).

import { useState } from 'react';
import type { Identities, SignInProvider } from '../contract';
import {
  type HeldRead,
  type ProviderAnswer,
  refusedAs,
  type SendFailure,
  send,
  toastDone,
  toastFailed,
  toastFailure,
  useDrawn,
  useProviderPage,
  useWait,
} from '../shell';
import { useReadCapabilitiesAgain } from '../startup';
import { say } from './words';

/** How the last attempt ended, where a line under the rows says it: the line, and whether something went wrong. */
interface EndedLine {
  readonly words: string;
  readonly isAlert: boolean;
}

/** The connection of a provider, one at a time. */
export interface Connection {
  /** The provider that is being connected, from the press of its `Connect` until the attempt has ended, or `null`. */
  readonly through: SignInProvider | null;
  /** Whether its page has given its answer, so that the API is asked. */
  readonly isBack: boolean;
  readonly line: EndedLine | null;
  /** Until when the API takes no more attempts, or `null`. */
  readonly until: Date | null;
  readonly open: (provider: SignInProvider) => void;
  readonly giveUp: () => void;
}

/** The line of a refusal that the page says itself, or `null` of any other failure. */
function lineOf(failure: SendFailure, name: string): string | null {
  if (refusedAs(failure, 'auth.identity_in_use')) {
    return say.inUse(name);
  }
  if (refusedAs(failure, 'auth.provider_already_linked')) {
    return say.connectedAlready(name);
  }
  return refusedAs(failure, 'auth.provider_unavailable') ? say.didNotAnswer(name) : null;
}

/** The connection of a provider to the account whose ways `identities` hold. */
export function useConnection(identities: HeldRead<Identities>): Connection {
  const readCapabilitiesAgain = useReadCapabilitiesAgain();
  const drawn = useDrawn();
  const [back, setBack] = useState<SignInProvider | null>(null);
  const [line, setLine] = useState<EndedLine | null>(null);
  const [until, waitsOn] = useWait();
  const refused = (failure: SendFailure, { name }: SignInProvider): void => {
    setBack(null);
    if (refusedAs(failure, 'auth.provider_already_linked')) {
      // Another device connected the account meanwhile.
      void identities.readAgain();
    }
    if (refusedAs(failure, 'auth.provider_not_found')) {
      readCapabilitiesAgain();
    }
    const words = lineOf(failure, name);
    if (drawn.current && words !== null) {
      setLine({ words, isAlert: true });
    } else if (!drawn.current || !waitsOn(failure)) {
      toastFailure(say.couldntConnect(name), failure);
    }
  };
  const came = (body: ProviderAnswer, provider: SignInProvider): void => {
    setBack(provider);
    send({ operation: 'POST /v1/users/me/identities/provider', body }).then(
      (answer) => {
        setBack(null);
        identities.hold(() => answer.body);
        toastDone(say.connected(provider.name));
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
        toastFailed(say.couldntConnect(name), say.nothingChanged);
      }
    },
  });
  const open = (provider: SignInProvider): void => {
    setLine(null);
    page.open(provider);
  };
  return { through: page.waitsFor ?? back, isBack: back !== null, line, until, open, giveUp: page.giveUp };
}
