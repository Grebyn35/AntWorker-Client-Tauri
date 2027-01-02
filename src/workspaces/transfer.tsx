// The section of the page Settings in which its owner hands the workspace to another member, the dialog in
// which they choose who, and what hands it over, for the page Members too (`App-09-Settings.dc.html`,
// `App-15-Transfer-ownership.dc.html`, `POST /v1/workspaces/{workspace_id}/transfer`, WORKSPACES-041 to
// WORKSPACES-045).

import { type ReactNode, useRef, useState } from 'react';
import { Button, EmptyState, ListBox, Modal, SearchField, Skeleton, useOpening } from '../components';
import type { Member } from '../contract';
import {
  DialogFrame,
  DialogTitle,
  FailureLine,
  FailureNote,
  type ListFocus,
  ListFoot,
  ListSearching,
  type LostFocus,
  PersonPicture,
  refusedAs,
  Section,
  SectionLine,
  type SendFailure,
  send,
  toastDone,
  useListFocus,
  useLosesFocus,
  useLostFocus,
  useOpened,
  useRequests,
  WaitLine,
} from '../shell';
import { useUntilSessionEnds } from '../startup';
import type { OpenWorkspace } from './held';
import type { EndingProps } from './leave';
import { useMembersToChoose } from './members_page';
import { useOpenWorkspace } from './open';
import { say } from './words';

/** The words of each role. */
const ROLES = { owner: say.owner, admin: say.admin, member: say.member } as const;

/** The name of the transfer of the workspace `id`, which is under way until it has ended, also once its dialog has gone with the section. */
const handingOver = (id: string): string => `transfer ${id}`;

/** The section, whose button opens the dialog that hands `workspace` over. */
export function Ownership({ workspace, giveFocus }: EndingProps) {
  const { isOpen, open, close } = useOpened(giveFocus);
  const { changes } = useOpenWorkspace();
  return (
    <Section title={say.ownership}>
      <SectionLine>{say.youOwnIt}</SectionLine>
      <div className="flex">
        <Button
          variant="secondary"
          isPending={changes.changing.has(handingOver(workspace.id))}
          onPress={({ target }) => open(target)}
        >
          {say.transferOwnership}
        </Button>
      </div>
      <TransferOwnership workspace={workspace} isOpen={isOpen} onClose={close} />
    </Section>
  );
}

/**
 * What hands `workspace` over to another of its members, for the dialog, and for the question that the page
 * Members asks of one. It sends the transfer, calls `answered` once the API has answered it, and reads the
 * workspace again, so that the page shows what an admin may do, and then gives what says that it is done, for
 * once what asked has closed. Where the member came to own the workspace meanwhile, what the person asked for
 * holds (WORKSPACES-044). It rejects with the {@link SendFailure} of a transfer that failed.
 */
export function useTransfer({ id, name }: Pick<OpenWorkspace, 'id' | 'name'>) {
  const { readOne } = useOpenWorkspace();
  const untilSessionEnds = useUntilSessionEnds();
  return async (to: Member, answered?: () => void): Promise<() => void> => {
    try {
      await send({
        operation: 'POST /v1/workspaces/{workspace_id}/transfer',
        path: { workspace_id: id },
        body: { user_id: to.user_id },
      });
    } catch (failure) {
      if (!refusedAs(failure as SendFailure, 'workspaces.already_owner')) {
        throw failure;
      }
    }
    answered?.();
    await readOne(id);
    // The toast names a member and the workspace, so it goes with the session (ARCH-13).
    return () => untilSessionEnds(toastDone(say.nowOwns(to.name, name), say.youAreAdmin));
  };
}

