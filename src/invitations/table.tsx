// The table of a workspace's invitations, a row for each, with the menus of what the person may do with it,
// and the still bars of its place (SHELL-092, `App-03-Invitations.dc.html`, `App-04-Invitations-states.dc.html`).

import { type ReactNode, useState } from 'react';
import {
  buttonVariants,
  Dropdown,
  Icons,
  Label,
  Skeleton,
  Spinner,
  StatusPill,
  Table,
  Tooltip,
} from '../components';
import type { Invitation, Role } from '../contract';
import {
  CellBar,
  type LostFocus,
  type Moving,
  PersonPicture,
  rowMotion,
  useGivesFocusOn,
  useLosesFocus,
} from '../shell';
import type { SomeoneNamed } from '../workspaces';
import type { Actions } from './changes';
import { idOf } from './live';
import { useUntil } from './until';
import { say } from './words';

/** The words of each role. */
const ROLE_WORDS: Readonly<Record<Role, string>> = {
  owner: say.owner,
  admin: say.admin,
  member: say.member,
};

/**
 * The five columns of a row: the role's, the end's and the menu's at the board's 150, 140 and 56 pixels, of
 * which the first two narrow with the page, and the address's and the inviter's, which share the rest, three
 * parts to two. Under their least widths, 476 pixels together, the table keeps them and scrolls sideways.
 */
const ROW =
  'grid grid-cols-[minmax(120px,1.5fr)_clamp(116px,22%,150px)_minmax(100px,1fr)_clamp(84px,18%,140px)_56px]';

/** The header's row, whose element is React Aria's, on the columns of {@link ROW}. */
const HEADER =
  'block [&>tr]:grid [&>tr]:grid-cols-[minmax(120px,1.5fr)_clamp(116px,22%,150px)_minmax(100px,1fr)_clamp(84px,18%,140px)_56px]';

/** A cell of a row, whose words wrap where the page is narrow, and never leave it. */
const CELL = 'flex h-auto min-h-[35px] min-w-0 items-center [overflow-wrap:anywhere]';

/** The table named `label`, with the header of its columns, over `rows` and `foot`, where there is one. */
function InvitationsTable({
  label,
  rows,
  foot,
}: {
  readonly label: string;
  readonly rows: ReactNode;
  readonly foot?: ReactNode;
}) {
  return (
    <Table>
      <Table.ScrollContainer>
        <Table.Content aria-label={label} className="type-table block min-w-[476px]">
          <Table.Header className={HEADER}>
            <Table.Column isRowHeader={true} className="flex items-center">
              {say.email}
            </Table.Column>
            <Table.Column className="flex items-center">{say.role}</Table.Column>
            <Table.Column className="flex items-center">{say.invitedBy}</Table.Column>
            <Table.Column className="flex items-center">{say.expires}</Table.Column>
            <Table.Column className="flex items-center">
              <span className="sr-only">{say.actions}</span>
            </Table.Column>
          </Table.Header>
          <Table.Body className="block">{rows}</Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
      {foot}
    </Table>
  );
}

/** What a menu of a row takes beside what it offers. */
interface MenuProps {
  /** Gives focus to the list's first control, as the row goes while the menu is open. */
  readonly giveFocus: () => void;
  /** What holds the focus that the menu's button takes with it as it goes. */
  readonly focus: LostFocus;
}

/** Whether a menu of a row is open, with its button, whose focus goes on as the row goes (UI-10). */
function useMenu({ giveFocus, focus }: MenuProps) {
  const button = useLosesFocus(focus);
  const [isOpen, onOpenChange] = useState(false);
  useGivesFocusOn(isOpen, button, giveFocus);
  return { button, isOpen, onOpenChange };
}

