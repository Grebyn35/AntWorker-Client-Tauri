import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { ACME, workspacesRead } from '../../tests/window/frame_reads';
import { type Reply, shellTakingLines } from '../../tests/window/shell';
import { HeldWorkspace, useOpenWorkspace } from './open';

afterEach(undrawAndRemoveStandInShell);

/** What the test reads of the read of the workspace that opens: where it is, the open workspace's name or `none`, and a button that sends it again. */
function Shows() {
  const read = useOpenWorkspace();
  return (
    <>
      <p>{read.state}</p>
      {read.state === 'read' ? <p>{`open: ${read.open?.name ?? 'none'}`}</p> : null}
      <button type="button" onClick={read.again}>
        Again
      </button>
    </>
  );
}

/** A workspace that the person joined before Acme. */
const OLDER = {
  ...ACME,
  id: '1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9',
  name: 'Side Project',
  joined_at: '2026-11-01T10:00:00Z',
};

test('workspaces_001_the_area_reads_one_workspace_as_it_is_drawn_and_opens_the_first_that_the_read_answers', async () => {
  const shell = shellTakingLines();
  shell.replies('GET /v1/workspaces', { kind: 'waits' });

  draw(
    <HeldWorkspace>
      <Shows />
    </HeldWorkspace>,
  );

  expect(await screen.findByText('reading')).toBeDefined();
  expect(shell.requestsOf('GET /v1/workspaces')).toEqual([
    { operation: 'GET /v1/workspaces', query: { limit: 1 } },
  ]);
  await act(async () => shell.answerWaiting('GET /v1/workspaces', workspacesRead(ACME, OLDER)));
  expect(await screen.findByText('open: Acme')).toBeDefined();
});

test('workspaces_001_where_the_read_answers_no_workspace_none_is_open', async () => {
  const shell = shellTakingLines();
  shell.replies('GET /v1/workspaces', workspacesRead());

  draw(
    <HeldWorkspace>
      <Shows />
    </HeldWorkspace>,
  );

  expect(await screen.findByText('open: none')).toBeDefined();
});

test('workspaces_001_a_read_that_ends_with_a_failure_of_any_kind_holds_the_failure_and_is_sent_again_where_asked', async () => {
  const failures: Reply[] = [
    { kind: 'refusal', status: 500, code: 'request.internal_error' },
    { kind: 'no_answer' },
    { kind: 'undocumented' },
    { kind: 'answered', code: 'request.second_factor_setup_required' },
  ];
  for (const failure of failures) {
    const shell = shellTakingLines();
    shell.replies('GET /v1/workspaces', failure, workspacesRead(ACME));

    draw(
      <HeldWorkspace>
        <Shows />
      </HeldWorkspace>,
    );

    expect(await screen.findByText('failed')).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Again' }));
    expect(await screen.findByText('open: Acme')).toBeDefined();
    expect(shell.requestsOf('GET /v1/workspaces')).toHaveLength(2);
    undrawAndRemoveStandInShell();
  }
});
