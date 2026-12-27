import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { holdsDownloads, PLACE } from '../../tests/window/downloads';
import {
  filesShown,
  OWN_FILES,
  OWN_REPORT,
  ownAsked,
  ownFrame,
  ownRead,
  PLAN_PICKED,
  UPLOAD_OWN,
  uploads,
  WITH_FILES,
} from '../../tests/window/file_list';
import { ACME_WITH_FILES } from '../../tests/window/files';
import { openFiles, shellWithFiles } from '../../tests/window/files_window';
import { toastOf } from '../../tests/window/page';
import type { StandInShell } from '../../tests/window/shell';
import { startTheWindow } from '../../tests/window/window';
import { openAccountMenu, openTitle, toAccount } from '../../tests/window/window_frame';
import { ACME } from '../../tests/window/workspaces';

/** The stand-in of the window of a person whose own files are the report, in Acme, which holds one too. */
function shellWithYourFiles(): StandInShell {
  const shell = shellWithFiles(WITH_FILES, ACME_WITH_FILES);
  shell.replies(OWN_FILES, ownRead(OWN_REPORT));
  return shell;
}

/** The entry `Your files` of the Account sidebar, which shows. */
function entry(): HTMLElement {
  const sidebar = screen.getByRole('navigation', { name: 'Account' });
  return within(sidebar).getByRole('button', { name: 'Your files' });
}

/** Opens the page Your files from the page that shows, by `Account` in the account menu, and waits until it shows one row for each of `count` files. */
async function openYourFiles(count: number): Promise<void> {
  await toAccount();
  await userEvent.click(entry());
  await waitFor(() => expect(openTitle()).toBe('Your files'));
  await filesShown(count);
}

test('your_files_001_the_page_your_files_shows_with_its_entry_in_the_account_sidebar_also_in_no_workspace', async () => {
  for (const workspaces of [[ACME_WITH_FILES], []]) {
    const shell = shellWithFiles(WITH_FILES, ...workspaces);
    shell.replies(OWN_FILES, ownRead(OWN_REPORT));
    await startTheWindow();

    await openYourFiles(1);

    expect(entry().getAttribute('aria-current')).toBe('page');
    expect(shell.requestsOf(OWN_FILES)).toEqual([ownAsked()]);
  }
});

test('your_files_001_where_the_deployment_offers_no_files_there_is_no_such_page_and_no_file_is_read', async () => {
  for (const features of [{ email: true, files: false }, { email: true }]) {
    const shell = shellWithFiles({ ...WITH_FILES, features }, ACME_WITH_FILES);
    shell.replies(OWN_FILES, ownRead(OWN_REPORT));
    await startTheWindow();

    const account = within(await openAccountMenu()).queryByRole('button', { name: 'Account' });
    // The menu has this row only where the account has another page.
    if (account !== null) {
      await userEvent.click(account);
    }

    expect(screen.queryByRole('button', { name: 'Your files' })).toBeNull();
    expect(shell.requestsOf(OWN_FILES)).toEqual([]);
    await userEvent.keyboard('{Escape}');
  }
});

test('your_files_007_an_upload_goes_on_while_the_page_files_shows_which_shows_none_of_it', async () => {
  const shell = shellWithYourFiles();
  shell.replies(UPLOAD_OWN, { kind: 'waits' });
  await startTheWindow();
  await openYourFiles(1);
  await uploads(shell, 0, PLAN_PICKED);
  expect(await filesShown(2)).toEqual(['plan.pdf0%', 'Q3 report.pdf']);

  await userEvent.click(screen.getByRole('button', { name: `Back to ${ACME.name}` }));
  await openFiles();
  const elsewhere = await filesShown(1);
  await openYourFiles(2);

  expect(elsewhere).toEqual(['Q3 report.pdf']);
  expect(await filesShown(2)).toEqual(['plan.pdf0%', 'Q3 report.pdf']);
});

test('your_files_007_the_notice_of_a_file_that_was_turned_away_shows_on_the_page_your_files_alone', async () => {
  const shell = shellWithYourFiles();
  shell.replies(UPLOAD_OWN, { kind: 'refusal', status: 422, code: 'files.unsupported_type' });
  await startTheWindow();
  await openYourFiles(1);
  await uploads(shell, 0, PLAN_PICKED);
  const notice = 'plan.pdf was not added';
  expect(await screen.findByText(notice)).toBeDefined();

  await userEvent.click(screen.getByRole('button', { name: `Back to ${ACME.name}` }));
  await openFiles();
  await filesShown(1);
  expect(screen.queryByText(notice)).toBeNull();
  await openYourFiles(1);

  expect(screen.getByText(notice)).toBeDefined();
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByText(notice)).toBeNull();
});

test('your_files_008_the_downloads_hear_of_a_deleted_file_while_another_page_shows', async () => {
  const shell = shellWithYourFiles();
  const ends = holdsDownloads(shell, PLACE);
  await startTheWindow();
  await openYourFiles(1);
  await userEvent.click(screen.getByRole('button', { name: 'Download Q3 report.pdf' }));
  await userEvent.click(screen.getByRole('button', { name: `Back to ${ACME.name}` }));
  await waitFor(() => expect(openTitle()).not.toBe('Your files'));

  await act(() => shell.frame(ownFrame('user_file.deleted', OWN_REPORT)));
  await ends.failed(0, { kind: 'broke' });

  expect(toastOf("Couldn't download Q3 report.pdf")).toBeDefined();
});
