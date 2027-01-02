import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import {
  acmeAs,
  acmeWithout,
  actionsButtonOf,
  INVITATIONS,
  INVITEE,
  invitationFrame,
  inviting,
  membersDrawn,
  pageOf,
  roleButtonOf,
  tab,
  tabDrawn,
  WITH_INVITATIONS,
  ZOE,
} from '../../tests/window/invitations';
import { FAILURES, SECOND } from '../../tests/window/list';
import { MIA, memberFrame } from '../../tests/window/members';
import { choosesIn } from '../../tests/window/row_menus';
import { capabilities, opened } from '../../tests/window/start';
import { sends } from '../../tests/window/table';
import { workspaceRead, workspaceUpdated } from '../../tests/window/window_frame_reads';
import { BY_ID } from '../../tests/window/workspace_again';
import { ACME, SIDE_PROJECT } from '../../tests/window/workspaces';

/** What the tab shows beside its words, or `null` where it shows nothing. */
const count = (): string | null => / (.+)$/.exec(tab().textContent ?? '')?.[1] ?? null;

test('invitations_001_the_page_members_has_the_tab_where_the_deployment_has_invitations_and_the_person_may_read_them', async () => {
  const shell = await membersDrawn({}, pageOf(null, ZOE));

  expect(screen.getAllByRole('tab').map((each) => each.textContent)).toContain('Invitations 1');
  expect(shell.requestsOf(INVITATIONS)).toHaveLength(1);
});

test('invitations_001_without_the_feature_or_the_permission_the_page_has_no_tabs_and_reads_no_invitation', async () => {
  for (const of of [
    { capabilities },
    { capabilities: { ...WITH_INVITATIONS, features: { email: true, invitations: false } } },
    { workspace: acmeWithout('invitations.read') },
  ]) {
    const shell = await membersDrawn(of, pageOf(null, ZOE));
    await sends(shell, memberFrame('member.joined', MIA));

    expect(screen.queryByRole('tab', { name: /Invitations/ })).toBeNull();
    expect(screen.queryByRole('tabpanel')).toBeNull();
    expect(shell.requestsOf(INVITATIONS)).toEqual([]);
    undrawAndRemoveStandInShell();
  }
});

test('invitations_002_the_tab_counts_the_first_page_and_says_that_there_are_more_where_it_has_a_next_one', async () => {
  const fifty = Array.from({ length: 50 }, (_, at) => ({
    ...ZOE,
    id: `3f2e1d0c-5b4a-4938-8271-6f5e4d3c2b${10 + at}`,
    email: `person${at}@example.com`,
  }));
  const shell = await membersDrawn({}, { kind: 'waits' });
  expect(count()).toBeNull();

  await act(async () => shell.answerWaiting(INVITATIONS, pageOf(SECOND, ...fifty)));
  expect(count()).toBe('50+');
  shell.replies(INVITATIONS, pageOf(null, ...fifty));
  await sends(shell, invitationFrame('invitation.cancelled', ZOE));

  expect(count()).toBe('50');
  expect(shell.requestsOf(INVITATIONS)[0]).toEqual({
    operation: INVITATIONS,
    path: { workspace_id: ACME.id },
    query: { limit: 50 },
  });
});

test('invitations_002_the_invitations_are_counted_again_as_one_comes_or_goes_and_none_shows_no_count', async () => {
  const shell = await membersDrawn({}, pageOf(null, ZOE));
  for (const [frame, left] of [
    [invitationFrame('invitation.created', INVITEE), [ZOE, INVITEE]],
    [invitationFrame('invitation.cancelled', INVITEE), [ZOE]],
    [invitationFrame('invitation.created', INVITEE), [ZOE, INVITEE]],
    [invitationFrame('invitation.declined', INVITEE), [ZOE]],
    [opened(true), [ZOE, INVITEE]],
    [memberFrame('member.joined', MIA), []],
  ] as const) {
    shell.replies(INVITATIONS, pageOf(null, ...left));
    await sends(shell, frame);
    expect(count()).toBe(left.length === 0 ? null : String(left.length));
  }
  const reads = shell.requestsOf(INVITATIONS).length;

  await sends(shell, opened(false), invitationFrame('invitation.created', ZOE, SIDE_PROJECT.id));

  expect(shell.requestsOf(INVITATIONS)).toHaveLength(reads);
});

