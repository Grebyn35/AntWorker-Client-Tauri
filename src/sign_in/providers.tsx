// The buttons of the providers that a person signs in through, which Sign in, Create account and Confirm
// it's you draw under their forms, with the line that says how the last attempt ended
// (`Screen-03-Sign-in.dc.html`, `Screen-04-Create-account.dc.html`, `Screen-12-Provider.dc.html`,
// `Dlg-02-Confirm-its-you.dc.html`).

import { type RefObject, useEffect, useRef } from 'react';
import { Button } from '../components';
import type { SignInProvider } from '../contract';
import { type LostFocus, ProviderIcon, useLosesFocus, WaitLine } from '../shell';
import { say } from './words';

/** How the last attempt through a provider ended, where a line under the buttons says it: the line, and whether something went wrong. */
export interface ProviderLine {
  readonly words: string;
  readonly isAlert: boolean;
}

/** The line of {@link ProviderLine}, as an alert where something went wrong, and as a status otherwise. */
export function EndedLine({ words, isAlert }: ProviderLine) {
  return (
    <p
      role={isAlert ? 'alert' : 'status'}
      className={`type-table m-0 ${isAlert ? 'text-red' : 'text-ink-2'}`}
    >
      {words}
    </p>
  );
}

/** What the buttons take. */
export interface ProvidersProps {
  /** The providers that a person can sign in through here. */
  readonly providers: readonly SignInProvider[];
  /** Until when the API takes no more attempts, or `null`. */
  readonly until: Date | null;
  readonly line: ProviderLine | null;
  /** The key of the provider whose button takes focus as the buttons show, where it is among them, or `null`. */
  readonly focusOn: string | null;
  readonly onPress: (provider: SignInProvider) => void;
}

/** What the buttons take beside what the attempts hold. */
interface Placed extends ProvidersProps {
  /** What the form holds of the focus of a button that goes, as where the capabilities list its provider no more (UI-10). */
  readonly focus: LostFocus;
  /** The button of the first provider, where the form gives focus to it. */
  readonly firstRef?: RefObject<HTMLButtonElement | null>;
  readonly isDisabled: boolean;
  /** Whether the rule stands over the buttons, as under a form that is the other way. */
  readonly hasRule?: boolean;
}

/**
 * The rule under the form, and a button for each provider, with the line of the last attempt or of a wait
 * under them (SIGN_IN-078, SIGN_IN-081, SIGN_IN-082, SIGN_IN-087). Where there is no provider, as where the
 * capabilities list none any more, it draws the line of the last attempt alone.
 */
export function Providers({
  providers,
  until,
  line,
  focusOn,
  onPress,
  focus,
  firstRef,
  isDisabled,
  hasRule = true,
}: Placed) {
  const pressed = useRef<HTMLButtonElement>(null);
  useEffect(() => pressed.current?.focus(), []);
  const ended = line === null ? null : <EndedLine {...line} />;
  if (providers.length === 0) {
    return ended;
  }
  return (
    <>
      {hasRule ? (
        <div className="type-meta flex items-center gap-3 text-ink-2">
          <span aria-hidden="true" className="h-px flex-1 bg-line" />
          {say.or}
          <span aria-hidden="true" className="h-px flex-1 bg-line" />
        </div>
      ) : null}
      <div className="flex flex-col gap-2">
        {providers.map((provider, at) => (
          <ProviderButton
            key={provider.provider}
            provider={provider}
            variant="secondary"
            drawn={(button) => {
              if (provider.provider === focusOn) {
                pressed.current = button;
              }
              if (at === 0 && firstRef !== undefined) {
                firstRef.current = button;
              }
            }}
            focus={focus}
            isDisabled={isDisabled}
            isWaiting={until !== null}
            onPress={() => onPress(provider)}
          />
        ))}
        {until === null ? null : <WaitLine until={until} words={say.tooManyTries} />}
        {ended}
      </div>
    </>
  );
}

/** What the button of a provider takes. */
interface ProviderButtonProps {
  readonly provider: SignInProvider;
  readonly variant: 'primary' | 'secondary';
  /** Takes the button as it is drawn, and `null` as it goes. */
  readonly drawn: (button: HTMLButtonElement | null) => void;
  readonly focus: LostFocus;
  readonly isDisabled: boolean;
  readonly isWaiting: boolean;
  readonly onPress: () => void;
}

/** The button of a provider, which tells `focus` where it goes while it holds focus. */
export function ProviderButton({ provider, drawn, focus, ...button }: ProviderButtonProps) {
  const own = useLosesFocus(focus);
  return (
    <Button
      ref={(shown: HTMLButtonElement | null) => {
        own.current = shown;
        drawn(shown);
      }}
      {...button}
    >
      <ProviderIcon provider={provider} />
      {say.continueWith(provider.name)}
    </Button>
  );
}