/** The menu of the roles that the person may have `invitation` offer, of which it offers one, on a button of that role's words. */
function RoleMenu({
  invitation: { email, role },
  actions: { roles, giveRole, underWay },
  ...menu
}: MenuProps & { readonly invitation: Invitation; readonly actions: Actions }) {
  const { button, isOpen, onOpenChange } = useMenu(menu);
  return (
    <Dropdown isOpen={isOpen} onOpenChange={onOpenChange}>
      <Dropdown.Trigger
        ref={button}
        // The one word of a role never breaks, where a cell's words may.
        className={`${buttonVariants({ variant: 'quiet', size: 'sm' })} -ml-3 whitespace-nowrap [overflow-wrap:normal]`}
        aria-label={say.roleOffered(ROLE_WORDS[role], email)}
        isPending={underWay === 'role'}
        isDisabled={underWay === 'sent'}
      >
        {ROLE_WORDS[role]}
        {underWay === 'role' ? (
          <Spinner aria-hidden size="sm" color="current" />
        ) : (
          <Icons.NavArrowDown width={14} height={14} />
        )}
      </Dropdown.Trigger>
      <Dropdown.Popover placement="bottom start">
        <Dropdown.Menu
          aria-label={say.roleOffered(ROLE_WORDS[role], email)}
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[role]}
          onAction={(key) => {
            const chosen = roles.find((each) => each === key);
            if (chosen !== undefined && chosen !== role) {
              giveRole(chosen);
            }
          }}
        >
          {roles.map((each) => (
            <Dropdown.Item key={each} id={each} textValue={ROLE_WORDS[each]}>
              <Label>{ROLE_WORDS[each]}</Label>
              <Dropdown.ItemIndicator />
            </Dropdown.Item>
          ))}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

/** The menu of what else the person may do with the invitation to `email`: send it again, and cancel it. */
function ActionsMenu({
  email,
  actions: { sendAgain, cancel, underWay },
  ...menu
}: MenuProps & { readonly email: string; readonly actions: Actions }) {
  const { button, isOpen, onOpenChange } = useMenu(menu);
  return (
    <Dropdown isOpen={isOpen} onOpenChange={onOpenChange}>
      <Tooltip>
        <Dropdown.Trigger
          ref={button}
          className={buttonVariants({ variant: 'quiet', size: 'sm' })}
          aria-label={say.actionsFor(email)}
          isPending={underWay === 'sent'}
          isDisabled={underWay === 'role'}
        >
          {underWay === 'sent' ? <Spinner aria-hidden size="sm" color="current" /> : <Icons.MoreHoriz />}
        </Dropdown.Trigger>
        <Tooltip.Content>{say.actions}</Tooltip.Content>
      </Tooltip>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu aria-label={say.actionsFor(email)}>
          {sendAgain === null ? null : (
            <Dropdown.Item id="again" textValue={say.sendAgain} onAction={sendAgain}>
              <Icons.Mail />
              <Label>{say.sendAgain}</Label>
            </Dropdown.Item>
          )}
          {sendAgain === null || cancel === null ? null : <Dropdown.Separator />}
          {cancel === null ? null : (
            <Dropdown.Item
              id="cancel"
              textValue={say.cancelInvitation}
              variant="danger"
              onAction={() => cancel(button.current)}
            >
              <Icons.Xmark />
              <Label>{say.cancelInvitation}</Label>
            </Dropdown.Item>
          )}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

/** Who invited someone: their picture and their name, that they left, a bar while they are read, or nothing. */
function InvitedBy({ inviter }: { readonly inviter: SomeoneNamed }) {
  switch (inviter) {
    case 'reading':
      return <CellBar width="w-[96px]" />;
    case 'no_member':
      return <span className="text-ink-2">{say.someoneWhoLeft}</span>;
    case 'unknown':
      return null;
    default:
      return (
        <span className="flex min-w-0 items-center gap-2.5">
          <PersonPicture name={inviter.name} avatar_url={inviter.avatar_url} />
          <span className="min-w-0 text-ink">{inviter.name}</span>
        </span>
      );
  }
}

/** When an invitation ends, `at`, by how far off it is, or that it has ended. */
function Expiry({ at }: { readonly at: string }) {
  const until = useUntil(at);
  return until === null ? (
    // The pill's one word never breaks, where a cell's words may.
    <StatusPill tone="red" className="whitespace-nowrap [overflow-wrap:normal]">
      {say.expired}
    </StatusPill>
  ) : (
    <span className="text-ink-2">{until}</span>
  );
}

/** What the table of the invitations takes. */
interface RowsProps extends MenuProps {
  readonly invitations: readonly Invitation[];
  readonly actionsOf: (invitation: Invitation) => Actions;
  /** Who invited someone, by their ID. */
  readonly personOf: (id: string) => SomeoneNamed;
  /** How each row that moves does, by the invitation's ID in small letters. */
  readonly moving: Moving;
  /** The invitation of the row that a page of the list added, where one did, with the ref of that row. */
  readonly added: Invitation | null;
  readonly addedRow: (row: HTMLElement | null) => void;
  readonly foot?: ReactNode;
}

/** The table of `invitations`, in their order: to whom each is, the role that it offers, who invited them, and when it ends, with the menus of what the person may do with it. */
export function Rows({
  invitations,
  actionsOf,
  personOf,
  moving,
  added,
  addedRow,
  foot,
  ...menu
}: RowsProps) {
  const row = (invitation: Invitation) => {
    const { id, email, role, inviter_id: inviter, expires_at } = invitation;
    const actions = actionsOf(invitation);
    return (
      <Table.Row
        key={id}
        ref={id === added?.id ? addedRow : undefined}
        id={id}
        textValue={email}
        className={`${ROW} ${rowMotion(moving.get(idOf(id)))}`}
      >
        <Table.Cell className={CELL}>
          <span className="min-w-0 text-ink">{email}</span>
        </Table.Cell>
        <Table.Cell className={CELL}>
          {actions.roles.length === 0 ? (
            ROLE_WORDS[role]
          ) : (
            <RoleMenu invitation={invitation} actions={actions} {...menu} />
          )}
        </Table.Cell>
        <Table.Cell className={CELL}>
          <InvitedBy inviter={inviter === null ? 'no_member' : personOf(inviter)} />
        </Table.Cell>
        <Table.Cell className={CELL}>
          <Expiry at={expires_at} />
        </Table.Cell>
        <Table.Cell className={CELL}>
          {actions.sendAgain === null && actions.cancel === null ? null : (
            <ActionsMenu email={email} actions={actions} {...menu} />
          )}
        </Table.Cell>
      </Table.Row>
    );
  };
  return <InvitationsTable label={say.invitations} foot={foot} rows={invitations.map(row)} />;
}

/** The bars of the table's place (SHELL-092): three rows, in the shape of invitations', of which a screen reader hears `Loading`. */
export function Bars() {
  return (
    <InvitationsTable
      label={say.invitationsLoading}
      rows={[0, 1, 2].map((bar) => (
        <Table.Row key={bar} id={bar} textValue={say.invitationsLoading} className={ROW}>
          <Table.Cell className={CELL}>
            <span className="sr-only">{say.loading}</span>
            <CellBar width="w-[160px]" />
          </Table.Cell>
          <Table.Cell className={CELL}>
            <CellBar width="w-14" />
          </Table.Cell>
          <Table.Cell className={CELL}>
            <span className="flex min-w-0 items-center gap-2.5">
              <Skeleton animationType="none" className="size-6 shrink-0 rounded-pill" />
              <CellBar width="w-[96px]" />
            </span>
          </Table.Cell>
          <Table.Cell className={CELL}>
            <CellBar width="w-[72px]" />
          </Table.Cell>
          <Table.Cell className={CELL}>{null}</Table.Cell>
        </Table.Row>
      ))}
    />
  );
}
