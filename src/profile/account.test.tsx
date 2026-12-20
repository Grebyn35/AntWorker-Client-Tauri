import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { failuresOfEachKind } from '../../tests/window/answers';
import { settled, undraw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  accountRead,
  accountReadWith,
  drawInStart,
  THE_ACCOUNT,
  userUpdated,
} from '../../tests/window/frame_reads';
import { AVATAR_PATH } from '../../tests/window/pictures';
import { type Reply, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { opened } from '../../tests/window/start';
import { HeldAccount, useAccountRead } from './account';

afterEach(undrawAndRemoveStandInShell);

/**
 * What the test reads of the read of the account: where it is, the account's name and address, its
 * `avatar_url`, or `avatar: none` where it holds none, and a button that sends it again.
 */
function Shows() {
  const read = useAccountRead();
  return (
    <>
      <p>{read.state}</p>
      {read.state === 'read' ? <p>{`${read.account.name} ${read.account.email}`}</p> : null}
      {read.state === 'read' ? <p>{`avatar: ${read.account.avatar_url ?? 'none'}`}</p> : null}
      <button type="button" onClick={read.again}>
        Again
      </button>
    </>
  );
}

/** Draws `HeldAccount` with what the test reads of it, on `shell`, where it takes frames. */
function drawHeld(shell: StandInShell): void {
  drawInStart(
    shell,
    <HeldAccount>
      <Shows />
    </HeldAccount>,
  );
}

/** Draws the area on a stand-in whose reads of the account answer `replies`, in turn, and waits until it holds the first. */
async function accountHeld(...replies: Reply[]): Promise<StandInShell> {
  const shell = shellTakingLines();
  shell.replies('GET /v1/users/me', ...replies);
  drawHeld(shell);
  await screen.findByText('read');
  return shell;
}

test('profile_001_the_area_reads_the_account_as_it_is_drawn_and_holds_its_name_and_address', async () => {
  const shell = shellTakingLines();
  shell.replies('GET /v1/users/me', { kind: 'waits' });

  drawHeld(shell);

  expect(await screen.findByText('reading')).toBeDefined();
  // The area shows that it reads before its effect sends the read.
  await waitFor(() =>
    expect(shell.requestsOf('GET /v1/users/me')).toEqual([{ operation: 'GET /v1/users/me' }]),
  );
  await act(async () => shell.answerWaiting('GET /v1/users/me', accountRead));
  expect(await screen.findByText('read')).toBeDefined();
  expect(screen.getByText(`${THE_ACCOUNT.name} ${THE_ACCOUNT.email}`)).toBeDefined();
});

test('profile_001_the_area_holds_the_avatar_url_of_the_answer_where_it_has_one_and_none_where_it_has_none', async () => {
  for (const [reply, shown] of [
    [accountReadWith({ avatar_url: AVATAR_PATH }), `avatar: ${AVATAR_PATH}`],
    [accountRead, 'avatar: none'],
  ] as const) {
    const shell = shellTakingLines();
    shell.replies('GET /v1/users/me', reply);

    drawHeld(shell);

    expect(await screen.findByText(shown)).toBeDefined();
    expect(screen.getByText(`${THE_ACCOUNT.name} ${THE_ACCOUNT.email}`)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('profile_001_a_read_that_ends_with_a_failure_of_any_kind_holds_the_failure_and_is_sent_again_where_asked', async () => {
  for (const failure of failuresOfEachKind('request.email_unverified')) {
    const shell = shellTakingLines();
    shell.replies('GET /v1/users/me', failure, accountRead);

    drawHeld(shell);

    expect(await screen.findByText('failed')).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Again' }));
    expect(await screen.findByText('read')).toBeDefined();
    expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(2);
    undrawAndRemoveStandInShell();
  }
});

test('profile_002_a_frame_user_updated_has_the_area_read_the_account_again_and_hold_its_answer', async () => {
  const shell = await accountHeld(accountRead, { kind: 'waits' });

  await act(() => shell.frame(userUpdated));

  await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(2));
  expect(screen.getByText('read')).toBeDefined();
  expect(screen.getByText(`${THE_ACCOUNT.name} ${THE_ACCOUNT.email}`)).toBeDefined();
  await act(async () => shell.answerWaiting('GET /v1/users/me', accountReadWith({ name: 'Olivia Smith' })));
  expect(await screen.findByText(`Olivia Smith ${THE_ACCOUNT.email}`)).toBeDefined();
});

test('profile_002_a_frame_stream_opened_whose_replay_was_cut_short_has_the_area_read_the_account_again', async () => {
  const shell = await accountHeld(accountRead, accountReadWith({ name: 'Olivia Smith' }));

  await act(() => shell.frame(opened(true)));

  expect(await screen.findByText(`Olivia Smith ${THE_ACCOUNT.email}`)).toBeDefined();
  expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(2);
});

test('profile_002_a_frame_stream_opened_whose_replay_wasnt_cut_short_reads_nothing', async () => {
  const shell = await accountHeld(accountRead);

  await act(() => shell.frame(opened(false)));
  await act(async () => undefined);

  expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1);
});

test('profile_002_a_read_again_that_ends_with_a_failure_of_any_kind_keeps_what_the_area_holds', async () => {
  for (const failure of failuresOfEachKind('request.email_unverified')) {
    const shell = await accountHeld(accountRead, failure);

    await act(() => shell.frame(userUpdated));
    await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(2));
    await act(async () => undefined);

    expect(screen.getByText('read')).toBeDefined();
    expect(screen.getByText(`${THE_ACCOUNT.name} ${THE_ACCOUNT.email}`)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('profile_002_a_frame_while_the_area_holds_no_account_reads_nothing', async () => {
  const shell = shellTakingLines();
  shell.replies('GET /v1/users/me', { kind: 'no_answer' });
  drawHeld(shell);
  await screen.findByText('failed');

  await act(() => shell.frame(userUpdated));
  await act(() => shell.frame(opened(true)));
  await act(async () => undefined);

  expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1);
});

test('profile_003_frames_that_come_while_a_read_is_under_way_make_one_read_again_once_it_has_ended', async () => {
  const shell = shellTakingLines();
  shell.replies('GET /v1/users/me', { kind: 'waits' });
  drawHeld(shell);
  await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1));

  await act(() => shell.frame(userUpdated));
  await act(() => shell.frame(opened(true)));
  await act(async () => undefined);
  expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1);
  await act(async () => shell.answerWaiting('GET /v1/users/me', accountRead));
  await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(2));
  await act(() => shell.frame(userUpdated));
  await act(() => shell.frame(userUpdated));
  await act(async () => shell.answerWaiting('GET /v1/users/me', accountReadWith({ name: 'Olivia Smith' })));

  await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(3));
  await act(async () => shell.answerWaiting('GET /v1/users/me', accountReadWith({ name: 'Olivia Jones' })));
  expect(await screen.findByText(`Olivia Jones ${THE_ACCOUNT.email}`)).toBeDefined();
  await act(async () => undefined);
  expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(3);
});

