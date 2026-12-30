// The table of the account's sessions, a row for each, and the still bars of its place
// (`Acct-05-Devices.dc.html`, `Acct-06-Devices-states.dc.html`, SECURITY-036, SECURITY-037).

import type { ReactNode } from 'react';
import { Button, Chip, formatDate, Icons, Skeleton, Table } from '../components';
import type { SessionItem } from '../contract';
import { CellBar, type LostFocus, type Moving, rowMotion, useLosesFocus } from '../shell';
import { useCapabilities } from '../startup';
import { idOf } from './live';
import { say } from './words';

/** How the page names the device of `session`: by the name that it gave, or as one that gave none. */
export function nameOf({ device_name }: SessionItem): string {
  return device_name ?? say.unnamedDevice;
}

/**
 * The four columns of a row: the way of the sign-in, its day and the action at the 160, 150 and 110 pixels
 * of the board, which narrow with the page, and the device's, which has the rest. Under their least widths,
 * 442 pixels together, the table keeps them, and scrolls sideways.
 */
const ROW =
  'grid grid-cols-[minmax(150px,1fr)_clamp(88px,20%,160px)_clamp(104px,19%,150px)_clamp(100px,14%,110px)]';

/** The header's row, whose element is React Aria's, on the columns of {@link ROW}. */
const HEADER =
  'block [&>tr]:grid [&>tr]:grid-cols-[minmax(150px,1fr)_clamp(88px,20%,160px)_clamp(104px,19%,150px)_clamp(100px,14%,110px)]';

/** A cell of a row, whose words wrap where the page is narrow, and never leave it. */
const CELL = 'flex h-auto min-h-[35px] min-w-0 items-center [overflow-wrap:anywhere]';

/** The table named `label`, with the header of its columns, over `rows` and `foot`, where there is one. */
function DeviceTable({
  label,
  rows,
  foot = null,
}: {
  readonly label: string;
  readonly rows: ReactNode;
  readonly foot?: ReactNode;
}) {
  return (
    <Table>
      <Table.ScrollContainer>
        <Table.Content aria-label={label} className="type-table block min-w-[442px]">
          <Table.Header className={HEADER}>
            <Table.Column isRowHeader={true} className="flex items-center">
              {say.device}
            </Table.Column>
            <Table.Column className="flex items-center">{say.signedInWith}</Table.Column>
            <Table.Column className="flex items-center">{say.signedIn}</Table.Column>
            <Table.Column className="flex items-center">
              <span className="sr-only">{say.actions}</span>
            </Table.Column>
          </Table.Header>
          <Table.Body className="block">{rows}</Table.Body>
        </Table.Content>
      </Table.ScrollContainer>
      {foot === null ? null : <Table.Footer className="justify-center">{foot}</Table.Footer>}
    </Table>
  );
}

/** What the button of a row takes: the session, what holds the focus that it takes with it as the row goes, and what its press does. */
interface SignOutProps {
  readonly session: SessionItem;
  readonly focus: LostFocus;
  readonly onPress: (session: SessionItem, button: Element) => void;
}

/** The button that signs the device of `session` out. */
function SignOut({ session, focus, onPress }: SignOutProps) {
  return (
    <Button
      ref={useLosesFocus(focus)}
      variant="quiet"
      size="sm"
      className="ml-auto whitespace-nowrap"
      aria-label={say.signOutIt(nameOf(session))}
      onPress={({ target }) => onPress(session, target)}
    >
      {say.signOut}
    </Button>
  );
}

/** What the table of the sessions takes. */
interface DeviceRowsProps {
  readonly sessions: readonly SessionItem[];
  /** How each row that moves does, by the session's ID in small letters. */
  readonly moving: Moving;
  /** The session of the row that a page of the list added, where one did, with the ref of that row. */
  readonly added: SessionItem | null;
  readonly addedRow: (row: HTMLElement | null) => void;
  readonly focus: LostFocus;
  /** What asks to sign a device out, by the button that was pressed. */
  readonly onSignOut: SignOutProps['onPress'];
  readonly foot: ReactNode;
}

/** The table of `sessions`, in their order, over `foot`, where there is one (SECURITY-036, SECURITY-041). */
export function DeviceRows({ sessions, moving, added, addedRow, focus, onSignOut, foot }: DeviceRowsProps) {
  const { sign_in_providers: listed } = useCapabilities();
  /** What `session` was begun with: a password, or a provider, by its name, or by its key where the deployment lists it no more. */
  const beganWith = ({ provider }: SessionItem): string =>
    provider === null ? say.password : (listed.find((each) => each.provider === provider)?.name ?? provider);
  return (
    <DeviceTable
      label={say.devices}
      foot={foot}
      rows={sessions.map((session) => (
        <Table.Row
          key={session.id}
          ref={session.id === added?.id ? addedRow : undefined}
          id={session.id}
          textValue={nameOf(session)}
          className={`${ROW} ${rowMotion(moving.get(idOf(session.id)))}`}
        >
          <Table.Cell className={CELL}>
            <span className="flex min-w-0 items-center gap-2.5">
              <span aria-hidden="true" className="flex shrink-0 text-ink-2">
                <Icons.Laptop />
              </span>
              <span className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                <span className={session.device_name === null ? 'text-ink-2' : undefined}>
                  {nameOf(session)}
                </span>
                {session.current ? <Chip>{say.thisDevice}</Chip> : null}
              </span>
            </span>
          </Table.Cell>
          <Table.Cell className={CELL}>
            <span className="text-ink-2">{beganWith(session)}</span>
          </Table.Cell>
          <Table.Cell className={CELL}>
            <span className="text-ink-2">{formatDate(new Date(session.created_at), 'date')}</span>
          </Table.Cell>
          <Table.Cell className={CELL}>
            {session.current ? null : <SignOut session={session} focus={focus} onPress={onSignOut} />}
          </Table.Cell>
        </Table.Row>
      ))}
    />
  );
}

/** The bars of the table's place (SHELL-092): three rows, in the shape of sessions', of which a screen reader hears `Loading`. */
export function DeviceBars() {
  return (
    <DeviceTable
      label={say.devicesLoading}
      rows={[0, 1, 2].map((bar) => (
        <Table.Row key={bar} id={bar} textValue={say.devicesLoading} className={ROW}>
          <Table.Cell className={CELL}>
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="sr-only">{say.loading}</span>
              <Skeleton animationType="none" className="size-4 shrink-0 rounded-pill" />
              <CellBar width="w-[140px]" />
            </span>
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
