// The table of the members, a row for each, and the still bars of its place (SHELL-092, MEMBERS-002,
// MEMBERS-004, `App-01-Members.dc.html`, `App-02-Members-states.dc.html`).

import type { ReactNode } from 'react';
import { Chip, formatDate, Skeleton, Table } from '../components';
import type { Member, Role } from '../contract';
import {
  CellBar,
  ChangingText,
  type Moving,
  PersonPicture,
  RowMenu,
  type RowMenuFocus,
  RowValue,
  rowMotion,
} from '../shell';
import type { Actions } from './changes';
import { say } from './words';

/** The words of each role. */
export const ROLE_WORDS: Readonly<Record<Role, string>> = {
  owner: say.owner,
  admin: say.admin,
  member: say.member,
};

/**
 * The five columns of a row: the role's, the day's and the menu's at the boards' 150, 130 and 56 pixels, of
 * which the first two narrow with the page, and the name's and the address's, which share the rest. Under
 * their least widths, 472 pixels together, the table keeps them and scrolls sideways.
 */
const ROW =
  'grid grid-cols-[minmax(110px,1fr)_minmax(110px,1fr)_clamp(116px,22%,150px)_clamp(80px,19%,130px)_56px]';

/** The header's row, whose element is React Aria's, on the columns of {@link ROW}. */
const HEADER =
  'block [&>tr]:grid [&>tr]:grid-cols-[minmax(110px,1fr)_minmax(110px,1fr)_clamp(116px,22%,150px)_clamp(80px,19%,130px)_56px]';

/** A cell of a row, whose words wrap where the page is narrow, and never leave it. */
const CELL = 'flex h-auto min-h-[35px] min-w-0 items-center [overflow-wrap:anywhere]';

/** The table named `label`, with the header of its columns, over `rows` and `foot`, where there is one. */
function MembersTable({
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
        <Table.Content aria-label={label} className="type-table block min-w-[472px]">
          <Table.Header className={HEADER}>
            <Table.Column isRowHeader={true} className="flex items-center">
              {say.name}
            </Table.Column>
            <Table.Column className="flex items-center">{say.email}</Table.Column>
            <Table.Column className="flex items-center">{say.role}</Table.Column>
            <Table.Column className="flex items-center">{say.joined}</Table.Column>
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

/** What the table of the members takes. */
interface RowsProps extends RowMenuFocus {
  readonly members: readonly Member[];
  /** The ID of the person who reads it, as the area holds a member's. */
  readonly you: string;
  /** What the person may do with each member. */
  readonly actionsOf: (member: Member) => Actions;
  /** How each row that moves does, by the member's ID. */
  readonly moving: Moving;
  /** The member of the row that a page of the list added, where one did, with the ref of that row. */
  readonly added: Member | null;
  readonly addedRow: (row: HTMLElement | null) => void;
  readonly foot?: ReactNode;
}

/**
 * The table of `members`, in their order: each one's picture or initials, name, address, role and the day they
 * joined, with `You` beside the name of the person whose ID is `you` (MEMBERS-002), and the menus of what the
 * person may do with each (MEMBERS-020).
 */
export function Rows({ members, you, actionsOf, moving, added, addedRow, foot, ...menu }: RowsProps) {
  const row = (member: Member) => {
    const { user_id, name, email, role, joined_at, avatar_url } = member;
    const { roles, giveRole, others, underWay } = actionsOf(member);
    return (
      <Table.Row
        key={user_id}
        ref={user_id === added?.user_id ? addedRow : undefined}
        id={user_id}
        textValue={name}
        className={`${ROW} ${rowMotion(moving.get(user_id))}`}
      >
        <Table.Cell className={CELL}>
          <span className="flex min-w-0 items-center gap-2.5">
            <PersonPicture name={name} avatar_url={avatar_url} />
            <span className="flex min-w-0 flex-wrap items-center gap-x-2.5">
              <span className="min-w-0 text-ink">
                <ChangingText value={name} />
              </span>
              {user_id === you ? <Chip className="shrink-0">{say.you}</Chip> : null}
            </span>
          </span>
        </Table.Cell>
        <Table.Cell className={CELL}>
          <span className="min-w-0 text-ink-2">
            <ChangingText value={email} />
          </span>
        </Table.Cell>
        <Table.Cell className={CELL}>
          <RowValue
            label={say.roleOf(ROLE_WORDS[role], name)}
            value={role}
            values={roles}
            words={ROLE_WORDS}
            onChoose={giveRole}
            isPending={underWay === 'role'}
            isDisabled={underWay === 'other'}
            {...menu}
          />
        </Table.Cell>
        <Table.Cell className={CELL}>
          <span className="text-ink-2">{formatDate(new Date(joined_at), 'date')}</span>
        </Table.Cell>
        <Table.Cell className={CELL}>
          <RowMenu
            label={say.actionsFor(name)}
            tooltip={say.actions}
            actions={others}
            isPending={underWay === 'other'}
            isDisabled={underWay === 'role'}
            {...menu}
          />
        </Table.Cell>
      </Table.Row>
    );
  };
  return <MembersTable label={say.members} foot={foot} rows={members.map(row)} />;
}

/**
 * The bars of the table's place (SHELL-092): three rows, in the shape of members', of which a screen
 * reader hears `Loading` (MEMBERS-004).
 */
export function Bars() {
  return (
    <MembersTable
      label={say.membersLoading}
      rows={[0, 1, 2].map((bar) => (
        <Table.Row key={bar} id={bar} textValue={say.membersLoading} className={ROW}>
          <Table.Cell className={CELL}>
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="sr-only">{say.loading}</span>
              <Skeleton animationType="none" className="size-6 shrink-0 rounded-pill" />
              <CellBar width="w-[120px]" />
            </span>
          </Table.Cell>
          <Table.Cell className={CELL}>
            <CellBar width="w-[160px]" />
          </Table.Cell>
          <Table.Cell className={CELL}>
            <CellBar width="w-14" />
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
