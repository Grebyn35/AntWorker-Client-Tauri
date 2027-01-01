// The dialog in which a person creates a workspace, `Dlg-07-Workspace-and-invitations.dc.html`,
// `POST /v1/workspaces` (WORKSPACES-047 to WORKSPACES-049).

import { useRef, useState } from 'react';
import { FieldError, Input, Label, TextField, useOpening } from '../components';
import { DialogForm, DialogFrame, type SendFailure, send, useDrawn, useRequests } from '../shell';
import type { OpenWorkspace } from './held';
import { refusedName } from './refused_name';
import { say } from './words';

/** What the dialog takes. */
interface CreateWorkspaceProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** Opens the workspace that the API created. */
  readonly onCreated: (workspace: OpenWorkspace) => void;
}

/** The dialog, of which each opening draws one of its own. */
export function CreateWorkspace(props: CreateWorkspaceProps) {
  return <Dialog key={useOpening(props.isOpen)} {...props} />;
}

/** One opening of the dialog. */
function Dialog({ isOpen, onClose, onCreated }: CreateWorkspaceProps) {
  const requests = useRequests(isOpen);
  const drawn = useDrawn(isOpen);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const shows = (failure: SendFailure): boolean => {
    const line = refusedName(failure, name);
    if (line === null) {
      return false;
    }
    setError(line);
    field.current?.focus();
    return true;
  };
  const create = (): void =>
    requests.sends({
      title: say.couldntCreate,
      send: async () => {
        setError(null);
        const { body } = await send({ operation: 'POST /v1/workspaces', body: { name } });
        // Another may have opened since this one went with what the deployment offers.
        if (drawn.current) {
          onClose();
        }
        onCreated(body);
      },
      shows,
    });
  return (
    <DialogFrame isOpen={isOpen} onClose={onClose} isHeld={requests.working}>
      <DialogForm
        icon="Building"
        title={say.createOne}
        line={say.youllOwnIt}
        requests={requests}
        submit={say.createWorkspace}
        onSubmit={create}
      >
        <TextField
          name="name"
          purpose={null}
          value={name}
          onChange={setName}
          isWaiting={requests.working}
          isInvalid={error !== null}
          validationBehavior="aria"
          autoFocus
        >
          <Label>{say.workspaceName}</Label>
          <Input ref={field} />
          {error === null ? null : <FieldError>{error}</FieldError>}
        </TextField>
      </DialogForm>
    </DialogFrame>
  );
}
