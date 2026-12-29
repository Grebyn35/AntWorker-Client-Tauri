// The dialog that changes the account's email address, `Dlg-03-Change-email.dc.html`, in two steps: the
// new address, to which `POST /v1/users/me/email/change` sends a code, and the code, with which
// `POST /v1/users/me/email/change/confirm` changes it (PROFILE-019 to PROFILE-027). The page Profile opens
// it, and Verify your email, which the window's composition file gives it.

import { type FormEvent, type ReactNode, useState } from 'react';
import { Button, FieldError, Icons, Input, Label, Link, Modal, TextField } from '../components';
import { FailureLine, WaitLine } from '../shell';
import { type Change, useChange } from './change_of_email';
import { say } from './words';

/** What the dialog takes. */
interface ChangeEmailProps {
  readonly isOpen: boolean;
  /** Closes the dialog. */
  readonly onClose: () => void;
  /** Takes the new address, once it is the account's. */
  readonly onChanged?: (email: string) => void;
}

/** The dialog, of which each opening draws one of its own, also while the one before still fades out. */
export function ChangeEmail({ isOpen, ...does }: ChangeEmailProps) {
  const [opening, setOpening] = useState({ isOpen, count: 0 });
  if (opening.isOpen !== isOpen) {
    setOpening({ isOpen, count: opening.count + (isOpen ? 1 : 0) });
  }
  return <Dialog key={opening.count} isOpen={isOpen} {...does} />;
}

/** One opening of the dialog, which the person can't close while a request of it is under way. */
function Dialog(props: ChangeEmailProps) {
  const change = useChange(props);
  return (
    <Modal.Backdrop
      isOpen={props.isOpen}
      onOpenChange={(open) => {
        if (!open) {
          props.onClose();
        }
      }}
      isDismissable={false}
      isKeyboardDismissDisabled={change.working !== null}
    >
      <Modal.Container>
        <Modal.Dialog>
          <Modal.Header>
            <Modal.Icon>
              <Icons.Mail />
            </Modal.Icon>
            <Modal.Heading>{say.changeEmailAddress}</Modal.Heading>
          </Modal.Header>
          <Modal.Steps step={change.step}>
            {(step) => (step === 'address' ? <TheAddress {...change} /> : <TheCode {...change} />)}
          </Modal.Steps>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}

/** What a step takes beside its field. */
interface StepProps {
  readonly change: Change;
  /** The line over the field. */
  readonly line: string;
  /** Until when what the person types is tried no more, or `null`, where the step tries any. */
  readonly triesUntil?: Date | null;
  /** What the filled button does, at its press and at Enter in the field. */
  readonly onSubmit: () => void;
  /** The filled button. */
  readonly button: ReactNode;
  readonly children: ReactNode;
}

/**
 * A step of the dialog: its line, its field, the lines of what has to wait and of a failure, over `Cancel`
 * and the filled button, in a form that Enter in the field sends, which lays out nothing itself.
 */
function Step({ change, line, triesUntil = null, onSubmit, button, children }: StepProps) {
  const { sendUntil, failed, working } = change;
  return (
    <form
      className="contents"
      noValidate
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <Modal.Body className="flex flex-col gap-4">
        <p className="type-body m-0 text-ink-2 [overflow-wrap:anywhere]">{line}</p>
        {children}
        {sendUntil === null ? null : <WaitLine until={sendUntil} words={say.tooManyCodes} />}
        {triesUntil === null ? null : <WaitLine until={triesUntil} words={say.tooManyTries} />}
        {failed === null ? null : <FailureLine {...failed} />}
      </Modal.Body>
      <Modal.Footer>
        <Button slot="close" variant="secondary" isDisabled={working !== null}>
          {say.cancel}
        </Button>
        {button}
      </Modal.Footer>
    </form>
  );
}

/** The first step: the new address, and `Send code`. */
function TheAddress(change: Change) {
  const { address, working, sendUntil, send } = change;
  return (
    <Step
      change={change}
      line={say.codeGoesToNew}
      onSubmit={send}
      button={
        <Button type="submit" variant="primary" isPending={working !== null} isWaiting={sendUntil !== null}>
          {say.sendCode}
        </Button>
      }
    >
      <TextField
        name="email"
        type="email"
        purpose="email"
        value={address.typed}
        onChange={address.type}
        isWaiting={working !== null}
        isInvalid={address.error !== null}
        validationBehavior="aria"
        autoFocus
      >
        <Label>{say.newEmail}</Label>
        <Input ref={address.field} placeholder={say.emailExample} />
        {address.error === null ? null : <FieldError>{address.error}</FieldError>}
      </TextField>
    </Step>
  );
}

/** The second step: the code of the email to the new address, with the two links, and `Change email`. */
function TheCode(change: Change) {
  const { sentTo, code, working, sendUntil, confirmUntil } = change;
  return (
    <Step
      change={change}
      line={say.codeSentTo(sentTo)}
      triesUntil={confirmUntil}
      onSubmit={change.confirm}
      button={
        <Button
          type="submit"
          variant="primary"
          isPending={working === 'confirm'}
          isWaiting={confirmUntil !== null}
          isDisabled={working === 'send'}
        >
          {say.changeEmail}
        </Button>
      }
    >
      <TextField
        name="code"
        purpose="one-time-code"
        value={code.typed}
        onChange={code.type}
        isWaiting={working !== null}
        isInvalid={code.error !== null}
        validationBehavior="aria"
        autoFocus
      >
        <Label>{say.codeFromEmail}</Label>
        <Input ref={code.field} placeholder={say.codeForm} spellCheck={false} />
        {code.error === null ? null : <FieldError>{code.error}</FieldError>}
      </TextField>
      <div className="type-ui flex flex-wrap justify-between gap-x-4 gap-y-2">
        <Link
          isWaiting={working === 'send' || sendUntil !== null}
          isDisabled={working === 'confirm'}
          onPress={change.send}
        >
          {say.sendAnother}
        </Link>
        <Link isDisabled={working !== null} onPress={change.toAddress}>
          {say.useDifferent}
        </Link>
      </div>
    </Step>
  );
}
