import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { GONE, INTERNAL_ERROR } from '../../tests/window/answers';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { drawInStart, workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID, kept, LIST, readOf, shellKeeping } from '../../tests/window/workspace_again';
import { ACME, NORTHWIND, workspacesRead } from '../../tests/window/workspaces';
import type { SendFailure } from '../shell';
import { HeldWorkspace, useOpenWorkspace } from './index';

/** What came of the last press of `Open Northwind`: that it opened, or the kind of its failure. */
let ended: string | null = null;

/** The name of the open workspace, with a button that opens Northwind by its ID, as an area does of a workspace that the person joined. */
function Shows() {
  const read = useOpenWorkspace();
  const opens = (): void => {
    read.openById(NORTHWIND.id).then(
      () => {
        ended = 'opened';
      },
      ({ kind }: SendFailure) => {
        ended = kind;
      },
    );
  };
  return (
    <>
      <p>{read.state === 'read' ? (read.open?.name ?? 'None') : read.state}</p>
      <button type="button" onClick={opens}>
        Open Northwind
      </button>
    </>
  );
}

/** Draws {@link Shows}, where the read of the person's workspaces gives `list` and those of one by its ID `replies`, in turn, and presses its button once it shows `shown`. */
async function opensFrom(list: Reply, shown: string, ...replies: Reply[]): Promise<StandInShell> {
  ended = null;
  const shell = shellKeeping(list);
  shell.replies(BY_ID, ...replies);
  drawInStart(
    shell,
    <HeldWorkspace>
      <Shows />
    </HeldWorkspace>,
  );
  await screen.findByText(shown);
  await userEvent.click(screen.getByRole('button', { name: 'Open Northwind' }));
  return shell;
}

/** Does as {@link opensFrom} of a person in Acme. */
const opensNorthwind = (...replies: Reply[]): Promise<StandInShell> =>
  opensFrom(workspacesRead(ACME), 'Acme', ...replies);

test('workspaces_057_a_workspace_that_the_person_joined_is_read_and_opens_and_is_kept_and_read_again', async () => {
  const renamed = workspaceRead(NORTHWIND, { name: 'Northwind Traders' });
  const shell = await opensNorthwind({ kind: 'waits' }, { kind: 'waits' });
  expect([screen.queryByText('Acme') !== null, ended]).toEqual([true, null]);
  // A frame that names it before it is open has nothing read.
  await act(() => shell.frame(workspaceUpdated(NORTHWIND.id)));

  await act(async () => shell.answerWaiting(BY_ID, workspaceRead(NORTHWIND)));

  expect(screen.getByText('Northwind')).toBeDefined();
  expect([ended, kept(shell).at(-1)]).toEqual(['opened', { choice: { workspace_id: NORTHWIND.id } }]);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(NORTHWIND.id), readOf(NORTHWIND.id)]);
  await act(async () => shell.answerWaiting(BY_ID, renamed));
  expect(screen.getByText('Northwind Traders')).toBeDefined();
});

test('workspaces_057_where_that_read_fails_the_area_that_asked_learns_it_and_the_open_one_stays', async () => {
  const shell = await opensNorthwind(INTERNAL_ERROR);
  await settled();

  expect([screen.queryByText('Acme') !== null, ended]).toEqual([true, 'refusal']);
  expect(shell.requestsOf(BY_ID)).toEqual([readOf(NORTHWIND.id)]);
});

test('workspaces_057_the_area_learns_that_it_failed_too_where_no_workspace_is_open_or_none_was_read_yet', async () => {
  for (const [list, shown] of [
    [workspacesRead(), 'None'],
    [{ kind: 'waits' }, 'reading'],
  ] as const) {
    await opensFrom(list, shown, INTERNAL_ERROR);
    await settled();

    expect(ended).toBe('refusal');
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_057_where_a_frame_had_it_open_before_that_read_failed_it_is_open', async () => {
  const shell = await opensNorthwind({ kind: 'waits' }, GONE);
  shell.replies(LIST, workspacesRead({ ...NORTHWIND, id: NORTHWIND.id.toUpperCase() }));
  // Acme went, and the one that the person joined opens in its place.
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await screen.findByText('Northwind');

  await act(async () => shell.answerWaiting(BY_ID, INTERNAL_ERROR));

  expect([ended, screen.queryByText('Northwind') !== null]).toEqual(['opened', true]);
});
