// The page of a provider that a person signs in through, which opens in the system's browser: the
// providers that this app can ask, the wait for what one answers, and what a screen draws of it, for each
// area that signs in, proves who the person is or adds a way to sign in through one (SHELL-147,
// SHELL-148).

import { type ReactNode, type Ref, useEffect, useRef, useState } from 'react';
import { Icons, Link, language, Spinner } from '../components';
import type { Capabilities, SignInProvider } from '../contract';
import {
  type BackPage,
  continueWith,
  giveUpProvider,
  openProviderAgain,
  type ProviderAnswer,
  type ProviderFailure,
} from './bridge';
import { useDrawn } from './drawn';
import { write } from './logger';
import { say } from './words';

/** An address of `http` on a loopback address of IP: its host, and its port where it names one, before its path or its query. */
const ADDRESS = /^http:\/\/(127(?:\.\d+){3}|\[::1\])(?::(\d*))?(?:[/?][^#]*)?$/i;

/**
 * Whether `uri` is an address on which the shell can take an answer (SHELL-142): of `http`, on a loopback
 * address of IP, whose port isn't 0, with no name, no password and no fragment.
 */
function isOfThisDevice(uri: string): boolean {
  const address = ADDRESS.exec(uri);
  if (address === null || Number(address[2] || 1) === 0) {
    return false;
  }
  try {
    // The host as its standard writes it, which holds each number of the address to its bounds.
    return new URL(uri).hostname === address[1];
  } catch {
    return false;
  }
}

/**
 * The providers of `capabilities` that a person can sign in through in this app: each of which a client
 * lists an address on which the shell can take the answer (SHELL-147, UI-04). A deployment may list a
 * provider for other apps alone, such as a page of the web.
 */
export function usableProviders({ sign_in_providers: listed }: Capabilities): readonly SignInProvider[] {
  return listed.filter(({ clients }) => clients.some((client) => client.redirect_uris.some(isOfThisDevice)));
}

/** The icon of a provider, by its key: its own where the kit has one, and a key for any other. */
export function ProviderIcon({
  provider,
}: {
  readonly provider: Pick<SignInProvider, 'provider'>;
}): ReactNode {
  switch (provider.provider) {
    case 'github':
      return <Icons.Github />;
    case 'google':
      return <Icons.Google />;
    default:
      return <Icons.Key />;
  }
}

/** The page that the browser shows once the provider has sent the person back. */
const BACK: BackPage = { language, title: say.goBackToTheApp, line: say.youCanCloseThis };

/** What {@link useProviderPage} tells of how the wait ended, but where it was given up. */
interface Ends {
  /** Takes what the page of `provider` gave. */
  readonly came: (answer: ProviderAnswer, provider: SignInProvider) => void;
  /** Takes why the page of `provider` gave nothing. */
  readonly failed: (failure: Exclude<ProviderFailure, 'given_up'>, provider: SignInProvider) => void;
}

/** The page of a provider that a part of the window opens and waits for, one at a time. */
export interface ProviderPage {
  /** The provider whose page the browser shows, while the shell waits for its answer, or `null`. */
  readonly waitsFor: SignInProvider | null;
  /** Opens the page of `provider`, in the place of one that waits. */
  readonly open: (provider: SignInProvider) => void;
  /** Gives the page that waits up, where one does. */
  readonly giveUp: () => void;
}

/**
 * Opens a provider's page and waits for its answer, which it gives `ends`, as it was last drawn, once, and
 * nothing of one that was given up, whatever the shell then says of it. The page that waits is given up as
 * the part of the window that calls this goes (SHELL-148).
 */
export function useProviderPage(ends: Ends): ProviderPage {
  const [waitsFor, setWaitsFor] = useState<SignInProvider | null>(null);
  const latest = useRef(ends);
  useEffect(() => {
    latest.current = ends;
  });
  // The number of the page that waits, or `null` while none does: what the shell says of another is of a
  // page that was given up.
  const waits = useRef<number | null>(null);
  const opened = useRef(0);
  const letGo = useRef(() => {
    if (waits.current !== null) {
      waits.current = null;
      giveUpProvider().catch(() => write('error', 'provider.not_given_up', {}));
    }
  });
  useEffect(() => letGo.current, []);
  const open = (provider: SignInProvider): void => {
    opened.current += 1;
    const number = opened.current;
    waits.current = number;
    setWaitsFor(provider);
    const ended = (tell: () => void): void => {
      if (waits.current === number) {
        waits.current = null;
        setWaitsFor(null);
        tell();
      }
    };
    continueWith(provider.provider, BACK).then(
      (answer) => ended(() => latest.current.came(answer, provider)),
      (failure: ProviderFailure) =>
        ended(() => {
          // Another part of the window asked for a page, in whose place this one's went.
          if (failure !== 'given_up') {
            latest.current.failed(failure, provider);
          }
        }),
    );
  };
  const giveUp = (): void => {
    letGo.current();
    setWaitsFor(null);
  };
  return { waitsFor, open, giveUp };
}

/**
 * The line that says that the app waits for the page of `provider` in the browser, or `words`, where they
 * are given, which take its place once the page has answered, as a status with the spinner.
 */
export function InTheBrowser({
  provider,
  words,
}: {
  readonly provider: SignInProvider;
  readonly words?: string;
}) {
  return (
    <div
      role="status"
      className="type-ui flex items-center gap-2.5 rounded-card bg-inset px-3 py-2.5 text-ink-2 shadow-hairline"
    >
      <Spinner aria-hidden size="sm" />
      {words ?? say.waitingInBrowser(provider.name)}
    </div>
  );
}

/** What {@link OpenAgain} takes. */
interface OpenAgainProps {
  /** Whether the link waits, as once the page has answered. */
  readonly isWaiting: boolean;
  /** Takes away what `failed` said, where a line says it, as the link is pressed again. */
  readonly pressed?: () => void;
  /** Says that the page didn't open, of the last press. */
  readonly failed: () => void;
  readonly ref?: Ref<HTMLAnchorElement>;
}

/** The link that opens the page that waits once more, as for a person who closed it (SHELL-148). */
export function OpenAgain({ isWaiting, pressed, failed, ref }: OpenAgainProps) {
  // How many times the link was pressed: a press says nothing once the next has come, or the link has gone
  // with the wait, as once the person gave the page up.
  const presses = useRef(0);
  const drawn = useDrawn();
  return (
    <Link
      ref={ref}
      isWaiting={isWaiting}
      onPress={() => {
        presses.current += 1;
        const press = presses.current;
        pressed?.();
        openProviderAgain().catch(() => {
          if (drawn.current && press === presses.current) {
            failed();
          }
        });
      }}
    >
      {say.openAgain}
    </Link>
  );
}
