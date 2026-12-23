// The table of the members, a row for each, and the still bars that stand in its place while the
// first page is read (`App-01-Members.dc.html`, `App-02-Members-states.dc.html`, MEMBERS-002,
// MEMBERS-004).

import { type ReactNode, useState } from 'react';
import { Avatar, Chip, formatDate, initialsOf, Skeleton, Table } from '../components';
import type { Member, Role } from '../contract';
import { usePicture } from '../shell';
import { idOf, type Move } from './live';
import { say } from './words';

/** The words of each role. */
export const ROLE_WORDS: Readonly<Record<Role, string>> = {
  owner: say.owner,
  admin: say.admin,
  member: say.member,
};

/**
 * The four columns of a row: the role's and the day's at the boards' 150 and 130 pixels, which
 * narrow with the page, and the name's and the address's, which share the rest. Under their least
 * widths, 368 pixels together, the table keeps them and scrolls sideways.
 */
const ROW =
  'grid grid-cols-[minmax(110px,1fr)_minmax(110px,1fr)_clamp(76px,22%,150px)_clamp(72px,19%,130px)]';

/** The header's row, whose element is React Aria's, on the columns of {@link ROW}. */
const HEADER =
  'block [&>tr]:grid [&>tr]:grid-cols-[minmax(110px,1fr)_minmax(110px,1fr)_clamp(76px,22%,150px)_clamp(72px,19%,130px)]';

/** A cell of a row, whose words wrap where the page is narrow, and never leave it. */
const CELL = 'flex h-auto min-h-[35px] min-w-0 items-center [overflow-wrap:anywhere]';

/** The member's picture once the window holds it (SHELL-088), and their initials until then and where they have none. */
function Picture({ name, avatar_url }: { readonly name: string; readonly avatar_url: string | undefined }) {
  const shown = usePicture(avatar_url);
  return (
    <Avatar size="sm" variant="soft" aria-hidden={true}>
      {shown === undefined ? null : <Avatar.Image src={shown} alt="" />}
      <Avatar.Fallback>{initialsOf(name)}</Avatar.Fallback>
    </Avatar>
  );
}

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
        <Table.Content aria-label={label} className="type-table block min-w-[368px]">
          <Table.Header className={HEADER}>
            <Table.Column isRowHeader={true} className="flex items-center">
              {say.name}
            </Table.Column>
            <Table.Column className="flex items-center">{say.email}</Table.Column>
            <Table.Column className="flex items-center">{say.role}</Table.Column>
            <Table.Column className="flex items-center">{say.joined}</Table.Column>
          </Table.Header>
          <Table.Body className="block">{rows}</Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
      {foot}
    </Table>
  );
}

/** The motion class of each way in which a row moves, as the kit's README of the table says (UI-09). */
const MOVES: Readonly<Record<Move, string>> = { in: 'motion-row-in', out: 'motion-row-out' };

/** The classes of a row that moves as `move` says, or that doesn't where it is `undefined`. */
function rowOf(move: Move | undefined): string {
  return move === undefined ? ROW : `${ROW} ${MOVES[move]}`;
}

/** `value`, a text of a row, which fades in where it takes the place of another (`Motion-02-Moments.dc.html`). */
function Changing({ value }: { readonly value: string }) {
  const [shown, setShown] = useState({ value, changed: false });
  if (value !== shown.value) {
    setShown({ value, changed: true });
  }
  return (
    <span key={value} className={shown.changed ? 'motion-fade-in' : undefined}>
      {value}
    </span>
  );
}

/**
 * What the table of the members takes: its rows, the ID of the person who reads it, how each row
 * that moves does, by the member's ID in small letters, the member of the row that a page of the
 * list added, where one did, with the ref of that row, and its foot, where there is one.
 */
export interface RowsProps {
  readonly members: readonly Member[];
  readonly you: string;
  readonly moves: ReadonlyMap<string, Move>;
  readonly added: Member | null;
  readonly addedRow: (row: HTMLElement | null) => void;
  readonly foot?: ReactNode;
}

/**
 * The table of `members`, in their order: each one's picture or initials, name, address, role and
 * the day they joined, with `You` beside the name of the person whose ID is `you` (MEMBERS-002).
 */
export function Rows({ members, you, moves, added, addedRow, foot }: RowsProps) {
  return (
    <MembersTable
      label={say.members}
      foot={foot}
      rows={members.map(({ user_id, name, email, role, joined_at, avatar_url }) => (
        <Table.Row
          key={user_id}
          ref={user_id === added?.user_id ? addedRow : undefined}
          id={user_id}
          textValue={name}
          className={rowOf(moves.get(idOf(user_id)))}
        >
          <Table.Cell className={CELL}>
            <span className="flex min-w-0 items-center gap-2.5">
              <Picture name={name} avatar_url={avatar_url} />
              <span className="flex min-w-0 flex-wrap items-center gap-x-2.5">
                <span className="min-w-0 text-ink">
                  <Changing value={name} />
                </span>
                {idOf(user_id) === idOf(you) ? <Chip className="shrink-0">{say.you}</Chip> : null}
              </span>
            </span>
          </Table.Cell>
          <Table.Cell className={CELL}>
            <span className="min-w-0 text-ink-2">
              <Changing value={email} />
            </span>
          </Table.Cell>
          <Table.Cell className={CELL}>
            <Changing value={ROLE_WORDS[role]} />
          </Table.Cell>
          <Table.Cell className={CELL}>
            <span className="text-ink-2">{formatDate(new Date(joined_at), 'date')}</span>
          </Table.Cell>
        </Table.Row>
      ))}
    />
  );
}

/** A still bar of the width `width`, in the shape of a line of a cell. */
function Bar({ width }: { readonly width: string }) {
  return <Skeleton animationType="none" className={`h-2.5 max-w-full rounded-pill ${width}`} />;
}

/**
 * The bars that stand in the table's place while the first page is read: three rows, in the shape of
 * members', of which a screen reader hears `Loading` (MEMBERS-004).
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
              <Bar width="w-[120px]" />
            </span>
          </Table.Cell>
          <Table.Cell className={CELL}>
            <Bar width="w-[160px]" />
          </Table.Cell>
          <Table.Cell className={CELL}>
            <Bar width="w-14" />
          </Table.Cell>
          <Table.Cell className={CELL}>
            <Bar width="w-[72px]" />
          </Table.Cell>
        </Table.Row>
      ))}
    />
  );
}
