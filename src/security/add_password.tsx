// The dialog that adds a password to an account that has none, `Dlg-04-Passwords.dc.html`,
// `POST /v1/users/me/identities/password` (SECURITY-022 to SECURITY-024).

import { useRef, useState } from 'react';
import { useOpening } from '../components';
import type { Identities } from '../contract';
import {
  DialogForm,
  DialogFrame,
  namesField,
  refusedAs,
  type SendFailure,
  send,
  toastDone,
  useRequests,
} from '../shell';
import { PasswordField, refusedPassword } from '../sign_in';
import { say } from './words';

/** What the dialog takes. */
interface AddPasswordProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** The names of the providers that sign the person in too, as a sentence names them, or `null` where there is none. */
  readonly through: string | null;
  /** Takes the ways into the account that the API answers. */
  readonly onAdded: (identities: Identities) => void;
  /** Reads the ways into the account again. */
  readonly readAgain: () => void;
}

/** The dialog, of which each opening draws one of its own. */
export function AddPassword(props: AddPasswordProps) {
  return <Dialog key={useOpening(props.isOpen)} {...props} />;
}

/** One opening of the dialog. */
function Dialog({ isOpen, onClose, through, onAdded, readAgain }: AddPasswordProps) {
  const requests = useRequests(isOpen);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const shows = (failure: SendFailure): boolean => {
    if (refusedAs(failure, 'auth.password_already_set')) {
      readAgain();
    }
    const refused = namesField(failure, '/password');
    if (refused) {
      setError(refusedPassword(password));
      field.current?.focus();
    }
    return refused;
  };
  const add = (): void =>
    requests.sends({
      title: say.couldntAddPassword,
      send: async () => {
        setError(null);
        const { body } = await send({
          operation: 'POST /v1/users/me/identities/password',
          body: { password },
        });
        onClose();
        onAdded(body);
        toastDone(say.passwordAdded, say.nowSignInWithThis);
      },
      shows,
    });
  return (
    <DialogFrame isOpen={isOpen} onClose={onClose} isHeld={requests.working}>
      <DialogForm
        icon="Lock"
        title={say.addingPassword}
        line={through === null ? say.signInWithThis : say.signInWithThisToo(through)}
        requests={requests}
        submit={say.addPassword}
        onSubmit={add}
      >
        <PasswordField
          kind="chosen"
          value={password}
          onChange={setPassword}
          isWaiting={requests.working}
          error={error}
          autoFocus
          inputRef={field}
        />
      </DialogForm>
    </DialogFrame>
  );
}
