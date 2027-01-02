import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test, vi } from 'vitest';
import { failuresOfEachKind, INTERNAL_ERROR, PROOF, TOO_MANY } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { expectDisabled, expectWaiting, expectWorking, waitLine } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  ADAM,
  acmeAs,
  actionsButtonOf,
  askedOf,
  choose,
  choosesIn,
  ENDED,
  field,
  MEMBER,
  MEMBERS,
  MIA,
  managed,
  memberFrame,
  memberRead,
  membersRead,
  menuOf,
  NO_SUCH,
  namesNow,
  OLIVIA,
  REMOVE,
  readOf,
  roleButtonOf,
  roleChanged,
  rolesNow,
  rowOf,
  searchFor,
  sends,
  TRANSFER,
  transferredTo,
  ZOE,
} from '../../tests/window/members';
import { toastOf } from '../../tests/window/page';
import { doneWhileTheProofFades, provesOn } from '../../tests/window/proof';
import { expectToGoWithTheSession } from '../../tests/window/settings';
import type { Reply, StandInShell } from '../../tests/window/shell';
import { NOTHING_CHANGED, refusal } from '../../tests/window/sign_in';
import { opened } from '../../tests/window/start';
import { reduceMotion } from '../../tests/window/system';
import { closesTheToasts } from '../../tests/window/toasts';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME } from '../../tests/window/workspaces';
import type { Member } from '../contract';

const REMOVAL = 'Remove Mia Member from Acme?';
const HANDS_OVER = 'Make Adam Admin the owner of Acme?';

/** The question named `title`, which is open. */
const question = (title: string): HTMLElement => screen.getByRole('alertdialog', { name: title });

/** The button `name` of the question named `title`. */
const buttonIn = (title: string, name: string): HTMLElement =>
  within(question(title)).getByRole('button', { name });

/** Has a person choose `Remove from workspace` of Mia, or `Make owner` of Adam, and waits for its question. */
async function asks(title: typeof REMOVAL | typeof HANDS_OVER): Promise<void> {
  await (title === REMOVAL
    ? choosesIn(actionsButtonOf(MIA), 'Remove from workspace')
    : choosesIn(actionsButtonOf(ADAM), 'Make owner'));
  await screen.findByRole('alertdialog', { name: title });
}

/** Draws Mia, Adam and Olivia, and has a person confirm the question named `title`, whose request is answered with `replies`, in turn. */
async function confirms(
  title: typeof REMOVAL | typeof HANDS_OVER,
  ...replies: Reply[]
): Promise<StandInShell> {
  const shell = await managed([MIA, ADAM, OLIVIA]);
  shell.replies(title === REMOVAL ? REMOVE : TRANSFER, ...replies);
  await asks(title);
  await userEvent.click(buttonIn(title, title === REMOVAL ? 'Remove' : 'Transfer ownership'));
  return shell;
}

/** Waits until no question is open. */
const isGone = (title: string): Promise<void> =>
  waitFor(() => expect(screen.queryByRole('alertdialog', { name: title })).toBeNull());

test('members_024_remove_from_workspace_asks_first_and_cancel_removes_nobody', async () => {
  const shell = await managed([MIA, ADAM]);

  await asks(REMOVAL);

  const line = 'Mia Member loses access at once. Someone would have to invite them again.';
  expect(within(question(REMOVAL)).getByText(line)).toBeDefined();
  expect(buttonIn(REMOVAL, 'Remove').className).toContain('bg-red');
  await waitFor(() => expect(document.activeElement).toBe(buttonIn(REMOVAL, 'Cancel')));
  await userEvent.click(buttonIn(REMOVAL, 'Cancel'));
  await isGone(REMOVAL);
  await waitFor(() => expect(document.activeElement).toBe(actionsButtonOf(MIA)));
  expect(shell.requestsOf(REMOVE)).toEqual([]);
});

