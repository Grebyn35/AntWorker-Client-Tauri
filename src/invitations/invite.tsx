// The dialog in which a person invites someone to the workspace, `Dlg-07-Workspace-and-invitations.dc.html`,
// `POST /v1/workspaces/{workspace_id}/invitations`.

import { useRef, useState } from 'react';
import {
  Description,
  FieldError,
  formatDate,
  Input,
  Label,
  Radio,
  RadioGroup,
  TextField,
  useOpening,
} from '../components';
import type { Invitation, Role } from '../contract';
import {
  DialogForm,
  DialogFrame,
  type LostFocus,
  namesField,
  refusedAs,
  type SendFailure,
  send,
  toastDone,
  useDrawn,
  useLosesFocus,
  useLostFocus,
  useRequests,
} from '../shell';
import { useCapabilities, useUntilSessionEnds } from '../startup';
import { useRolesBelow } from '../workspaces';
import { say } from './words';

/** The operation that invites someone. */
export const INVITE = 'POST /v1/workspaces/{workspace_id}/invitations';

/** The workspace that someone is invited to. */
interface To {
  readonly id: string;
  readonly name: string;
}

/** What the dialog takes. */
interface InviteSomeoneProps {
  readonly workspace: To;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** Numbers the request as it is sent, and gives what takes the invitation that it was answered with. */
  readonly onSend: () => (invitation: Invitation) => void;
}

/** The dialog, of which each opening draws one of its own. */
export function InviteSomeone(props: InviteSomeoneProps) {
  return <Dialog key={useOpening(props.isOpen)} {...props} />;
}

/** The choice between the two roles below an owner's, of which `role` is chosen. */
function RoleChoice({
  role,
  onChoose,
  isHeld,
  focus,
}: {
  readonly role: Role;
  readonly onChoose: (role: Role) => void;
  readonly isHeld: boolean;
  /** What holds the focus that the choice takes with it, as it goes where the person comes to be an admin. */
  readonly focus: LostFocus;
}) {
  const choices = [
    ['admin', say.admin, say.adminCan],
    ['member', say.member, say.memberCan],
  ] as const;
  return (
    <div ref={useLosesFocus<HTMLDivElement>(focus)} className="contents">
      <RadioGroup
        name="role"
        value={role}
        isDisabled={isHeld}
        onChange={(value) => onChoose(value === 'admin' ? 'admin' : 'member')}
      >
        <Label>{say.role}</Label>
        {choices.map(([value, words, can]) => (
          <Radio key={value} value={value}>
            <Radio.Content>
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              {words}
            </Radio.Content>
            <Description>{can}</Description>
          </Radio>
        ))}
      </RadioGroup>
    </div>
  );
}

/** One opening of the dialog. */
function Dialog({ workspace: { id, name }, isOpen, onClose, onSend }: InviteSomeoneProps) {
  const requests = useRequests(isOpen);
  const { features } = useCapabilities();
  const roles = useRolesBelow();
  const untilSessionEnds = useUntilSessionEnds();
  const drawn = useDrawn(isOpen);
  const [email, setEmail] = useState('');
  const [chosen, setChosen] = useState<Role>('member');
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const focus = useLostFocus(() => field.current?.focus());
  // A role that is below the person's own no more, as once they are an admin, is given no more.
  const role = roles.includes(chosen) ? chosen : 'member';
  const shows = (failure: SendFailure): boolean => {
    const line = refusedAs(failure, 'invitations.already_member')
      ? say.alreadyMember(name)
      : namesField(failure, '/email')
        ? say.validEmail
        : null;
    if (line === null) {
      return false;
    }
    setError(line);
    field.current?.focus();
    return true;
  };
  const invite = (): void =>
    requests.sends({
      title: say.couldntSend,
      send: async () => {
        setError(null);
        // A radio that comes to be disabled loses the focus, which WebKitGTK gives to nothing, so the field takes it, which waits.
        if (document.activeElement?.closest('[role="radiogroup"]')) {
          field.current?.focus();
        }
        const joins = onSend();
        const { status, body } = await send({
          operation: INVITE,
          path: { workspace_id: id },
          body: { email, role },
        });
        // Another may have opened since this one went with the permission.
        if (drawn.current) {
          onClose();
        }
        joins(body);
        const day = formatDate(new Date(body.expires_at), 'date');
        // The toast names an address of the workspace's, so it goes with the session (ARCH-13).
        untilSessionEnds(
          status === 201
            ? toastDone(say.sent, say.hasUntil(body.email, day))
            : toastDone(say.renewed, say.alreadyInvited(body.email, day)),
        );
      },
      shows,
    });
  return (
    <DialogFrame isOpen={isOpen} onClose={onClose} isHeld={requests.working}>
      <DialogForm
        icon="UserPlus"
        title={say.inviteTo(name)}
        line={features.email ? say.theyGetEmail : say.noEmailSent}
        requests={requests}
        tooMany={say.manyInvitations}
        submit={features.email ? say.sendInvitation : say.invite}
        onSubmit={invite}
      >
        <TextField
          name="email"
          type="email"
          purpose={null}
          value={email}
          onChange={setEmail}
          isWaiting={requests.working}
          isInvalid={error !== null}
          validationBehavior="aria"
          autoFocus
        >
          <Label>{say.email}</Label>
          <Input ref={field} placeholder={say.emailExample} />
          {error === null ? null : <FieldError>{error}</FieldError>}
        </TextField>
        {roles.includes('admin') ? (
          <RoleChoice role={role} onChoose={setChosen} isHeld={requests.working} focus={focus} />
        ) : (
          <p className="type-body m-0 text-ink-2">{say.joinAsMember}</p>
        )}
      </DialogForm>
    </DialogFrame>
  );
}
