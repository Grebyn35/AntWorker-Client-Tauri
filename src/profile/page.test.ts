import { screen, waitFor, within } from '@testing-library/dom';
import { act } from 'react';
import { expect, test } from 'vitest';
import { expectInOrder } from '../../tests/window/page';
import { profileShown, WITH_BOTH } from '../../tests/window/profile';
import { read, signedIn } from '../../tests/window/start';
import { shellOfTheWindow, startTheWindow } from '../../tests/window/window';
import { accountControlShown, openTitle, toAccount } from '../../tests/window/window_frame';
import { ACME, LIST, workspacesRead } from '../../tests/window/workspaces';

/** The headings of the page's sections, in their order. */
const sections = (): (string | null)[] =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

test('profile_006_account_opens_on_the_page_profile_whose_entry_stands_first_also_in_no_workspace', async () => {
  for (const [offered, workspaces, entries] of [
    [WITH_BOTH, [ACME], ['Profile', 'Your files']],
    [{ ...WITH_BOTH, features: { email: false } }, [], ['Profile']],
  ] as const) {
    const shell = shellOfTheWindow(read(offered), signedIn);
    shell.replies(LIST, workspacesRead(...workspaces));
    await startTheWindow();
    await accountControlShown();

    await toAccount();

    await waitFor(() => expect(openTitle()).toBe('Profile'));
    const sidebar = within(screen.getByRole('navigation', { name: 'Account' }));
    expect(sidebar.getAllByRole('button').map((entry) => entry.textContent)).toEqual(entries);
    expect(sidebar.getByRole('button', { name: 'Profile' }).getAttribute('aria-current')).toBe('page');
    await act(async () => undefined);
  }
});

test('profile_007_the_page_shows_its_title_over_the_sections_photo_name_and_email', async () => {
  await profileShown();

  expect(sections()).toEqual(['Photo', 'Name', 'Email']);
  expectInOrder(
    screen.getByRole('heading', { level: 1, name: 'Profile' }),
    ...screen.getAllByRole('heading', { level: 2 }),
  );
});

test('profile_007_where_the_deployment_offers_no_files_there_is_no_section_photo', async () => {
  for (const features of [{ email: true, files: false }, { email: true }]) {
    await profileShown(undefined, { ...WITH_BOTH, features });

    expect(sections().at(-2)).toBe('Name');
    expect(screen.queryByRole('region', { name: 'Photo' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Upload photo' })).toBeNull();
  }
});
