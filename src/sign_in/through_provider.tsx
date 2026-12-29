// `Screen-12-Provider.dc.html`: what Sign in and Create account show while a provider signs the person in,
// whose page is in the system's browser.

import { useEffect, useRef } from 'react';
import { Link } from '../components';
import type { SignInProvider } from '../contract';
import { InTheBrowser, OpenAgain, Panel, toastFailed } from '../shell';
import { say } from './words';

/** What the screen takes. */
interface ThroughProviderProps {
  /** The heading of the screen that it takes the place of. */
  readonly title: string;
  readonly provider: SignInProvider;
  /** Whether the provider has sent the person back, and the API is asked for the session. */
  readonly isBack: boolean;
  /** Gives the attempt up, and goes back to the sign-in's form. */
  readonly giveUp: () => void;
}

/**
 * The wait for the page of `provider`, with the link that opens it again, which takes focus, and
 * `Back to sign in`, each of which waits once the person is back (SIGN_IN-079, SIGN_IN-080).
 */
export function ThroughProvider({ title, provider, isBack, giveUp }: ThroughProviderProps) {
  const again = useRef<HTMLAnchorElement>(null);
  useEffect(() => again.current?.focus(), []);
  return (
    <Panel>
      <h1 className="type-title">{title}</h1>
      <p className="type-body m-0 text-ink-2">{say.finishOnPage(provider.name)}</p>
      <InTheBrowser provider={provider} {...(isBack ? { words: say.signingYouIn } : {})} />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <OpenAgain
          ref={again}
          isWaiting={isBack}
          failed={() => toastFailed(say.couldntOpenAgain, say.nothingChanged)}
        />
        <Link isWaiting={isBack} onPress={giveUp}>
          {say.backToSignIn}
        </Link>
      </div>
    </Panel>
  );
}