test('profile_003_a_frame_during_a_first_read_that_fails_reads_nothing_once_it_has_ended', async () => {
  const shell = shellTakingLines();
  shell.replies('GET /v1/users/me', { kind: 'waits' });
  drawHeld(shell);
  await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1));

  await act(() => shell.frame(userUpdated));
  await act(async () => shell.answerWaiting('GET /v1/users/me', { kind: 'no_answer' }));
  await screen.findByText('failed');
  await act(async () => undefined);

  expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1);
});

test('profile_003_a_frame_during_a_read_again_that_fails_reads_the_account_again_once_that_read_has_ended', async () => {
  const shell = await accountHeld(accountRead, { kind: 'waits' });
  await act(() => shell.frame(userUpdated));
  await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(2));

  await act(() => shell.frame(userUpdated));
  await act(async () => shell.answerWaiting('GET /v1/users/me', { kind: 'no_answer' }));

  await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(3));
  expect(screen.getByText(`${THE_ACCOUNT.name} ${THE_ACCOUNT.email}`)).toBeDefined();
  await act(async () => shell.answerWaiting('GET /v1/users/me', accountReadWith({ name: 'Olivia Smith' })));
  expect(await screen.findByText(`Olivia Smith ${THE_ACCOUNT.email}`)).toBeDefined();
});

test('profile_003_a_frame_during_a_read_that_ends_once_the_area_went_reads_nothing_again', async () => {
  const shell = shellTakingLines();
  shell.replies('GET /v1/users/me', { kind: 'waits' });
  drawHeld(shell);
  await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1));
  await act(() => shell.frame(userUpdated));

  undraw();
  await act(async () => shell.answerWaiting('GET /v1/users/me', accountRead));
  await settled();

  expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1);
});
