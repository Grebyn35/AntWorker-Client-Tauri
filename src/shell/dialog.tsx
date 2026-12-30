// The frame and the form that the areas' dialogs draw alike (`Dlg-04-Passwords.dc.html`,
// `Dlg-05-Authenticator-app.dc.html`, `Dlg-07-Workspace-and-invitations.dc.html`,
// `App-15-Transfer-ownership.dc.html`), what opens one and has the focus go on as it closes, and what each
// holds of its request.

import { type FormEvent, type ReactNode, type RefObject, useCallback, useRef, useState } from 'react';
import { Button, type IconName, Icons, Modal } from '../components';
import type { SendFailure } from './bridge';
import { useDrawn } from './drawn';
import { FailureLine, type LineFailure } from './failure_line';
import { useGivesFocusOn } from './focus';
import { toastFailure } from './toasts';
import { useWait, WaitLine } from './wait';
import { say } from './words';

/** A dialog that a button of the page opens. */
interface Opened {
  readonly isOpen: boolean;
  /** Opens the dialog, by `button`, to which focus goes back, or by none, where `giveFocus` gives it on. */
  readonly open: (button: Element | null) => void;
  readonly close: () => void;
  /** Has focus go on as the dialog closes, though what opened it still shows, as a button of a row that is about to go. */
  readonly forgetOpener: () => void;
}

/** Whether a dialog is open, with `giveFocus`, which gives focus on as it closes where what opened it has gone (UI-10). */
export function useOpened(giveFocus: () => void): Opened {
  const [isOpen, setOpen] = useState(false);
  const opener = useRef<Element>(null);
  useGivesFocusOn(isOpen, opener, giveFocus);
  const open = useCallback((button: Element | null): void => {
    opener.current = button;
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);
  const forgetOpener = useCallback(() => {
    opener.current = null;
  }, []);
  return { isOpen, open, close, forgetOpener };
}

/** A failure that the dialog's line says, with what was tried. */
interface Failed {
  readonly title: string;
  readonly failure: LineFailure;
}

/** A request of a dialog: what it is for, what sends it, and what it shows of a failure itself, where it does. */
interface Request {
  /** What was tried, in the words of the button that was pressed. */
  readonly title: string;
  readonly send: () => Promise<void>;
  readonly shows?: (failure: SendFailure) => boolean;
}

/** What a dialog holds of its requests. */
export interface Requests {
  readonly working: boolean;
  /** Until when the button waits after `request.rate_limited`, or `null`. */
  readonly until: Date | null;
  readonly failed: Failed | null;
  /** Sends the request, unless one is under way or the button waits. */
  readonly sends: (request: Request) => void;
}

/**
 * The requests of the dialog that is open while `isOpen`, one at a time, and what became of the last: where
 * the dialog doesn't show a failure itself, its line does, or a toast, for no answer and once the dialog has
 * gone (UI-05).
 */
export function useRequests(isOpen: boolean): Requests {
  const drawn = useDrawn(isOpen);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [until, waitsOn] = useWait();
  const sends = ({ title, send, shows }: Request): void => {
    // Whether a webview sends the form at Enter in a field while its button works or waits is the
    // webview's: the form sends nothing then all the same.
    if (working || until !== null) {
      return;
    }
    setWorking(true);
    setFailed(null);
    send().then(
      () => setWorking(false),
      (failure: SendFailure) => {
        setWorking(false);
        if (failure.kind === 'no_answer' || !drawn.current) {
          toastFailure(title, failure);
        } else if (shows?.(failure) !== true && !waitsOn(failure)) {
          setFailed({ title, failure });
        }
      },
    );
  };
  return { working, until, failed, sends };
}

/** What the frame of a dialog takes. */
interface FrameProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** Whether Esc closes nothing, as while a request of the dialog is under way. */
  readonly isHeld: boolean;
  readonly children: ReactNode;
}

/** The frame of a dialog, which a press outside it doesn't close. */
export function DialogFrame({ isOpen, onClose, isHeld, children }: FrameProps) {
  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      isDismissable={false}
      isKeyboardDismissDisabled={isHeld}
    >
      <Modal.Container>
        <Modal.Dialog>{children}</Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

/** The heading of a dialog, or of a step of one, under its icon, where it has one. */
export function DialogTitle({ icon, title }: { readonly icon: IconName | null; readonly title: string }) {
  const Shown = icon === null ? null : Icons[icon];
  return (
    <Modal.Header>
      {Shown === null ? null : (
        <Modal.Icon>
          <Shown />
        </Modal.Icon>
      )}
      <Modal.Heading className="[overflow-wrap:anywhere]">{title}</Modal.Heading>
    </Modal.Header>
  );
}

/** What the form of a dialog takes. */
interface FormProps {
  readonly icon: IconName | null;
  readonly title: string;
  readonly line: string;
  /** Whether the line says that something failed, so that a screen reader hears it as it shows (UI-10). */
  readonly isAlert?: boolean;
  readonly requests: Requests;
  /** The words of the button that sends the form, and what that does. */
  readonly submit: string;
  readonly onSubmit: () => void;
  /** Whether there is nothing to send yet, as while the person has chosen nobody of a list: the button is then disabled. */
  readonly isIncomplete?: boolean;
  /** Takes the button that sends the form, where the dialog gives it focus. */
  readonly button?: RefObject<HTMLButtonElement | null>;
  /** The fields, where there are any. */
  readonly children?: ReactNode;
}

/**
 * The form of a dialog, or of a step of one: its heading, its line, its fields, the lines of a wait and of a
 * failure, `Cancel`, and the button that sends it, as Enter in a field does.
 */
export function DialogForm({
  icon,
  title,
  line,
  isAlert,
  requests,
  submit,
  onSubmit,
  isIncomplete = false,
  button,
  children,
}: FormProps) {
  const { working, until, failed } = requests;
  return (
    <>
      <DialogTitle icon={icon} title={title} />
      {/* The form holds the buttons, and lays out nothing itself. */}
      <form
        className="contents"
        noValidate
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <Modal.Body className="flex flex-col gap-4">
          <p role={isAlert ? 'alert' : undefined} className="type-body m-0 text-ink-2">
            {line}
          </p>
          {children}
          {until === null ? null : <WaitLine until={until} words={say.tooManyTries} />}
          {failed === null ? null : <FailureLine {...failed} />}
        </Modal.Body>
        <Modal.Footer>
          <Button slot="close" variant="secondary" isDisabled={working}>
            {say.cancel}
          </Button>
          <Button
            type="submit"
            variant="primary"
            isPending={working}
            isWaiting={until !== null}
            isDisabled={isIncomplete}
            {...(button === undefined ? {} : { ref: button })}
          >
            {submit}
          </Button>
        </Modal.Footer>
      </form>
    </>
  );
}
