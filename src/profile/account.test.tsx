import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { afterEach, expect, test } from 'vitest';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { accountRead, THE_ACCOUNT } from '../../tests/window/frame_reads';
import { type Reply, shellTakingLines } from '../../tests/window/shell';
import { HeldAccount, useAccountRead } from './account';

afterEach(undrawAndRemoveStandInShell);

/** What the test reads of the read of the account: where it is, the account's name and address, and a button that sends it again. */
function Shows() {
  const read = useAccountRead();
  return (
    <>
      <p>{read.state}</p>
      {read.state === 'read' ? <p>{`${read.account.name} ${read.account.email}`}</p> : null}
      <button type="button" onClick={read.again}>
        Again
      </button>
    </>
  );
}

test('profile_001_the_area_reads_the_account_as_it_is_drawn_and_holds_its_name_and_address', async () => {
  const shell = shellTakingLines();
  shell.replies('GET /v1/users/me', { kind: 'waits' });

  draw(
    <HeldAccount>
      <Shows />
    </HeldAccount>,
  );

  expect(await screen.findByText('reading')).toBeDefined();
  expect(shell.requestsOf('GET /v1/users/me')).toEqual([{ operation: 'GET /v1/users/me' }]);
  await act(async () => shell.answerWaiting('GET /v1/users/me', accountRead));
  expect(await screen.findByText('read')).toBeDefined();
  expect(screen.getByText(`${THE_ACCOUNT.name} ${THE_ACCOUNT.email}`)).toBeDefined();
});

test('profile_001_a_read_that_ends_with_a_failure_of_any_kind_holds_the_failure_and_is_sent_again_where_asked', async () => {
  const failures: Reply[] = [
    { kind: 'refusal', status: 500, code: 'request.internal_error' },
    { kind: 'no_answer' },
    { kind: 'undocumented' },
    { kind: 'answered', code: 'request.email_unverified' },
  ];
  for (const failure of failures) {
    const shell = shellTakingLines();
    shell.replies('GET /v1/users/me', failure, accountRead);

    draw(
      <HeldAccount>
        <Shows />
      </HeldAccount>,
    );

    expect(await screen.findByText('failed')).toBeDefined();
    await userEvent.click(screen.getByRole('button', { name: 'Again' }));
    expect(await screen.findByText('read')).toBeDefined();
    expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(2);
    undrawAndRemoveStandInShell();
  }
});