test('invitations_013_a_frame_that_names_the_workspace_in_capitals_has_the_tab_count_again', async () => {
  const shell = await membersDrawn({}, pageOf(null, ZOE), pageOf(null, ZOE, INVITEE));
  expect(count()).toBe('1');

  await sends(shell, invitationFrame('invitation.created', INVITEE, ACME.id.toUpperCase()));

  await waitFor(() => expect(count()).toBe('2'));
});

test('invitations_002_a_first_page_that_holds_none_shows_no_count_also_where_it_has_a_next_one', async () => {
  const shell = await membersDrawn({}, pageOf(SECOND));

  expect([count(), shell.requestsOf(INVITATIONS).length]).toEqual([null, 1]);
});

test('invitations_002_as_the_permission_comes_back_the_tab_shows_no_count_until_the_read_for_it_has_ended', async () => {
  const shell = await membersDrawn({}, pageOf(null, ZOE));
  expect(count()).toBe('1');
  shell.replies(INVITATIONS, { kind: 'waits' });
  shell.replies(BY_ID, workspaceRead(acmeWithout('invitations.read')), workspaceRead(acmeAs('owner')));
  await sends(shell, workspaceUpdated(ACME.id));
  expect(screen.queryByRole('tab', { name: /Invitations/ })).toBeNull();

  await sends(shell, workspaceUpdated(ACME.id));

  expect(count()).toBeNull();
  await act(async () => shell.answerWaiting(INVITATIONS, pageOf(null, ZOE, INVITEE)));
  expect(count()).toBe('2');
});

test('invitations_002_one_read_counts_at_a_time_and_one_that_was_asked_for_during_it_follows_it', async () => {
  const shell = await membersDrawn({}, { kind: 'waits' });

  await sends(
    shell,
    invitationFrame('invitation.created', ZOE),
    invitationFrame('invitation.created', INVITEE),
  );
  expect(shell.requestsOf(INVITATIONS)).toHaveLength(1);
  await act(async () => shell.answerWaiting(INVITATIONS, pageOf(null, ZOE)));
  expect([count(), shell.requestsOf(INVITATIONS).length]).toEqual([null, 2]);
  await act(async () => shell.answerWaiting(INVITATIONS, pageOf(null, ZOE, INVITEE)));

  expect([count(), shell.requestsOf(INVITATIONS).length]).toEqual(['2', 2]);
});

test('invitations_002_one_that_was_asked_for_during_a_read_that_fails_follows_it_too', async () => {
  const shell = await membersDrawn({}, { kind: 'waits' });
  await sends(shell, invitationFrame('invitation.created', ZOE));

  await act(async () => shell.answerWaiting(INVITATIONS, INTERNAL_ERROR));

  expect(shell.requestsOf(INVITATIONS)).toHaveLength(2);
  await act(async () => shell.answerWaiting(INVITATIONS, pageOf(null, ZOE)));
  expect(count()).toBe('1');
});

test('invitations_002_a_read_that_fails_leaves_the_count_and_says_nothing_and_the_next_frame_has_it_read_again', async () => {
  for (const failure of FAILURES) {
    const shell = await membersDrawn({}, failure);
    expect(count()).toBeNull();
    shell.replies(INVITATIONS, pageOf(null, ZOE), failure);

    await sends(shell, invitationFrame('invitation.created', ZOE));
    expect(count()).toBe('1');
    await sends(shell, invitationFrame('invitation.created', INVITEE));

    expect(count()).toBe('1');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    undrawAndRemoveStandInShell();
  }
});

