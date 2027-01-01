// The confirmation that an area asks before an action that the person can't undo themselves in one step
// (UI-07), as `Dlg-06-Confirmations.dc.html` draws each: what is asked, what is lost, `Cancel`, and the
// button that acts, with what became of it where it failed.

import { type RefObject, useState } from 'react';
import { AlertDialog, Button, type IconName, Icons } from '../components';
import type { SendFailure } from './bridge';
import { useDrawn } from './drawn';
import { FailureLine, type LineFailure } from './failure_line';
import { useOpening } from './opening';
import { toastFailure } from './toasts';
import { useWait, WaitLine } from './wait';
import { say } from './words';

/** What the confirmation takes. */
interface ConfirmationProps {
  readonly isOpen: boolean;
  /** Closes it: where the person backs out, and, where `done`, once what they confirmed is done. */
  readonly onClose: (done: boolean) => void;
  readonly icon: IconName;
  /** Whether something is lost for good, which has the icon and the button that acts in red (UI-07). */
  readonly losesForGood: boolean;
  /** What is asked, which names the thing. */
  readonly title: string;
  /** What is lost. */
  readonly line: string;
  /** The words of the button that acts. */
  readonly confirm: string;
  /** The words of the button that backs out, which name what is kept where the action's own name is Cancel (UI-07): `Cancel` where none are given. */
  readonly keep?: string;
  /**
   * Does what the person confirmed, and gives what follows once the confirmation has closed, such as the
   * toast of what was done. Rejects with a {@link SendFailure}.
   */
  readonly act: () => Promise<() => void>;
  /** What was tried, in the words of the button, which the line of a failure starts with. */
  readonly failedTitle: string;
  /** The title of the toast of a failure that comes once the confirmation has gone, where it is another. */
  readonly goneTitle?: string;
}

/**
 * The confirmation, open while `isOpen`, of which each opening draws one of its own. The person can't close
 * it while what they confirmed is under way, and it stays open where that fails. It may go meanwhile, as
 * with its page: what then becomes of it is said by a toast (SHELL-150 to SHELL-152).
 */
export function Confirmation(props: ConfirmationProps) {
  return <Opened key={useOpening(props.isOpen)} {...props} />;
}

/** One opening of the confirmation. */
function Opened({ isOpen, onClose, ...question }: ConfirmationProps) {
  const [working, setWorking] = useState(false);
  // Read as the answer comes.
  const drawn = useDrawn(isOpen);
  return (
    <AlertDialog.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) {
          onClose(false);
        }
      }}
      isKeyboardDismissDisabled={working}
    >
      <AlertDialog.Container>
        <AlertDialog.Dialog>
          <Question
            {...question}
            working={working}
            setWorking={setWorking}
            drawn={drawn}
            onDone={() => onClose(true)}
          />
        </AlertDialog.Dialog>
      </AlertDialog.Container>
    </AlertDialog.Backdrop>
  );
}

/** What the question takes beside what the area gives the confirmation. */
interface QuestionProps extends Omit<ConfirmationProps, 'isOpen' | 'onClose'> {
  /** Whether what the person confirmed is under way, or done. */
  readonly working: boolean;
  readonly setWorking: (working: boolean) => void;
  /** Whether the confirmation is open. */
  readonly drawn: RefObject<boolean>;
  readonly onDone: () => void;
}

/** What is asked, over what is lost, the lines of a wait and of a failure, and the two buttons. */
function Question({ working, setWorking, drawn, onDone, act, ...says }: QuestionProps) {
  const [failure, setFailure] = useState<LineFailure | null>(null);
  const [until, waitOn] = useWait();
  const done = (follow: () => void): void => {
    // The button works until the confirmation's end, so that no press as it fades out acts again.
    if (drawn.current) {
      onDone();
    }
    follow();
  };
  const failed = (failure: SendFailure): void => {
    setWorking(false);
    if (failure.kind === 'no_answer' || !drawn.current) {
      toastFailure(says.goneTitle ?? says.failedTitle, failure);
    } else if (!waitOn(failure)) {
      setFailure(failure);
    }
  };
  const press = (): void => {
    setWorking(true);
    setFailure(null);
    act().then(done, failed);
  };
  const Shown = Icons[says.icon];
  return (
    <>
      <AlertDialog.Header>
        <AlertDialog.Icon status={says.losesForGood ? 'danger' : 'default'}>
          <Shown />
        </AlertDialog.Icon>
        <AlertDialog.Heading className="[overflow-wrap:anywhere]">{says.title}</AlertDialog.Heading>
      </AlertDialog.Header>
      <AlertDialog.Body className="flex flex-col gap-4">
        <p className="type-body text-ink-2 [overflow-wrap:anywhere]">{says.line}</p>
        {until === null ? null : <WaitLine until={until} words={say.tooManyTries} />}
        {failure === null ? null : <FailureLine title={says.failedTitle} failure={failure} />}
      </AlertDialog.Body>
      <AlertDialog.Footer>
        <Button slot="close" variant="secondary" isDisabled={working} autoFocus>
          {says.keep ?? say.cancel}
        </Button>
        <Button
          variant={says.losesForGood ? 'danger' : 'primary'}
          isPending={working}
          isWaiting={until !== null}
          onPress={press}
        >
          {says.confirm}
        </Button>
      </AlertDialog.Footer>
    </>
  );
}
