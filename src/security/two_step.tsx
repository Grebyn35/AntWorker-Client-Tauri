// The section Two-step verification of the page Security: the account's authenticator app and its recovery
// codes, with the buttons that set the app up, replace it, remove it, and get new codes
// (`Acct-03-Security.dc.html`, `Acct-04-Security-states.dc.html`, SECURITY-025 to SECURITY-035).

import { type RefObject, useRef, useState } from 'react';
import { formatDate, Icons } from '../components';
import type { AppResponse, SecondFactorsResponse, SetupResponse } from '../contract';
import {
  Confirmation,
  type HeldRead,
  refusedAs,
  Section,
  SectionLine,
  type SendFailure,
  send,
  toastDone,
  toastFailure,
  useDrawn,
  useLostFocus,
  useWait,
  WaitLine,
} from '../shell';
import { NewCodes, SetUpApp, START } from './authenticator';
import { useOpened } from './dialog';
import { Row, RowButton, Rows } from './rows';
import { say } from './words';

/** What the section takes. */
interface TwoStepProps {
  readonly held: SecondFactorsResponse;
  readonly reads: HeldRead<SecondFactorsResponse>;
  /** Takes the section's first control, to which the page gives focus. */
  readonly first: RefObject<HTMLElement | null>;
}

/** What `app` says of itself: the day that it was added, and the day that it last gave a code. */
function lineOf(app: AppResponse): string {
  const added = formatDate(new Date(app.created_at), 'date');
  const used = formatDate(new Date(app.last_used_at), 'date');
  return used === formatDate(new Date(), 'date') ? say.lastUsedToday(added) : say.lastUsedOn(added, used);
}

/** Says that an app is the account's, in the place of the one that it had where it `replaces` it (SECURITY-032). */
function saysOn(replaces: boolean): void {
  if (replaces) {
    toastDone(say.appReplaced);
  } else {
    toastDone(say.twoStepIsOn, say.nowAsksForCode);
  }
}

/** The start of a setup, by `Set up` or `Replace`, and the dialog that opens on it (SECURITY-026). */
function useSetUp(reads: HeldRead<SecondFactorsResponse>, giveFocus: () => void) {
  const drawn = useDrawn();
  const [working, setWorking] = useState(false);
  const [until, waitsOn] = useWait();
  const [begun, setBegun] = useState<{ readonly setup: SetupResponse; readonly replaces: boolean } | null>(
    null,
  );
  const { isOpen, open, close } = useOpened(giveFocus);
  const start = (replaces: boolean, button: Element): void => {
    setWorking(true);
    send({ operation: START }).then(
      ({ body }) => {
        setWorking(false);
        setBegun({ setup: body, replaces });
        open(button);
      },
      (failure: SendFailure) => {
        setWorking(false);
        if (!drawn.current || !waitsOn(failure)) {
          toastFailure(say.couldntStartSetup, failure);
        }
      },
    );
  };
  const dialog =
    begun === null ? null : (
      <SetUpApp
        isOpen={isOpen}
        onClose={(isOn) => {
          close();
          if (isOn) {
            saysOn(begun.replaces);
          }
        }}
        {...begun}
        onTurnedOn={() => {
          void reads.readAgain();
          if (!drawn.current) {
            // The codes show nowhere any more, and the app is on all the same.
            saysOn(begun.replaces);
          }
        }}
      />
    );
  return { working, until, start, dialog };
}

/** The confirmation that gets new recovery codes, and the dialog that shows them (SECURITY-033, SECURITY-035). */
function useNewCodes(reads: HeldRead<SecondFactorsResponse>, giveFocus: () => void) {
  const asking = useOpened(giveFocus);
  const saving = useOpened(giveFocus);
  const drawn = useDrawn();
  const saysReplaced = (): void => {
    toastDone(say.codesReplaced, say.oldCodesStopped);
  };
  const [codes, setCodes] = useState<readonly string[]>([]);
  const replace = async (): Promise<() => void> => {
    try {
      const { body } = await send({ operation: 'POST /v1/users/me/second-factors/recovery-codes' });
      void reads.readAgain();
      return () => {
        if (drawn.current) {
          setCodes(body.recovery_codes);
          saving.open(null);
        } else {
          saysReplaced();
        }
      };
    } catch (failure) {
      if (refusedAs(failure as SendFailure, 'auth.no_second_factor')) {
        // Another device removed the app meanwhile.
        void reads.readAgain();
      }
      throw failure;
    }
  };
  const dialogs = (
    <>
      <Confirmation
        isOpen={asking.isOpen}
        onClose={asking.close}
        icon="Key"
        losesForGood={false}
        title={say.getNewCodes}
        line={say.oldCodesStop}
        confirm={say.getCodes}
        act={replace}
        failedTitle={say.couldntGetCodes}
      />
      <NewCodes
        isOpen={saving.isOpen}
        codes={codes}
        onSaved={() => {
          saving.close();
          saysReplaced();
        }}
      />
    </>
  );
  return { ask: asking.open, dialogs };
}

