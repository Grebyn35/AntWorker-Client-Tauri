import { screen, waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { pressByKey, toastOf } from '../../tests/window/page';
import { type Reply, removeStandInShell } from '../../tests/window/shell';
import { read, signedIn } from '../../tests/window/start';
import { throwingOnPurpose } from '../../tests/window/throws';
import { answerTheUpdate, expectLineUnder } from '../../tests/window/update';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { THE_ACCOUNT } from '../../tests/window/window_frame_reads';

beforeEach(throwingOnPurpose);
afterEach(removeStandInShell);

/**
 * An answer to the read of the account whose name is no text, which the account's control throws on
 * as it is drawn. The copy of the contract documents no such account: the test proves what the
 * window does with a screen that throws, whatever has it throw (TEST-04).
 */
const NO_ACCOUNT_TO_DRAW: Reply = {
  kind: 'success',
  status: 200,
  body: { ...THE_ACCOUNT, name: { first: 'Ada' } },
  checked: false,
};

test(
  'shell_104_a_screen_of_the_window_that_throws_gives_way_to_the_panel_over_the_line_of_the_update_beside_the_toasts',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    answerTheUpdate(shell, { version: '1.5.0' });
    shell.replies('GET /v1/users/me', NO_ACCOUNT_TO_DRAW);
    shell.answer('restart', () => Promise.reject('not_opened_again'));

    await startTheWindow();

    await expectLineUnder(await screen.findByRole('heading', { name: 'Something went wrong' }));
    expect(screen.queryByRole('complementary')).toBeNull();
    await pressByKey(screen.getByRole('button', { name: 'Restart' }));
    await waitFor(() => expect(toastOf("Couldn't restart the app")).toBeDefined());
  },
);