test('members_024_once_they_are_removed_their_row_goes_a_toast_says_so_and_the_search_field_has_focus', async () => {
  for (const answer of [ENDED, NO_SUCH]) {
    const shell = await confirms(REMOVAL, { kind: 'waits' });
    expectWorking(buttonIn(REMOVAL, 'Remove'), true);
    expectDisabled(buttonIn(REMOVAL, 'Cancel'), true);
    vi.useFakeTimers();

    await act(async () => shell.answerWaiting(REMOVE, answer));

    expect(
      within(toastOf('Mia Member removed')).getByText('They no longer have access to Acme.'),
    ).toBeDefined();
    expect(rowOf(MIA)?.className).toContain('motion-row-out');
    expect([roleButtonOf(MIA), actionsButtonOf(MIA)]).toEqual([null, null]);
    expect([roleButtonOf(ADAM), actionsButtonOf(ADAM)]).not.toContain(null);
    moveClock(1_000);
    expect(namesNow()).toEqual(['Adam Admin', 'Olivia OwnerYou']);
    expect(document.activeElement).toBe(field());
    expect(shell.requestsOf(REMOVE)).toEqual([askedOf(REMOVE, MIA)]);
    moveClock(4_000);
    expect(screen.queryByText('Mia Member removed')).toBeNull();
    vi.useRealTimers();
    undrawAndRemoveStandInShell();
  }
});

test('members_024_the_toast_goes_as_the_session_ends', async () => {
  const shell = await confirms(REMOVAL, ENDED);

  await expectToGoWithTheSession(shell, 'Mia Member removed');
});

test('members_024_one_who_was_removed_and_joins_again_has_the_menus_of_their_new_row', async () => {
  const shell = await confirms(REMOVAL, ENDED);
  reduceMotion();
  await waitFor(() => expect(toastOf('Mia Member removed')).toBeDefined());
  shell.replies(MEMBER, memberRead(MIA, { joined_at: ZOE.joined_at }));

  await sends(shell, memberFrame('member.joined', MIA));

  await waitFor(() => expect(namesNow()).toContain('Mia Member'));
  expect(await menuOf(actionsButtonOf(MIA))).toEqual(['Make owner', '—', 'Remove from workspace']);
});

test('shell_155_one_who_joins_again_before_the_answer_to_their_removal_comes_keeps_their_new_row', async () => {
  for (const answer of [ENDED, NO_SUCH]) {
    const shell = await confirms(REMOVAL, { kind: 'waits' });
    reduceMotion();
    shell.replies(MEMBER, memberRead(MIA, { joined_at: ZOE.joined_at }));
    await sends(shell, memberFrame('member.removed', MIA), memberFrame('member.joined', MIA));

    await act(async () => shell.answerWaiting(REMOVE, answer));

    await isGone(REMOVAL);
    expect(namesNow()).toEqual(['Mia Member', 'Adam Admin', 'Olivia OwnerYou']);
    await closesTheToasts();
    undrawAndRemoveStandInShell();
  }
});

test('shell_158_a_page_that_was_asked_for_before_the_removal_shows_without_them_whichever_said_so_last', async () => {
  const shell = await managed([MIA, ADAM, OLIVIA], acmeAs('owner'), { kind: 'waits' });
  reduceMotion();
  shell.replies(REMOVE, { kind: 'waits' });
  await asks(REMOVAL);
  await userEvent.click(buttonIn(REMOVAL, 'Remove'));
  await sends(shell, opened(true), memberFrame('member.removed', MIA));
  await act(async () => shell.answerWaiting(REMOVE, ENDED));
  await isGone(REMOVAL);

  // What the API had read before it removed her.
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(MIA, ADAM, OLIVIA)));

  expect(namesNow()).toEqual(['Adam Admin', 'Olivia OwnerYou']);
});

test('members_024_any_other_failure_stands_in_the_question_and_the_member_stays', async () => {
  for (const failure of [INTERNAL_ERROR, refusal(422, 'workspaces.cannot_remove_self')]) {
    await confirms(REMOVAL, failure);
    reduceMotion();

    const line = await within(question(REMOVAL)).findByRole('alert');

    expect(line.textContent).toContain("Couldn't remove Mia Member");
    await userEvent.click(buttonIn(REMOVAL, 'Cancel'));
    await isGone(REMOVAL);
    expect(namesNow()).toHaveLength(3);
    undrawAndRemoveStandInShell();
  }
});

test('members_024_after_too_many_tries_the_button_waits_with_a_line', async () => {
  await confirms(REMOVAL, TOO_MANY);

  await waitFor(() => expect(waitLine().textContent).toMatch(/^Too many tries\./));

  expectWaiting(buttonIn(REMOVAL, 'Remove'), true);
});

