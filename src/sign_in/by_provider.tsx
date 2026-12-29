// What Confirm it's you shows of the proof through a provider (`Dlg-02-Confirm-its-you.dc.html`): the
// button of an account that has no password, the wait for the provider's page, and the code of the
// account's authenticator app that goes with its answer.

import { type ReactNode, type Ref, type RefObject, useEffect, useRef, useState } from 'react';
import { Button, Modal } from '../components';
import type { SignInProvider } from '../contract';
import { FailureLine, InTheBrowser, OpenAgain, useLostFocus, WaitLine } from '../shell';
import { CodeField } from './code_field';
import { useOnceShown } from './once_shown';
import type { useProviderProof } from './provider_proof';
import { ProviderButton, Providers } from './providers';
import { say } from './words';

/** What each part takes: the proof, whether its request is under way, and the line of a failure. */
interface ByProviderProps {
  readonly proof: ReturnType<typeof useProviderProof>;
  readonly working: boolean;
  /** The line of a failure, above the buttons. */
  readonly failure: ReactNode;
}

/** `Cancel`, which closes the dialog, but while a request is under way. */
function Cancel({
  isDisabled = false,
  ref,
}: {
  readonly isDisabled?: boolean;
  readonly ref?: Ref<HTMLButtonElement>;
}) {
  return (
    <Button {...(ref === undefined ? {} : { ref })} slot="close" variant="secondary" isDisabled={isDisabled}>
      {say.cancel}
    </Button>
  );
}

/**
 * The proof of an account that has no password, through one of `providers`: the button of the one, which
 * takes focus, beside `Cancel`, or a button for each of several, or neither where this app can ask none
 * of the account's (SIGN_IN-087).
 */
export function ByProviderAlone({
  proof,
  failure,
  providers,
  cancelHeld,
}: Omit<ByProviderProps, 'working'> & {
  readonly providers: readonly SignInProvider[];
  /** Whether `Cancel` held focus before the form showed, which takes it then, once. */
  readonly cancelHeld: RefObject<boolean>;
}) {
  const { until, line, open } = proof;
  const [first, ...others] = providers;
  /** The one provider, whose button stands beside `Cancel`, or `null` where there are several or none. */
  const only = first !== undefined && others.length === 0 ? first : null;
  const cancel = useRef<HTMLButtonElement>(null);
  /** The first provider's button, or `null` where there is none. */
  const start = useRef<HTMLButtonElement>(null);
  /** Gives focus to where it starts: the first provider's button, or `Cancel` where there is none. */
  const giveFocus = (): void => (start.current ?? cancel.current)?.focus();
  // A provider's button can go while it holds focus, as once the capabilities list the provider no more.
  const focus = useLostFocus(giveFocus);
  useOnceShown(() => {
    if (cancelHeld.current) {
      cancelHeld.current = false;
      cancel.current?.focus();
    } else if (others.length === 0) {
      giveFocus();
    }
  });
  return (
    <>
      <Modal.Body className="flex flex-col gap-4">
        <p className="type-body text-ink-2">
          {only !== null
            ? say.confirmThrough(only.name)
            : first === undefined
              ? say.cantConfirmHere
              : say.confirmThroughOne}
        </p>
        {only === null || until === null ? null : <WaitLine until={until} words={say.tooManyTriesYouCan} />}
        {/* Drawn whichever show, since it gives the button that was pressed focus as it is first drawn. */}
        <Providers
          providers={only === null ? providers : []}
          until={until}
          line={line}
          focusOn={
            providers.find(({ provider }) => provider === proof.focusOn)?.provider ?? first?.provider ?? null
          }
          onPress={open}
          focus={focus}
          firstRef={start}
          isDisabled={false}
          hasRule={false}
        />
        {failure}
      </Modal.Body>
      <Modal.Footer>
        <Cancel ref={cancel} />
        {only === null ? null : (
          <ProviderButton
            provider={only}
            variant="primary"
            drawn={(button) => {
              start.current = button;
            }}
            focus={focus}
            isDisabled={false}
            isWaiting={until !== null}
            onPress={() => open(only)}
          />
        )}
      </Modal.Footer>
    </>
  );
}

/**
 * The wait for the page of `provider`, and for the API once the page has answered, where `isBack`, with the
 * link that opens the page again, which takes focus, and the line that says so where that opened nothing, until
 * the next press or the page's answer (SIGN_IN-088, SIGN_IN-089).
 */
export function InBrowser({
  provider,
  isBack,
}: {
  readonly provider: SignInProvider;
  readonly isBack: boolean;
}) {
  const again = useRef<HTMLAnchorElement>(null);
  const [notOpened, setNotOpened] = useState(false);
  // The link is the dialog's first control, to which React Aria too moves the focus that went with the button
  // that was pressed: this has it there whatever stands before it, and whatever React Aria does.
  useEffect(() => again.current?.focus(), []);
  return (
    <>
      <Modal.Body className="flex flex-col gap-4">
        <InTheBrowser provider={provider} {...(isBack ? { words: say.confirmingItsYou } : {})} />
        <div className="type-ui">
          <OpenAgain
            ref={again}
            isWaiting={isBack}
            pressed={() => setNotOpened(false)}
            failed={() => setNotOpened(true)}
          />
        </div>
        {notOpened && !isBack ? (
          <FailureLine title={say.couldntOpenAgain} failure={{ kind: 'undocumented' }} />
        ) : null}
      </Modal.Body>
      <Modal.Footer>
        <Cancel isDisabled={isBack} />
      </Modal.Footer>
    </>
  );
}

/**
 * The code of the account's authenticator app, or a recovery code, which goes with what the page of
 * `provider` gave, in one request (SIGN_IN-090, SIGN_IN-091).
 */
export function CodeAfterProvider({
  proof,
  working,
  failure,
  provider,
}: ByProviderProps & { readonly provider: SignInProvider }) {
  const { code, until } = proof;
  return (
    // The form holds the buttons, so that Enter in the field sends it, and lays out nothing itself.
    <form className="contents" noValidate onSubmit={proof.submit}>
      <Modal.Body className="flex flex-col gap-4">
        <p className="type-body text-ink-2">
          {code.kind === 'app'
            ? say.confirmedEnterAppCode(provider.name)
            : say.confirmedEnterRecoveryCode(provider.name)}
        </p>
        <CodeField
          kind={code.kind}
          code={code.typed}
          onCode={code.type}
          wrong={code.wrong}
          isWaiting={working || until !== null}
          fieldRef={code.field}
          onSwitch={code.switchTo}
        />
        {until === null ? null : <WaitLine until={until} words={say.tooManyTriesYouCan} />}
        {failure}
      </Modal.Body>
      <Modal.Footer>
        <Cancel isDisabled={working} />
        <Button type="submit" variant="primary" isPending={working} isWaiting={until !== null}>
          {say.continue}
        </Button>
      </Modal.Footer>
    </form>
  );
}