/** What the dialog takes. */
interface TransferOwnershipProps {
  readonly workspace: OpenWorkspace;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

/** The dialog, of which each opening draws one of its own, whose list is read as it opens. */
function TransferOwnership(props: TransferOwnershipProps) {
  return <Dialog key={useOpening(props.isOpen)} {...props} />;
}

/** One opening of the dialog. */
function Dialog({ workspace, isOpen, onClose }: TransferOwnershipProps) {
  const requests = useRequests(isOpen);
  return (
    <DialogFrame isOpen={isOpen} onClose={onClose} isHeld={requests.working}>
      <Choice workspace={workspace} onClose={onClose} requests={requests} />
    </DialogFrame>
  );
}

/** What the dialog holds: the list of the members but the owner, of whom the person chooses one, and the two buttons. */
function Choice({
  workspace,
  onClose,
  requests,
}: Omit<TransferOwnershipProps, 'isOpen'> & { readonly requests: ReturnType<typeof useRequests> }) {
  const transfer = useTransfer(workspace);
  const { changes } = useOpenWorkspace();
  const list = useMembersToChoose(workspace.id, ({ role }) => role === 'owner');
  const [words, setWords] = useState('');
  const [chosenId, setChosenId] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const focus = useListFocus(field);
  const buttonFocus = useLostFocus(() => field.current?.focus());
  const { shown } = list;
  const chosen =
    (shown.kind === 'rows' ? shown.rows : []).find((member) => member.user_id === chosenId) ?? null;
  const { working, until, failed } = requests;
  const transfersTo = (to: Member): void =>
    requests.sends({
      title: say.couldntTransfer,
      send: () =>
        changes.during(handingOver(workspace.id), async () => {
          const says = await transfer(to);
          onClose();
          says();
        }),
      shows: (failure) => {
        if (refusedAs(failure, 'workspaces.member_not_found')) {
          list.follow();
        }
        return false;
      },
    });
  return (
    <>
      <DialogTitle icon={null} title={say.transferOwnershipOf(workspace.name)} />
      <Modal.Body className="flex flex-col gap-4">
        <p className="type-body m-0 text-ink-2">{say.chooseNewOwner}</p>
        <div className="flex flex-col gap-1">
          <SearchField
            aria-label={say.searchMembers}
            value={words}
            onChange={(next) => {
              setWords(next);
              list.search(next);
            }}
            autoFocus
          >
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input ref={field} placeholder={say.searchMembers} />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
          <ListSearching searching={list.searching} />
        </div>
        <div className="flex max-h-[264px] shrink-0 flex-col overflow-y-auto">
          <Members list={list} focus={focus} chosenId={chosenId} onChoose={setChosenId} isHeld={working} />
          <ListFoot list={list} focus={focus.foot} />
        </div>
        {until === null ? null : <WaitLine until={until} words={say.tooManyTries} />}
        {failed === null ? null : <FailureLine {...failed} />}
      </Modal.Body>
      <Modal.Footer>
        <Button slot="close" variant="secondary" isDisabled={working}>
          {say.cancel}
        </Button>
        {chosen === null && !working ? (
          <Button variant="primary" isDisabled>
            {say.transferOwnership}
          </Button>
        ) : (
          <Transfers
            focus={buttonFocus}
            isPending={working}
            isWaiting={until !== null}
            onPress={() => {
              if (chosen !== null) {
                transfersTo(chosen);
              }
            }}
          />
        )}
      </Modal.Footer>
    </>
  );
}

/** What the button that hands the workspace over takes, while a row that shows is of who was chosen, and while the request is under way. */
interface TransfersProps {
  /** What holds the focus that the button takes with it, as it gives way to one that takes no press (UI-10). */
  readonly focus: LostFocus;
  readonly isPending: boolean;
  readonly isWaiting: boolean;
  readonly onPress: () => void;
}

/** The button that hands the workspace over. A disabled one holds no focus, so another takes its place where the row of who was chosen goes. */
function Transfers({ focus, ...button }: TransfersProps) {
  return (
    <Button ref={useLosesFocus(focus)} variant="primary" {...button}>
      {say.transferOwnership}
    </Button>
  );
}

/** What the place of the list takes. */
interface MembersProps {
  readonly list: ReturnType<typeof useMembersToChoose>;
  readonly focus: ListFocus;
  /** The ID of the member that the person chose, or `null`. */
  readonly chosenId: string | null;
  readonly onChoose: (id: string) => void;
  /** Whether the list takes no choice, as while the transfer is under way. */
  readonly isHeld: boolean;
}

/** The rows of the members, or what stands in their place while they are read, where they couldn't be, and where there are none. */
function Members({ list, focus, chosenId, onChoose, isHeld }: MembersProps): ReactNode {
  const { shown } = list;
  if (shown.kind === 'bars') {
    return [0, 1, 2].map((bar) => (
      <div key={bar} className="flex h-12 items-center gap-2.5 px-2.5">
        <Skeleton animationType="none" className="size-6 shrink-0 rounded-pill" />
        <Skeleton animationType="none" className="h-3 w-2/5 rounded-pill" />
      </div>
    ));
  }
  if (shown.kind === 'failed') {
    return (
      <FailureNote
        title={say.couldntLoadMembers}
        failure={shown.failure}
        onTryAgain={list.again}
        focus={focus.note}
      />
    );
  }
  if (shown.rows.length === 0 && shown.next_cursor === null) {
    return shown.asks.search === '' ? (
      <EmptyState>{say.nobodyElse}</EmptyState>
    ) : (
      <p role="status" className="type-ui m-0 px-2.5 py-2 text-ink-2">
        {say.noMembersMatch(shown.asks.search)}
      </p>
    );
  }
  return (
    <ListBox
      aria-label={say.members}
      selectionMode="single"
      disallowEmptySelection
      selectedKeys={chosenId === null ? [] : [chosenId]}
      disabledKeys={isHeld ? shown.rows.map(({ user_id }) => user_id) : []}
      onSelectionChange={(keys) => {
        const [id] = keys === 'all' ? [] : [...keys];
        if (id !== undefined) {
          onChoose(String(id));
        }
      }}
      className="flex flex-col gap-px p-0"
    >
      {shown.rows.map((member) => (
        <ListBox.Item
          key={member.user_id}
          ref={member.user_id === shown.added?.user_id ? focus.addedRow : undefined}
          id={member.user_id}
          textValue={member.name}
          className="gap-2.5 py-1.5 pr-9 pl-2.5"
        >
          <PersonPicture name={member.name} avatar_url={member.avatar_url} />
          <span className="flex min-w-0 flex-1 flex-col [overflow-wrap:anywhere]">
            <span className="type-label-strong text-ink">{member.name}</span>
            <span className="type-meta text-ink-2">{member.email}</span>
          </span>
          <span className="type-table text-ink-2">{ROLES[member.role]}</span>
          <ListBox.ItemIndicator />
        </ListBox.Item>
      ))}
    </ListBox>
  );
}