test('members_024_a_failure_that_comes_once_the_question_has_gone_names_no_member', async () => {
  const shell = await confirms(REMOVAL, { kind: 'waits' });
  shell.replies(BY_ID, workspaceRead(acmeAs('owner', 'members.remove')));
  await sends(shell, workspaceUpdated(ACME.id));
  await isGone(REMOVAL);

  await act(async () => shell.answerWaiting(REMOVE, INTERNAL_ERROR));

  expect(within(toastOf("Couldn't remove the member")).getByText(NOTHING_CHANGED)).toBeDefined();
});

test('members_025_make_owner_asks_first_by_the_members_name_and_cancel_hands_nothing_over', async () => {
  const shell = await managed([MIA, ADAM]);

  await asks(HANDS_OVER);

  const line =
    'Adam Admin will be able to do everything here, including deleting the workspace. You become an admin, and only Adam Admin can hand it back.';
  expect(within(question(HANDS_OVER)).getByText(line)).toBeDefined();
  expect(buttonIn(HANDS_OVER, 'Transfer ownership').className).not.toContain('bg-red');
  await waitFor(() => expect(document.activeElement).toBe(buttonIn(HANDS_OVER, 'Cancel')));
  await userEvent.keyboard('{Escape}');
  await isGone(HANDS_OVER);
  await waitFor(() => expect(document.activeElement).toBe(actionsButtonOf(ADAM)));
  expect(shell.requestsOf(TRANSFER)).toEqual([]);
});

test('members_025_the_workspace_is_handed_over_and_the_rows_and_their_menus_show_it_with_a_toast', async () => {
  for (const answer of [ENDED, refusal(422, 'workspaces.already_owner')]) {
    const shell = await confirms(HANDS_OVER, { kind: 'waits' });
    expect(shell.requestsOf(TRANSFER)).toEqual([
      { operation: TRANSFER, path: { workspace_id: ACME.id }, body: { user_id: ADAM.user_id } },
    ]);
    expectWorking(buttonIn(HANDS_OVER, 'Transfer ownership'), true);
    shell.replies(BY_ID, { kind: 'waits' });
    shell.replies(MEMBER, { kind: 'waits' }, { kind: 'waits' });

    await act(async () => shell.answerWaiting(TRANSFER, answer));
    await settled();

    expect(shell.requestsOf(MEMBER)).toEqual([readOf(ADAM), readOf(OLIVIA)]);
    expect(shell.requestsOf(BY_ID)).toHaveLength(1);
    expectWorking(buttonIn(HANDS_OVER, 'Transfer ownership'), true);
    await act(async () => shell.answerWaiting(MEMBER, memberRead(ADAM, { role: 'owner' })));
    await act(async () => shell.answerWaiting(MEMBER, memberRead(OLIVIA, { role: 'admin' })));
    await isGone(HANDS_OVER);
    expect(rolesNow()).toEqual(['Member', 'Owner', 'Admin']);
    await waitFor(() => expect(document.activeElement).toBe(field()));
    expect(screen.queryByText('Adam Admin now owns Acme')).toBeNull();
    await act(async () => shell.answerWaiting(BY_ID, workspaceRead(acmeAs('admin'))));
    const toast = toastOf('Adam Admin now owns Acme');
    expect(within(toast).getByText('You are an admin now.')).toBeDefined();
    expect([roleButtonOf(MIA), actionsButtonOf(ADAM), actionsButtonOf(OLIVIA)]).toEqual([null, null, null]);
    expect(await menuOf(actionsButtonOf(MIA))).toEqual(['Remove from workspace']);
    await closesTheToasts();
    undrawAndRemoveStandInShell();
  }
});

test('members_025_the_question_closes_by_the_frame_that_comes_before_the_answer_and_the_toast_follows', async () => {
  const shell = await confirms(HANDS_OVER, { kind: 'waits' });
  shell.replies(MEMBER, { kind: 'waits' });

  await sends(shell, transferredTo(ADAM, OLIVIA));

  await isGone(HANDS_OVER);
  expect(rolesNow()).toEqual(['Member', 'Owner', 'Admin']);
  expect(screen.queryByText('Adam Admin now owns Acme')).toBeNull();
  await act(async () => shell.answerWaiting(TRANSFER, ENDED));
  await waitFor(() => expect(toastOf('Adam Admin now owns Acme')).toBeDefined());
  expect(document.activeElement).toBe(field());
});