test('invitations_002_once_the_person_may_read_them_no_more_none_is_counted', async () => {
  const shell = await membersDrawn({}, pageOf(null, ZOE));
  shell.replies(BY_ID, workspaceRead(acmeWithout('invitations.read')));
  await sends(shell, workspaceUpdated(ACME.id));
  expect(screen.queryByRole('tab', { name: /Invitations/ })).toBeNull();

  await sends(shell, invitationFrame('invitation.created', INVITEE));

  expect(shell.requestsOf(INVITATIONS)).toHaveLength(1);
});

test('invitations_003_invite_people_shows_only_where_the_person_may_invite_someone', async () => {
  for (const of of [
    { capabilities },
    { workspace: acmeWithout('invitations.create') },
    // Nobody ranks below a member.
    { workspace: { ...acmeAs('owner'), role: 'member' as const } },
  ]) {
    await membersDrawn(of, pageOf(null));
    expect(screen.queryByRole('button', { name: 'Invite people' })).toBeNull();
    undrawAndRemoveStandInShell();
  }
  await membersDrawn({ workspace: acmeWithout('invitations.read') }, pageOf(null));
  expect(screen.getByRole('button', { name: 'Invite people' })).toBeDefined();
});

test('invitations_003_the_focus_of_invite_people_goes_to_the_search_field_of_the_tab_that_shows_as_the_button_goes', async () => {
  for (const [draws, table, field] of [
    [tabDrawn, 'Invitations', 'Search invitations'],
    [membersDrawn, 'Members', 'Search members'],
  ] as const) {
    const shell = await draws({}, pageOf(null, ZOE));
    await screen.findByRole('grid', { name: table });
    act(() => screen.getByRole('button', { name: 'Invite people' }).focus());
    shell.replies(BY_ID, workspaceRead(acmeAs('member')));

    await sends(shell, workspaceUpdated(ACME.id));

    expect(screen.queryByRole('button', { name: 'Invite people' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('searchbox', { name: field }));
    undrawAndRemoveStandInShell();
  }
});

test('invitations_001_where_the_permission_goes_the_tab_goes_and_the_members_show', async () => {
  const shell = await membersDrawn({}, pageOf(null, ZOE));
  act(() => tab().focus());
  await act(async () => tab().click());
  await screen.findByRole('grid', { name: 'Invitations' });
  shell.replies(BY_ID, workspaceRead(acmeWithout('invitations.read')));

  await sends(shell, workspaceUpdated(ACME.id));

  expect(await screen.findByRole('grid', { name: 'Members' })).toBeDefined();
  expect(screen.queryByRole('tab', { name: /Invitations/ })).toBeNull();
  const field = screen.getByRole('searchbox', { name: 'Search members' });
  await waitFor(() => expect(document.activeElement).toBe(field));
});

test('invitations_003_where_the_tab_still_reads_its_list_its_search_field_takes_the_focus_of_the_button_or_of_the_dialog_once_it_shows', async () => {
  for (const opensTheDialog of [false, true]) {
    const shell = await membersDrawn({}, pageOf(null, ZOE), { kind: 'waits' });
    await userEvent.click(tab());
    act(() => screen.getByRole('button', { name: 'Invite people' }).focus());
    if (opensTheDialog) {
      await inviting();
    }
    shell.replies(BY_ID, workspaceRead(acmeAs('member')));
    await sends(shell, workspaceUpdated(ACME.id));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await settled();

    await act(async () => shell.answerWaiting(INVITATIONS, pageOf(null, ZOE)));

    const field = screen.getByRole('searchbox', { name: 'Search invitations' });
    await waitFor(() => expect(document.activeElement).toBe(field));
    undrawAndRemoveStandInShell();
  }
});

test('members_019_where_nothing_under_the_title_held_the_focus_it_stays_as_it_is_as_the_tabs_go', async () => {
  const invite = () => screen.getByRole('button', { name: 'Invite people' });
  for (const [gives, held] of [
    [() => invite().focus(), invite],
    // No element of the page's.
    [() => (document.activeElement as HTMLElement).blur(), () => document.body],
  ] as const) {
    const shell = await tabDrawn({}, pageOf(null, ZOE));
    await screen.findByRole('grid', { name: 'Invitations' });
    act(gives);
    shell.replies(BY_ID, workspaceRead(acmeWithout('invitations.read')));

    await sends(shell, workspaceUpdated(ACME.id));

    await waitFor(() => expect(screen.queryByRole('tab', { name: /^Invitations/ })).toBeNull());
    await settled();
    expect(document.activeElement).toBe(held());
    undrawAndRemoveStandInShell();
  }
});

test('members_019_the_focus_of_a_tab_that_is_chosen_stays_on_it', async () => {
  for (const first of [pageOf(null, ZOE), INTERNAL_ERROR]) {
    const shell = await tabDrawn({}, first);
    if (first === INTERNAL_ERROR) {
      // Whose press leaves the focus to what its read brings.
      shell.replies(INVITATIONS, { kind: 'waits' });
      await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    }

    for (const name of ['Members', /^Invitations/]) {
      await userEvent.click(screen.getByRole('tab', { name }));
      await settled();
      expect(document.activeElement).toBe(screen.getByRole('tab', { name }));
    }
    undrawAndRemoveStandInShell();
  }
});

test('members_019_a_dialog_that_stays_as_the_tab_goes_gives_the_members_search_field_the_focus_as_it_closes', async () => {
  const shell = await tabDrawn({}, pageOf(null));
  await screen.findByText('No invitations waiting');
  await userEvent.click(screen.getAllByRole('button', { name: 'Invite people' })[1] as HTMLElement);
  const dialog = await screen.findByRole('dialog', { name: 'Invite someone to Acme' });
  shell.replies(BY_ID, workspaceRead(acmeWithout('invitations.read')));

  await sends(shell, workspaceUpdated(ACME.id));

  await waitFor(() => expect(screen.queryByText('No invitations waiting')).toBeNull());
  expect(screen.getByRole('dialog')).toBe(dialog);
  await userEvent.keyboard('{Escape}');
  const members = screen.getByLabelText('Search members');
  await waitFor(() => expect(document.activeElement).toBe(members));
});

test('members_019_where_the_tab_goes_while_the_read_of_its_try_again_goes_on_the_members_search_field_takes_the_focus', async () => {
  const shell = await tabDrawn({}, INTERNAL_ERROR);
  const again = await screen.findByRole('button', { name: 'Try again' });
  shell.replies(INVITATIONS, { kind: 'waits' });
  await userEvent.click(again);
  expect(document.activeElement).toBe(document.body);
  shell.replies(BY_ID, workspaceRead(acmeWithout('invitations.read')));

  await sends(shell, workspaceUpdated(ACME.id));

  await waitFor(() => expect(screen.queryByRole('tab', { name: /Invitations/ })).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Search members')));
});

test('invitations_001_where_the_tab_goes_what_held_the_focus_in_it_or_opened_from_it_gives_it_to_the_members_search_field', async () => {
  for (const holds of [
    async () => act(() => screen.getByRole('searchbox', { name: 'Search invitations' }).focus()),
    async () => {
      await userEvent.click(roleButtonOf(ZOE) as HTMLElement);
      await screen.findByRole('menu');
    },
    async () => {
      await choosesIn(actionsButtonOf(ZOE), 'Cancel invitation');
      await screen.findByRole('alertdialog');
    },
  ]) {
    const shell = await tabDrawn({}, pageOf(null, ZOE));
    await screen.findByRole('grid', { name: 'Invitations' });
    await holds();
    shell.replies(BY_ID, workspaceRead(acmeWithout('invitations.read')));

    await sends(shell, workspaceUpdated(ACME.id));

    await waitFor(() => expect(screen.queryByRole('tab', { name: /Invitations/ })).toBeNull());
    expect([screen.queryByRole('menu'), screen.queryByRole('alertdialog')]).toEqual([null, null]);
    const field = screen.getByRole('searchbox', { name: 'Search members' });
    await waitFor(() => expect(document.activeElement).toBe(field));
    undrawAndRemoveStandInShell();
  }
});
