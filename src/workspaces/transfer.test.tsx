import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { failuresOfEachKind, INTERNAL_ERROR, TOO_MANY } from '../../tests/window/answers';
import { moveClock, personWithClock } from '../../tests/window/clock';
import {
  aFrameDrawn,
  expectDisabled,
  expectWaiting,
  expectWorking,
  waitLine,
  withNoFrameDrawn,
} from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { changeTheSearch, SECOND } from '../../tests/window/list';
import { ADAM, memberFrame, membersAsked, OLIVIA, roleChanged } from '../../tests/window/members';
import { barsOf, expectInOrder, expectStillBars, toastOf } from '../../tests/window/page';
import { AVATAR_PATH, pictureShownIn } from '../../tests/window/pictures';
import {
  answersEnded,
  BY_ID,
  button,
  dialog,
  dialogs,
  ENDED,
  expectToGoWithTheSession,
  isGone,
  leavesThePage,
  nameField,
  PROOF,
  presses,
  section,
  sections,
  settingsShown,
  TRANSFER,
  versionOf,
} from '../../tests/window/settings';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { NOTHING_CHANGED, refusal } from '../../tests/window/sign_in';
import { opened } from '../../tests/window/start';
import { workspaceTransferred, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { ACME, MEMBERS, MIA, membersPage, membersRead, SIDE_PROJECT } from '../../tests/window/workspaces';

const TITLE = 'Transfer ownership of Acme';
const FAILED = "Couldn't transfer ownership";

/** The dialog's button that hands the workspace over. */
const transferButton = (): HTMLElement => dialogs(TITLE, 'Transfer ownership');

/** The dialog's search field. */
const field = (): HTMLInputElement =>
  within(dialog(TITLE)).getByRole<HTMLInputElement>('searchbox', { name: 'Search members' });

/** The rows of the dialog's list, by what a screen reader hears of each. */
const rows = (): (string | null)[] =>
  within(dialog(TITLE))
    .queryAllByRole('option')
    .map(({ textContent }) => textContent);

/** The row of the member named `name`. */
const row = (name: string): HTMLElement =>
  within(dialog(TITLE)).getByRole('option', { name: new RegExp(name) });

/** Opens the dialog, on a stand-in whose reads of the members give `members`, in turn, and whose reads of Acme after the first give an admin's. */
async function opensTheDialog(...members: Reply[]): Promise<StandInShell> {
  const shell = await settingsShown({ reads: [versionOf(1), versionOf(1, 'admin')] });
  shell.replies(MEMBERS, ...(members.length === 0 ? [membersRead(MIA, ADAM, OLIVIA)] : members));
  await presses('Transfer ownership');
  await screen.findByRole('dialog', { name: TITLE });
  await settled();
  return shell;
}

/** Opens the dialog, chooses Adam, and presses its button, whose request is answered with `replies`, in turn. */
async function transfers(...replies: Reply[]): Promise<StandInShell> {
  const shell = await opensTheDialog();
  shell.replies(TRANSFER, ...replies);
  await userEvent.click(row('Adam Admin'));
  await userEvent.click(transferButton());
  await waitFor(() => expect(shell.requestsOf(TRANSFER)).toHaveLength(1));
  return shell;
}

test('workspaces_041_the_button_opens_the_dialog_on_its_search_with_nobody_chosen_each_time', async () => {
  const shell = await opensTheDialog();
  const words = 'Choose the member who will own this workspace. You become an admin.';
  expect(within(dialog(TITLE)).getByText(words)).toBeDefined();
  expect(document.activeElement).toBe(field());
  expect(field().placeholder).toBe('Search members');
  await userEvent.click(row('Adam Admin'));
  await userEvent.click(document.querySelector('.modal__backdrop') as Element);
  expect(dialog(TITLE)).toBeDefined();
  // The press took the focus from the dialog, to which React Aria gives it back in the next frame.
  await waitFor(() => expect(dialog(TITLE).contains(document.activeElement)).toBe(true));

  for (const close of [
    () => userEvent.keyboard('{Escape}'),
    () => userEvent.click(dialogs(TITLE, 'Cancel')),
  ]) {
    await close();
    await isGone(TITLE);
    await waitFor(() => expect(document.activeElement).toBe(button('Transfer ownership')));
    await presses('Transfer ownership');
    await waitFor(() => expect(rows()).toHaveLength(2));
    expectDisabled(transferButton(), true);
  }

  expect(shell.requestsOf(MEMBERS)).toHaveLength(3);
  await userEvent.keyboard('{Escape}');
  await isGone(TITLE);
  const line = 'You own this workspace. Hand it to another member, and you become an admin.';
  expect(within(section('Ownership')).getByText(line)).toBeDefined();
});

test('workspaces_041_an_opening_after_a_failure_shows_none', async () => {
  await transfers(INTERNAL_ERROR);
  await within(dialog(TITLE)).findByRole('alert');
  await userEvent.click(dialogs(TITLE, 'Cancel'));
  await isGone(TITLE);

  await presses('Transfer ownership');

  await screen.findByRole('dialog', { name: TITLE });
  expect(within(dialog(TITLE)).queryByRole('alert')).toBeNull();
});

test('workspaces_044_the_toast_leaves_by_itself', async () => {
  const shell = await transfers({ kind: 'waits' });
  shell.replies(BY_ID, { kind: 'waits' });
  personWithClock();
  await answersEnded(shell, TRANSFER);
  await act(async () => shell.answerWaiting(BY_ID, versionOf(2, 'admin')));
  expect(toastOf('Adam Admin now owns Acme')).toBeDefined();

  moveClock(5_000);

  expect(screen.queryByText('Adam Admin now owns Acme')).toBeNull();
  vi.useRealTimers();
});

test('workspaces_042_the_list_holds_each_member_but_the_owner_with_their_address_and_role', async () => {
  const shell = await opensTheDialog({ kind: 'waits' });
  expectStillBars(dialog(TITLE));
  // Each stands for a row, in its shape: a picture beside words.
  expect(barsOf(dialog(TITLE)).children).toHaveLength(3);
  expect(shell.requestsOf(MEMBERS)).toEqual([membersAsked()]);

  await act(async () =>
    shell.answerWaiting(MEMBERS, membersRead({ ...MIA, avatar_url: AVATAR_PATH }, ADAM, OLIVIA)),
  );

  expect(within(dialog(TITLE)).getByRole('listbox', { name: 'Members' })).toBeDefined();
  await waitFor(() => expect(pictureShownIn(row('Mia Member'))).toMatch(/^blob:/));
  expect(rows()).toEqual(['Mia Membermember@example.comMember', 'AAAdam Adminadmin@example.comAdmin']);
});

test('workspaces_042_the_list_takes_its_next_page_and_searches_through_the_api', async () => {
  const shell = await opensTheDialog(
    membersPage(SECOND, MIA),
    membersRead(ADAM, { ...OLIVIA, role: 'member' }),
    { kind: 'waits' },
  );
  await userEvent.click(within(dialog(TITLE)).getByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(rows()).toHaveLength(3));
  expect(document.activeElement).toBe(row('Adam Admin'));
  field().focus();

  await changeTheSearch((person) => person.keyboard('zoe'));

  expect(field().value).toBe('zoe');
  expect(within(dialog(TITLE)).getByText('Searching')).toBeDefined();
  await act(async () => shell.answerWaiting(MEMBERS, membersRead()));
  const none = await within(dialog(TITLE)).findByText('No members match “zoe”.');
  expect(none.getAttribute('role')).toBe('status');
  expect(shell.requestsOf(MEMBERS)).toEqual([
    membersAsked(),
    membersAsked({ cursor: SECOND }),
    membersAsked({ search: 'zoe' }),
  ]);
  expectDisabled(transferButton(), true);
});

test('workspaces_042_a_list_that_fails_and_one_of_the_owner_alone_say_so', async () => {
  await opensTheDialog(INTERNAL_ERROR, membersRead(OLIVIA));
  expect(within(dialog(TITLE)).getByText("Couldn't load the members")).toBeDefined();

  await userEvent.click(dialogs(TITLE, 'Try again'));

  const nobody = 'Nobody else is a member of this workspace.';
  expect(await within(dialog(TITLE)).findByText(nobody)).toBeDefined();
  expect(document.activeElement).toBe(field());
  expectDisabled(transferButton(), true);
});

test('workspaces_042_a_page_of_the_owner_alone_with_a_next_one_offers_that', async () => {
  await opensTheDialog(membersPage(SECOND, { ...MIA, role: 'owner' }), membersRead(ADAM));
  expect(within(dialog(TITLE)).queryByText(/^Nobody else/)).toBeNull();

  await userEvent.click(dialogs(TITLE, 'Load more'));

  await waitFor(() => expect(rows()).toHaveLength(1));
});

test('workspaces_042_a_frame_of_the_workspaces_members_has_the_list_read_again_and_no_other', async () => {
  const frames = [
    memberFrame('member.joined', MIA),
    memberFrame('member.left', MIA),
    memberFrame('member.removed', MIA),
    memberFrame('member.updated', MIA),
    roleChanged(MIA, 'admin'),
    workspaceTransferred(ACME.id.toUpperCase()),
    opened(true),
  ];
  const others = [
    memberFrame('member.left', MIA, SIDE_PROJECT.id),
    workspaceTransferred(SIDE_PROJECT.id),
    opened(false),
  ];
  const shell = await opensTheDialog();
  shell.replies(BY_ID, versionOf(1));

  for (const [at, frame] of frames.entries()) {
    await act(() => shell.frame(frame));
    await settled();
    expect(shell.requestsOf(MEMBERS)).toHaveLength(at + 2);
  }
  for (const frame of others) {
    await act(() => shell.frame(frame));
  }

  await settled();
  expect(shell.requestsOf(MEMBERS)).toHaveLength(frames.length + 1);
});

test('workspaces_043_a_press_a_key_and_enter_each_choose_one_member_who_shows_the_tick', async () => {
  for (const choose of [
    () => userEvent.click(row('Adam Admin')),
    async () => {
      row('Mia Member').focus();
      await userEvent.keyboard('{ArrowDown}{Enter}');
    },
    async () => {
      row('Mia Member').focus();
      await userEvent.keyboard('{ArrowDown} ');
    },
  ]) {
    await opensTheDialog();
    expectDisabled(transferButton(), true);
    await userEvent.click(row('Mia Member'));

    await choose();

    const ticks = ['Adam Admin', 'Mia Member'].map((name) => [
      row(name).getAttribute('aria-selected'),
      row(name).querySelector('.list-box-item__indicator')?.hasAttribute('data-visible'),
    ]);
    expect(ticks).toEqual([
      ['true', true],
      ['false', false],
    ]);
    expectDisabled(transferButton(), false);
    undrawAndRemoveStandInShell();
  }
});

test('components_016_a_typed_letter_in_the_list_moves_to_the_member_whose_name_starts_with_it', async () => {
  await opensTheDialog();
  act(() => row('Adam Admin').focus());

  await userEvent.keyboard('m');

  expect(document.activeElement).toBe(row('Mia Member'));
});

test('workspaces_043_the_button_waits_for_a_choice_that_shows_and_enter_in_the_search_sends_nothing', async () => {
  const shell = await opensTheDialog(
    membersRead(MIA, ADAM, OLIVIA),
    membersRead(MIA),
    membersRead(MIA, ADAM),
  );
  await userEvent.click(row('Adam Admin'));
  field().focus();
  await userEvent.keyboard('{Enter}');

  await changeTheSearch((person) => person.paste('mia'));

  await waitFor(() => expect(rows()).toHaveLength(1));
  expectDisabled(transferButton(), true);
  await userEvent.clear(field());
  await waitFor(() => expect(rows()).toHaveLength(2));
  expect(row('Adam Admin').getAttribute('aria-selected')).toBe('true');
  expectDisabled(transferButton(), false);
  expect(shell.requestsOf(TRANSFER)).toEqual([]);
});

test('workspaces_044_the_workspace_is_handed_over_and_the_page_shows_what_an_admin_may_do', async () => {
  for (const answer of [ENDED, refusal(422, 'workspaces.already_owner')]) {
    const shell = await transfers({ kind: 'waits' });
    expect(shell.requestsOf(TRANSFER)).toEqual([
      { operation: TRANSFER, path: { workspace_id: ACME.id }, body: { user_id: ADAM.user_id } },
    ]);
    expectWorking(transferButton(), true);
    expectDisabled(dialogs(TITLE, 'Cancel'), true);
    await userEvent.click(row('Mia Member'));
    await userEvent.keyboard('{Escape}');
    expect(row('Adam Admin').getAttribute('aria-selected')).toBe('true');

    await act(async () => shell.answerWaiting(TRANSFER, answer));

    await isGone(TITLE);
    expect(shell.requestsOf(BY_ID)).toHaveLength(2);
    expect(sections()).toEqual(['Name', 'Picture', 'Leave workspace']);
    await waitFor(() => expect(document.activeElement).toBe(nameField()));
    const toast = toastOf('Adam Admin now owns Acme');
    expect(within(toast).getByText('You are an admin now.')).toBeDefined();
    await presses('Close');
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_044_the_toast_goes_as_the_session_ends', async () => {
  const shell = await transfers(ENDED);

  await expectToGoWithTheSession(shell, 'Adam Admin now owns Acme');
});

test('workspaces_044_the_dialog_waits_for_the_read_of_the_workspace_and_closes_also_where_it_fails', async () => {
  const shell = await transfers({ kind: 'waits' });
  shell.replies(BY_ID, { kind: 'waits' });
  await answersEnded(shell, TRANSFER);
  await settled();
  expectWorking(transferButton(), true);
  expect(screen.queryByText('Adam Admin now owns Acme')).toBeNull();

  await act(async () => shell.answerWaiting(BY_ID, { kind: 'no_answer' }));

  await isGone(TITLE);
  expect(toastOf('Adam Admin now owns Acme')).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(button('Transfer ownership')));
});

test('workspaces_044_the_button_works_while_confirm_its_you_asks_for_the_proof', async () => {
  await transfers(PROOF);

  await screen.findByRole('dialog', { name: "Confirm it's you" });

  const over = screen.getByRole('dialog', { name: TITLE, hidden: true });
  expectWorking(within(over).getByRole('button', { name: 'Transfer ownership', hidden: true }), true);
});

test('workspaces_028_the_button_that_opens_the_dialog_works_while_a_transfer_whose_dialog_went_is_under_way', async () => {
  const shell = await transfers({ kind: 'waits' });
  shell.replies(BY_ID, versionOf(2, 'admin'), versionOf(3));
  await act(() => shell.frame(workspaceUpdated(ACME.id)));
  await isGone(TITLE);

  await act(() => shell.frame(workspaceUpdated(ACME.id)));

  await waitFor(() => expectWorking(button('Transfer ownership'), true));
  await act(async () => shell.answerWaiting(TRANSFER, INTERNAL_ERROR));
  expectWorking(button('Transfer ownership'), false);
  expect(toastOf(FAILED)).toBeDefined();
});

test('workspaces_045_any_other_failure_stands_above_the_buttons_and_the_dialog_stays', async () => {
  for (const failure of failuresOfEachKind('request.second_factor_setup_required')) {
    const shell = await transfers(failure, { kind: 'waits' });
    await settled();

    const line = within(dialog(TITLE)).queryByRole('alert');
    if (failure.kind === 'refusal') {
      expect(line?.textContent).toMatch(new RegExp(`^${FAILED}. Try again, or quote reference`));
      expectInOrder(row('Mia Member'), line as HTMLElement, dialogs(TITLE, 'Cancel'));
    } else if (failure.kind === 'undocumented') {
      expect(line?.textContent).toBe(`${FAILED}. Try again.`);
    } else {
      expect(line).toBeNull();
    }
    const noConnection = screen.queryAllByRole('alertdialog', { name: 'No connection', hidden: true });
    expect(noConnection).toHaveLength(failure.kind === 'no_answer' ? 1 : 0);
    expect(row('Adam Admin').getAttribute('aria-selected')).toBe('true');
    expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
    await userEvent.click(transferButton());
    expect(within(dialog(TITLE)).queryByRole('alert')).toBeNull();
    expect(shell.requestsOf(TRANSFER)).toHaveLength(2);
    for (const toast of noConnection) {
      await userEvent.click(within(toast).getByRole('button', { name: 'Close', hidden: true }));
    }
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_045_a_member_who_is_no_more_has_the_list_read_again', async () => {
  const shell = await opensTheDialog(membersRead(MIA, ADAM, OLIVIA), membersRead(MIA, OLIVIA));
  shell.replies(TRANSFER, refusal(404, 'workspaces.member_not_found'));
  await userEvent.click(row('Adam Admin'));

  await userEvent.click(transferButton());

  await waitFor(() => expect(rows()).toHaveLength(1));
  expect(within(dialog(TITLE)).getByRole('alert').textContent).toContain(FAILED);
  expectDisabled(transferButton(), true);
  expect(document.activeElement).toBe(field());
});

test('workspaces_043_where_the_row_of_who_was_chosen_goes_the_button_gives_its_focus_to_the_search', async () => {
  for (const holds of [transferButton, () => dialogs(TITLE, 'Cancel')]) {
    const shell = await opensTheDialog(membersRead(MIA, ADAM, OLIVIA), { kind: 'waits' });
    await userEvent.click(row('Adam Admin'));
    act(() => holds().focus());
    expect(document.activeElement).toBe(holds());
    await act(() => shell.frame(memberFrame('member.left', ADAM)));

    await aFrameDrawn();
    // Read before a frame is drawn, in which React Aria would bring the focus back into the dialog.
    await withNoFrameDrawn(async () => {
      await act(async () => shell.answerWaiting(MEMBERS, membersRead(MIA, OLIVIA)));
      expect(rows()).toHaveLength(1);
      expectDisabled(transferButton(), true);
      expect(document.activeElement).toBe(holds === transferButton ? field() : holds());
    });
    await userEvent.keyboard('{Escape}');
    await isGone(TITLE);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_044_the_button_works_on_with_the_focus_where_a_frame_takes_the_row_of_who_was_chosen', async () => {
  const owner = { ...ADAM, role: 'owner' } as const;
  const shell = await opensTheDialog(membersRead(MIA, ADAM, OLIVIA), membersRead(MIA, owner));
  shell.replies(TRANSFER, { kind: 'waits' });
  shell.replies(BY_ID, { kind: 'waits' });
  await userEvent.click(row('Adam Admin'));
  await userEvent.click(transferButton());

  await act(() => shell.frame(workspaceTransferred(ACME.id)));

  await waitFor(() => expect(rows()).toHaveLength(1));
  expectWorking(transferButton(), true);
  expect(document.activeElement).toBe(transferButton());
});

test('workspaces_045_too_many_tries_have_the_button_wait_with_a_line', async () => {
  await transfers(TOO_MANY);

  await waitFor(() =>
    expect(waitLine().textContent).toBe('Too many tries. You can try again in 12 minutes.'),
  );

  expectWaiting(transferButton(), true);
  expectInOrder(row('Mia Member'), waitLine(), dialogs(TITLE, 'Cancel'));
});

test('workspaces_045_a_failure_that_comes_once_the_dialog_has_gone_shows_a_toast', async () => {
  const shell = await transfers({ kind: 'waits' });
  await leavesThePage();

  await act(async () => shell.answerWaiting(TRANSFER, INTERNAL_ERROR));

  expect(within(toastOf(FAILED)).getByText(NOTHING_CHANGED)).toBeDefined();
});