test('members_025_the_search_field_has_the_focus_once_the_menu_of_the_new_owner_has_gone', async () => {
  const shell = await confirms(HANDS_OVER, { kind: 'waits' });
  shell.replies(MEMBER, { kind: 'waits' });

  await act(async () => shell.answerWaiting(TRANSFER, ENDED));

  await isGone(HANDS_OVER);
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('members_025_where_the_workspace_couldnt_be_read_again_the_question_closes_all_the_same', async () => {
  const shell = await confirms(HANDS_OVER, { kind: 'waits' });
  shell.replies(BY_ID, { kind: 'no_answer' });
  shell.replies(MEMBER, { kind: 'waits' });

  await act(async () => shell.answerWaiting(TRANSFER, ENDED));

  await isGone(HANDS_OVER);
  expect(toastOf('Adam Admin now owns Acme')).toBeDefined();
  await waitFor(() => expect(document.activeElement).toBe(actionsButtonOf(ADAM)));
});

test('members_025_of_the_two_the_one_whom_no_row_shows_is_not_read', async () => {
  const shell = await managed([MIA, ADAM, OLIVIA], acmeAs('owner'), membersRead(ADAM));
  await choose('Admin');
  await waitFor(() => expect(namesNow()).toEqual(['Adam Admin']));
  shell.replies(TRANSFER, ENDED);
  shell.replies(MEMBER, { kind: 'waits' });
  await asks(HANDS_OVER);

  await userEvent.click(buttonIn(HANDS_OVER, 'Transfer ownership'));

  await waitFor(() => expect(toastOf('Adam Admin now owns Acme')).toBeDefined());
  expect(shell.requestsOf(MEMBER)).toEqual([readOf(ADAM)]);
});

test('members_025_while_a_search_holds_the_list_is_read_again_in_the_place_of_the_two', async () => {
  const owner = { ...ADAM, role: 'owner' } as const;
  const shell = await managed([MIA, ADAM], acmeAs('owner'), membersRead(ADAM), membersRead(owner));
  await searchFor('ada');
  await waitFor(() => expect(namesNow()).toEqual(['Adam Admin']));
  shell.replies(TRANSFER, ENDED);
  await asks(HANDS_OVER);

  await userEvent.click(buttonIn(HANDS_OVER, 'Transfer ownership'));

  await waitFor(() => expect(rolesNow()).toEqual(['Owner']));
  expect(shell.requestsOf(MEMBER)).toEqual([]);
});

test('members_025_confirm_its_you_asks_for_the_proof_over_the_question_which_works_until_it_is_done', async () => {
  const shell = await confirms(HANDS_OVER, PROOF, ENDED);
  shell.replies(MEMBER, { kind: 'waits' });
  await provesOn(shell);
  const over = screen.getByRole('alertdialog', { name: HANDS_OVER, hidden: true });
  expectWorking(within(over).getByRole('button', { name: 'Transfer ownership', hidden: true }), true);

  await userEvent.keyboard('{Enter}');

  await waitFor(() => expect(toastOf('Adam Admin now owns Acme')).toBeDefined());
  expect(shell.requestsOf(TRANSFER)).toHaveLength(2);
  await isGone(HANDS_OVER);
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('members_025_the_search_field_has_the_focus_also_where_the_answer_comes_while_the_proof_still_fades', async () => {
  const shell = await managed([MIA, ADAM, OLIVIA]);
  shell.replies(MEMBER, { kind: 'waits' });
  await asks(HANDS_OVER);

  await doneWhileTheProofFades(shell, TRANSFER, () => buttonIn(HANDS_OVER, 'Transfer ownership'));

  await isGone(HANDS_OVER);
  await waitFor(() => expect(document.activeElement).toBe(field()));
  expect(toastOf('Adam Admin now owns Acme')).toBeDefined();
});

test('members_025_any_other_failure_stands_in_the_question', async () => {
  for (const failure of failuresOfEachKind('request.second_factor_setup_required')) {
    const shell = await confirms(HANDS_OVER, failure);
    await settled();

    const line = within(question(HANDS_OVER)).queryByRole('alert');
    if (failure.kind === 'refusal' || failure.kind === 'undocumented') {
      expect(line?.textContent).toContain("Couldn't transfer ownership");
    } else {
      expect(line).toBeNull();
    }
    expectWorking(buttonIn(HANDS_OVER, 'Transfer ownership'), false);
    expect(shell.requestsOf(MEMBER)).toEqual([]);
    await userEvent.click(buttonIn(HANDS_OVER, 'Cancel'));
    await isGone(HANDS_OVER);
    await closesTheToasts();
    expect(rolesNow()).toEqual(['Member', 'Admin', 'Owner']);
    undrawAndRemoveStandInShell();
  }
});

test('members_025_a_member_who_is_no_more_cant_own_it_and_their_row_goes_too', async () => {
  const shell = await managed([MIA, ADAM]);
  reduceMotion();
  shell.replies(TRANSFER, NO_SUCH);
  await asks(HANDS_OVER);

  await userEvent.click(buttonIn(HANDS_OVER, 'Transfer ownership'));

  const line = await within(question(HANDS_OVER)).findByRole('alert');
  expect(line.textContent).toContain("Couldn't transfer ownership");
  expect(screen.queryByText('admin@example.com')).toBeNull();
  await userEvent.click(buttonIn(HANDS_OVER, 'Cancel'));
  await isGone(HANDS_OVER);
  await waitFor(() => expect(document.activeElement).toBe(field()));
  expect(namesNow()).toEqual(['Mia Member']);
});

test('members_026_a_question_goes_with_its_permission_and_doesnt_come_back_with_it', async () => {
  for (const [title, permission] of [
    [REMOVAL, 'members.remove'],
    [HANDS_OVER, 'workspace.transfer'],
  ] as const) {
    const shell = await managed([MIA, ADAM]);
    await asks(title);
    shell.replies(BY_ID, workspaceRead(acmeAs('owner', permission)), workspaceRead(acmeAs('owner')));

    await sends(shell, workspaceUpdated(ACME.id));
    await isGone(title);
    await sends(shell, workspaceUpdated(ACME.id));
    await settled();

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(actionsButtonOf(title === REMOVAL ? MIA : ADAM)).not.toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('members_026_a_question_stays_where_another_permission_goes', async () => {
  for (const [title, permission] of [
    [REMOVAL, 'workspace.transfer'],
    [HANDS_OVER, 'members.remove'],
  ] as const) {
    const shell = await managed([MIA, ADAM]);
    await asks(title);
    shell.replies(BY_ID, workspaceRead(acmeAs('owner', permission)));

    await sends(shell, workspaceUpdated(ACME.id));
    await settled();

    expect(question(title)).toBeDefined();
    undrawAndRemoveStandInShell();
  }
});

test('members_026_a_question_goes_where_the_member_ranks_below_the_person_no_more', async () => {
  const shell = await managed([MIA, ADAM], acmeAs('admin'));
  await asks(REMOVAL);

  await sends(shell, roleChanged(MIA, 'admin'));

  await isGone(REMOVAL);
  expect(actionsButtonOf(MIA)).toBeNull();
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('members_026_a_question_stays_where_the_members_row_goes_and_is_answered_as_the_person_asked', async () => {
  const shell = await managed([MIA, ADAM]);
  reduceMotion();
  await asks(REMOVAL);
  await sends(shell, memberFrame('member.left', MIA));
  expect(screen.queryByText('member@example.com')).toBeNull();
  shell.replies(REMOVE, NO_SUCH);

  await userEvent.click(buttonIn(REMOVAL, 'Remove'));

  await waitFor(() => expect(toastOf('Mia Member removed')).toBeDefined());
  expect(namesNow()).toEqual(['Adam Admin']);
  await waitFor(() => expect(document.activeElement).toBe(field()));
});

test('members_026_a_question_names_the_member_as_their_row_does_now', async () => {
  const shell = await managed([MIA, ADAM]);
  await asks(REMOVAL);
  const renamed: Partial<Member> = { name: 'Mia Maier' };
  shell.replies(MEMBER, memberRead(MIA, renamed));

  await sends(shell, memberFrame('member.updated', MIA));

  expect(await screen.findByRole('alertdialog', { name: 'Remove Mia Maier from Acme?' })).toBeDefined();
  expect(shell.requestsOf(MEMBERS)).toHaveLength(1);
});
