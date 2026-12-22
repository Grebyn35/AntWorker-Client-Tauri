import { screen, waitFor } from '@testing-library/dom';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { pressByKey, toastOf } from '../../tests/window/page';
import { removeStandInShell } from '../../tests/window/shell';
import { capabilities, read, signedIn } from '../../tests/window/start';
import { throwingOnPurpose } from '../../tests/window/throws';
import { answerTheUpdate, expectLineUnder } from '../../tests/window/update';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { ACME, THE_ACCOUNT } from '../../tests/window/window_frame_reads';

beforeEach(throwingOnPurpose);
afterEach(removeStandInShell);

/**
 * What the shell answers of each operation that the window sends as its frame opens, where the
 * account's name is an object, which the account's control throws on as it is drawn. The copy of the
 * contract documents no such account: the test proves what the window does with a screen that
 * throws, whatever has it throw (TEST-04).
 */
const ANSWERS: Readonly<Record<string, unknown>> = {
  'GET /v1/capabilities': { status: 200, body: capabilities },
  'GET /v1/users/me': { status: 200, body: { ...THE_ACCOUNT, name: { first: 'Ada' } } },
  'GET /v1/workspaces': { status: 200, body: { items: [ACME], next_cursor: null } },
};

test(
  'shell_104_a_screen_of_the_window_that_throws_gives_way_to_the_panel_over_the_line_of_the_update_beside_the_toasts',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    answerTheUpdate(shell, { version: '1.5.0' });
    shell.answer('send', (input) => ANSWERS[(input as { request: { operation: string } }).request.operation]);
    shell.answer('restart', () => Promise.reject('not_opened_again'));

    await startTheWindow();

    await expectLineUnder(await screen.findByRole('heading', { name: 'Something went wrong' }));
    expect(screen.queryByRole('complementary')).toBeNull();
    await pressByKey(screen.getByRole('button', { name: 'Restart' }));
    await waitFor(() => expect(toastOf("Couldn't restart the app")).toBeDefined());
  },
);