/** The confirmation that removes the app, which `onRequired` is told that the deployment requires one of (SECURITY-034, SECURITY-035). */
function useRemoval(reads: HeldRead<SecondFactorsResponse>, giveFocus: () => void, onRequired: () => void) {
  const { isOpen, open, close } = useOpened(giveFocus);
  const drawn = useDrawn();
  const remove = async (): Promise<() => void> => {
    try {
      await send({ operation: 'DELETE /v1/users/me/second-factors/totp' });
    } catch (failure) {
      if (drawn.current && refusedAs(failure as SendFailure, 'auth.second_factor_mandatory')) {
        return onRequired;
      }
      throw failure;
    }
    return () => {
      reads.hold(() => ({ totp: null, recovery_codes_left: 0 }));
      toastDone(say.twoStepIsOff);
    };
  };
  const dialog = (
    <Confirmation
      isOpen={isOpen}
      onClose={close}
      icon="WarningTriangle"
      losesForGood
      title={say.removeYourApp}
      line={say.noLongerAsks}
      confirm={say.removeApp}
      act={remove}
      failedTitle={say.couldntRemoveApp}
    />
  );
  return { ask: open, dialog };
}

/** The section, whose app and whose codes are as `reads` hold them, `held`. */
export function TwoStep({ held, reads, first }: TwoStepProps) {
  const giveFocus = (): void => first.current?.focus();
  const focus = useLostFocus(giveFocus);
  const newCodesButton = useRef<HTMLButtonElement>(null);
  // Whether the deployment requires an app, as it refused the last removal, until the next press.
  const [isRequired, setRequired] = useState(false);
  const setUp = useSetUp(reads, giveFocus);
  const newCodes = useNewCodes(reads, () => (newCodesButton.current ?? first.current)?.focus());
  const removal = useRemoval(reads, giveFocus, () => setRequired(true));
  /** Does what a button of the section asks for, after which the line of a required app goes. */
  const pressed = (does: (button: Element) => void) => {
    return ({ target }: { readonly target: Element }): void => {
      setRequired(false);
      does(target);
    };
  };
  const { totp } = held;
  const start = {
    focus,
    drawn: (button: HTMLButtonElement | null): void => {
      first.current = button;
    },
    variant: 'secondary',
    isPending: setUp.working,
    isWaiting: setUp.until !== null,
    onPress: pressed((button) => setUp.start(totp !== null, button)),
  } as const;
  return (
    <Section title={say.twoStep}>
      <SectionLine>{totp === null ? say.addAnApp : say.appIsAsked}</SectionLine>
      {totp === null ? (
        <div className="flex">
          <RowButton {...start}>{say.setUp}</RowButton>
        </div>
      ) : (
        <Rows>
          <Row icon={<Icons.Shield />} name={say.authenticatorApp} line={lineOf(totp)}>
            <RowButton {...start} aria-label={say.replaceIt}>
              {say.replace}
            </RowButton>
            <RowButton
              focus={focus}
              variant="quiet"
              aria-label={say.removeIt}
              isDisabled={setUp.working}
              onPress={pressed(removal.ask)}
            >
              {say.remove}
            </RowButton>
          </Row>
          <Row icon={<Icons.Key />} name={say.recoveryCodes} line={say.codesLeft(held.recovery_codes_left)}>
            <RowButton
              focus={focus}
              drawn={(button) => {
                newCodesButton.current = button;
              }}
              variant="secondary"
              isDisabled={setUp.working}
              onPress={pressed(newCodes.ask)}
            >
              {say.newCodes}
            </RowButton>
          </Row>
        </Rows>
      )}
      {isRequired ? (
        <p role="alert" className="type-meta m-0 text-red">
          {say.appIsRequired}
        </p>
      ) : null}
      {setUp.until === null ? null : <WaitLine until={setUp.until} words={say.tooManyTries} />}
      {setUp.dialog}
      {newCodes.dialogs}
      {removal.dialog}
    </Section>
  );
}
