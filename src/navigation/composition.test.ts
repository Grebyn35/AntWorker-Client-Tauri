import { within } from '@testing-library/dom';
import { afterEach, expect, test } from 'vitest';
import { removeStandInShell } from '../../tests/window/shell';
import { read, signedIn } from '../../tests/window/start';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { openAccountMenu } from '../../tests/window/window_frame';
import { THE_ACCOUNT } from '../../tests/window/window_frame_reads';

afterEach(removeStandInShell);

test(
  'navigation_006_the_composition_file_gives_the_window_s_frame_no_account_page_so_its_menu_offers_no_account',
  IMPORT_BOUND,
  async () => {
    shellOfTheWindow(read(), signedIn);

    await startTheWindow();

    const menu = await openAccountMenu(THE_ACCOUNT.name);
    expect(within(menu).queryByRole('button', { name: 'Account' })).toBeNull();
    expect(within(menu).getByRole('button', { name: 'Sign out' })).toBeDefined();
  },
);
