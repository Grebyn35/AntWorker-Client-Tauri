import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test } from 'vitest';
import { removeStandInShell } from '../../tests/window/shell';
import { SIGN_OUT, signOutAnswered } from '../../tests/window/sign_in';
import { read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';

afterEach(removeStandInShell);

/** The plain line's button, where it shows. */
const restartToUpdate = () => screen.queryByRole('button', { name: 'Restart to update' });

test(
  'shell_015_the_plain_line_shows_under_the_start_up_screen_while_the_reads_of_the_window_s_frame_are_under_way',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.answer('update_status', () => ({ version: '1.5.0' }));
    shell.replies('GET /v1/users/me', { kind: 'waits' });

    await startTheWindow();
    await waitFor(() => expect(shell.requestsOf('GET /v1/users/me')).toHaveLength(1));

    expect(screen.getByRole('status', { name: 'Starting' })).toBeDefined();
    await waitFor(() => expect(restartToUpdate()).not.toBeNull());
  },
);

test(
  'shell_015_the_plain_line_shows_under_a_screen_before_the_app_and_not_while_the_window_s_frame_shows',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn, { kind: 'none' });
    shell.answer('update_status', () => ({ version: '1.5.0' }));
    shell.replies(SIGN_OUT, signOutAnswered);

    await startTheWindow();
    const sidebar = await screen.findByRole('complementary');

    expect(await within(sidebar).findByText('Update ready')).toBeDefined();
    expect(restartToUpdate()).toBeNull();
    expect(screen.getByText('A new version is ready.').closest('[hidden]')).not.toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'Olivia Owner, account menu' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Sign out' }),
    );
    await screen.findByRole('heading', { name: 'Sign in' });
    await waitFor(() => expect(restartToUpdate()).not.toBeNull());
    expect(screen.getByText('A new version is ready.').closest('[hidden]')).toBeNull();
  },
);
