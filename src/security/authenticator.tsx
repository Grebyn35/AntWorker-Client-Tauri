// The dialogs of an authenticator app, `Dlg-05-Authenticator-app.dc.html`: the setup of one, or of another
// in its place, `POST /v1/users/me/second-factors/totp/setup/confirm`, which moves on to the recovery codes
// that come with it (SECURITY-027 to SECURITY-032), and the codes alone, once new ones took the place of the
// old (SECURITY-033).

import { type RefObject, useEffect, useRef, useState } from 'react';
import { Button, Modal } from '../components';
import type { SetupResponse } from '../contract';
import { refusedAs, type SendFailure, send, useOpening } from '../shell';
import { CodesToSave, refusesTheCode, SetupCode, SetupToScan } from '../sign_in';
import { DialogForm, DialogFrame, DialogTitle, type Requests, useRequests } from './dialog';
import { say } from './words';

/** The operation that starts a setup, which the section's buttons send, and `Start again` of the dialog. */
export const START = 'POST /v1/users/me/second-factors/totp/setup';

/** What the setup's dialog takes. */
interface SetUpAppProps {
  readonly isOpen: boolean;
  /** Closes the dialog, with whether the person has saved the codes of an app that is on. */
  readonly onClose: (isOn: boolean) => void;
  /** The setup that the dialog opens on. */
  readonly setup: SetupResponse;
  /** Whether the app takes the place of the one that the account has. */
  readonly replaces: boolean;
  /** Is called once the app is the account's. */
  readonly onTurnedOn: () => void;
}

/** The dialog, of which each opening draws one of its own. */
export function SetUpApp(props: SetUpAppProps) {
  return <Opened key={useOpening(props.isOpen)} {...props} />;
}

/** The step that the dialog is at: the setup to scan, one that ran out, or the recovery codes. */
type Step = 'scan' | 'ran_out' | 'codes';

/** What the setup's dialog holds, and its two requests, one at a time. */
function useSetup({ isOpen, setup, replaces, onTurnedOn }: Omit<SetUpAppProps, 'onClose'>) {
  const requests = useRequests(isOpen);
  const [step, setStep] = useState<Step>('scan');
  const [held, setHeld] = useState(setup);
  const [code, setCode] = useState('');
  const [isWrong, setWrong] = useState(false);
  const [codes, setCodes] = useState<readonly string[]>([]);
  const field = useRef<HTMLInputElement>(null);
  const shows = (failure: SendFailure): boolean => {
    if (refusedAs(failure, 'auth.setup_expired')) {
      setStep('ran_out');
      return true;
    }
    const refused = refusesTheCode(failure);
    if (refused) {
      setWrong(true);
      setCode('');
      field.current?.focus();
    }
    return refused;
  };
  const turnOn = (): void =>
    requests.sends({
      title: replaces ? say.couldntReplaceApp : say.couldntTurnOn,
      send: async () => {
        setWrong(false);
        const { body } = await send({
          operation: 'POST /v1/users/me/second-factors/totp/setup/confirm',
          body: { code },
        });
        setCodes(body.recovery_codes);
        setStep('codes');
        onTurnedOn();
      },
      shows,
    });
  const startAgain = (): void =>
    requests.sends({
      title: say.couldntStartSetup,
      send: async () => {
        const { body } = await send({ operation: START });
        setHeld(body);
        setCode('');
        setStep('scan');
      },
    });
  return { requests, step, held, code, setCode, isWrong, codes, field, turnOn, startAgain };
}

/** One opening of the dialog, which the person can't close while a request of it is under way, or while it shows the codes. */
function Opened({ onClose, ...props }: SetUpAppProps) {
  const setup = useSetup(props);
  const { requests, step } = setup;
  const title = props.replaces ? say.replaceIt : say.setUpIt;
  return (
    <DialogFrame
      isOpen={props.isOpen}
      onClose={() => onClose(false)}
      isHeld={requests.working || step === 'codes'}
    >
      <Modal.Steps step={step}>
        {(step) =>
          step === 'codes' ? (
            <SavesCodes codes={setup.codes} onSaved={() => onClose(true)} />
          ) : step === 'ran_out' ? (
            <RanOut title={title} requests={requests} onStartAgain={setup.startAgain} />
          ) : (
            <DialogForm
              icon="Shield"
              title={title}
              line={props.replaces ? say.scanWithNewApp : say.scanTheCode}
              requests={requests}
              submit={props.replaces ? say.replaceApp : say.turnOn}
              onSubmit={setup.turnOn}
            >
              <SetupToScan uri={setup.held.uri} secret={setup.held.secret} />
              <CodeOfApp setup={setup} field={setup.field} />
            </DialogForm>
          )
        }
      </Modal.Steps>
    </DialogFrame>
  );
}

/** The code boxes of the setup, which take focus as they show. */
function CodeOfApp({
  setup,
  field,
}: {
  readonly setup: ReturnType<typeof useSetup>;
  readonly field: RefObject<HTMLInputElement | null>;
}) {
  useEffect(() => field.current?.focus(), [field]);
  return (
    <SetupCode
      code={setup.code}
      onCode={setup.setCode}
      isWaiting={setup.requests.working}
      isWrong={setup.isWrong}
      field={field}
    />
  );
}

/** What the dialog shows of a setup that ran out. */
interface RanOutProps {
  readonly title: string;
  readonly requests: Requests;
  readonly onStartAgain: () => void;
}

/** A setup that ran out, and `Start again`, which takes focus as it shows (SECURITY-030). */
function RanOut({ title, requests, onStartAgain }: RanOutProps) {
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  return (
    <DialogForm
      icon="Shield"
      title={title}
      line={say.setupRanOut}
      isAlert
      requests={requests}
      submit={say.startAgain}
      onSubmit={onStartAgain}
      button={button}
    />
  );
}

/** What the recovery codes take: the codes, and what a press of `I have saved them` does. */
interface SavesCodesProps {
  readonly codes: readonly string[];
  readonly onSaved: () => void;
}

/** The recovery codes in a dialog, which only their own button closes (SECURITY-032). */
function SavesCodes({ codes, onSaved }: SavesCodesProps) {
  return (
    <>
      <DialogTitle icon="Key" title={say.saveCodes} />
      <Modal.Body className="flex flex-col gap-4">
        <p className="type-body m-0 text-ink-2">{say.codesOnce}</p>
        <CodesToSave codes={codes} />
      </Modal.Body>
      <Modal.Footer>
        <Button variant="primary" onPress={onSaved}>
          {say.savedThem}
        </Button>
      </Modal.Footer>
    </>
  );
}

/** The dialog of new recovery codes, open while `isOpen`, which only their own button closes (SECURITY-033). */
export function NewCodes({ isOpen, ...saves }: SavesCodesProps & { readonly isOpen: boolean }) {
  return (
    <DialogFrame isOpen={isOpen} onClose={saves.onSaved} isHeld>
      <SavesCodes {...saves} />
    </DialogFrame>
  );
}
