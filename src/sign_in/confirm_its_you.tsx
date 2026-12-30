// `Dlg-02-Confirm-its-you.dc.html`: the dialog that proves who the person is, with what the account signs
// in with, its password or a provider, and, for an account with an authenticator app, the app's code or
// one of its recovery codes, which opens where a request is refused with
// `request.reauthentication_required` (UI-06, ADR-0041).

import {
  type ReactNode,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Button, Icons, Modal, Skeleton } from '../components';
import {
  FailureLine,
  type LineFailure,
  type SendFailure,
  toastFailure,
  useGivesFocusBack,
  useLosesFocus,
} from '../shell';
import { useSession } from '../startup';
import { asks } from './asks';
import { ByProviderAlone, CodeAfterProvider, InBrowser } from './by_provider';
import { ByPassword, usePasswordProof } from './password_proof';
import { useProviderProof } from './provider_proof';
import { useWays } from './ways';
import { say } from './words';

/**
 * Asks the person to prove who they are, which the window's composition file gives the bridge as
 * its answer to `request.reauthentication_required` (SHELL-067): resolves `true` once the proof
 * passed, and `false` once it was given up, or at once where the window holds no session that the
 * API answered (SIGN_IN-025, SIGN_IN-030, SIGN_IN-031).
 */
export const proveWhoYouAre = asks.ask;

/**
 * Confirm it's you, which shows while a request waits for the proof, and which the window's
 * composition file draws once, in what `Start` draws (SIGN_IN-023 to SIGN_IN-032, SIGN_IN-086 to SIGN_IN-093).
 */
export function ConfirmItsYou() {
  const signedIn = useSession().kind === 'signed_in';
  // Counted in the commit that draws the session, so that a request refused once the session shows
  // finds the dialog.
  useLayoutEffect(() => (signedIn ? asks.draw() : undefined), [signedIn]);
  const isOpen = useSyncExternalStore(asks.subscribe, asks.isOpen);
  const opening = useSyncExternalStore(asks.subscribe, asks.opening);
  // What the request changed, or a frame, may have taken what held the focus away by the dialog's end.
  useGivesFocusBack(isOpen, asks.heldFocus);
  // The opening whose proof is under way, or `null` while none is. A proof that a dialog sent
  // before it closed, as where the session ended (SIGN_IN-031), leaves the next opening alone: its
  // form takes a press as it opens, and that proof's answer, once it comes, ends none of its waits.
  const [workingOn, setWorkingOn] = useState<number | null>(null);
  const working = workingOn === opening;
  const setWorking = (now: boolean): void =>
    setWorkingOn((was) => (now ? opening : was === opening ? null : was));
  if (!signedIn) {
    // The session went, and Sign in shows, whose field takes focus at once: a dialog that faded out over it
    // would hold the focus, and leave it on nothing.
    return null;
  }
  return (
    <Modal.Backdrop
      // Each opening draws a dialog of its own, also while the one before still fades out, so that
      // focus goes back to what held it when this one opened.
      key={opening}
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          asks.end(false);
        }
      }}
      isDismissable={false}
      isKeyboardDismissDisabled={working}
    >
      <Modal.Container>
        <Modal.Dialog>
          <Proof working={working} onWorking={setWorking} />
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

/** What the proof takes: whether its request is under way, which the dialog's Esc reads, and what tells it so. */
interface ProofProps {
  readonly working: boolean;
  readonly onWorking: (working: boolean) => void;
}

/** A failure that the dialog's line says, with what was tried. */
interface Failed {
  readonly title: string;
  readonly failure: LineFailure;
}

/**
 * The dialog's heading, and the proof under it, by what the account signs in with: still bars until that
 * is read, then the password, with the buttons of the account's providers under it, or the provider of an
 * account that has no password, and once a provider's page is open, what comes of it.
 */
function Proof({ working, onWorking }: ProofProps) {
  const [failed, setFailed] = useState<Failed | null>(null);
  const state = {
    working,
    onWorking,
    failed: (failure: SendFailure | null): void => {
      if (failure?.kind === 'no_answer') {
        // No answer shows the one toast of no connection (UI-05).
        toastFailure(say.couldntConfirm, failure);
      } else {
        setFailed(failure === null ? null : { title: say.couldntConfirm, failure });
      }
    },
  };
  const ways = useWays();
  // Whether `Cancel` held focus as the still bars went, which the form that takes their place gives it again.
  const cancelHeld = useRef(false);
  const byPassword = usePasswordProof(state);
  const byProvider = useProviderProof(ways?.app ?? false, state);
  const line = failed === null ? null : <FailureLine {...failed} />;
  const { waitsFor, back } = byProvider;
  // The provider can have gone meanwhile, and focus then starts as the dialog has it start.
  const focusOn = ways?.providers.some(({ provider }) => provider === byProvider.focusOn)
    ? byProvider.focusOn
    : null;
  let proof: ReactNode;
  if (ways === null) {
    proof = <Reading cancelHeld={cancelHeld} />;
  } else if (back?.kind === 'code') {
    proof = (
      <CodeAfterProvider proof={byProvider} working={working} failure={line} provider={back.provider} />
    );
  } else if (waitsFor !== null || back !== null) {
    proof = (
      <InBrowser provider={waitsFor ?? (back as NonNullable<typeof back>).provider} isBack={back !== null} />
    );
  } else if (ways.password) {
    proof = (
      <ByPassword
        proof={byPassword}
        cancelHeld={cancelHeld}
        working={working}
        autoFocus={focusOn === null}
        providers={{
          providers: ways.providers,
          until: byProvider.until,
          line: byProvider.line,
          focusOn,
          onPress: byProvider.open,
        }}
        failure={line}
      />
    );
  } else {
    proof = (
      <ByProviderAlone proof={byProvider} failure={line} providers={ways.providers} cancelHeld={cancelHeld} />
    );
  }
  return (
    <>
      <Modal.Header>
        <Modal.Icon>
          <Icons.Lock />
        </Modal.Icon>
        <Modal.Heading>{say.confirmItsYou}</Modal.Heading>
      </Modal.Header>
      {proof}
    </>
  );
}

/**
 * Still bars in the shape of the line and of the field that the read of the account's ways gives, over `Cancel`
 * (SIGN_IN-086), which notes in `cancelHeld` where the person had moved focus to `Cancel` by the read's end.
 */
function Reading({ cancelHeld }: { readonly cancelHeld: RefObject<boolean> }) {
  const lose = useCallback(() => {
    cancelHeld.current = true;
  }, [cancelHeld]);
  const cancel = useLosesFocus({ lost: false, lose });
  return (
    <>
      <Modal.Body>
        <div aria-hidden="true" className="flex flex-col gap-4">
          <Skeleton animationType="none" className="h-4 w-3/4 rounded-pill" />
          <Skeleton animationType="none" className="h-9 w-full rounded-pill" />
        </div>
      </Modal.Body>
      <Modal.Footer>
        <Button ref={cancel} slot="close" variant="secondary">
          {say.cancel}
        </Button>
      </Modal.Footer>
    </>
  );
}
