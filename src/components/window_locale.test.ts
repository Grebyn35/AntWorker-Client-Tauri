import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { webviewInSwedish } from '../../tests/window/locale';
import { removeStandInShell } from '../../tests/window/shell';
import { read, signedIn } from '../../tests/window/start';
import { answerTheUpdate } from '../../tests/window/update';
import { IMPORT_BOUND, shellOfTheWindow, startTheWindow } from '../../tests/window/window';

afterEach(() => {
  vi.restoreAllMocks();
  removeStandInShell();
});

test(
  'components_026_react_aria_s_parts_write_in_the_window_s_language_in_the_window_that_the_composition_file_draws',
  IMPORT_BOUND,
  async () => {
    const shell = shellOfTheWindow(read(), signedIn);
    shell.answer('region', () => 'SE');
    answerTheUpdate(shell, { version: '1.5.0' });
    shell.answer('restart_to_update', () => Promise.reject('install_failed'));
    await startTheWindow();
    const restart = await screen.findByRole('button', { name: 'Restart' });
    webviewInSwedish();

    await userEvent.click(restart);

    expect(await screen.findByRole('region', { name: '1 notification.' })).toBeDefined();
  },
);
