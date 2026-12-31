import { screen, waitFor, within } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { act } from 'react';
import { expect, test } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import {
  ACME_WITH_LOG,
  ADAM,
  entry,
  LOG,
  logAsked,
  logDrawnFor,
  logRead,
  MEMBER,
  memberFrame,
  memberRead,
  NO_SUCH,
  OLIVIA,
  readOfMember,
  rowsOf,
  WITH_BOTH,
  whoAndWhat,
} from '../../tests/window/audit_log';
import { focusComesBackTo } from '../../tests/window/controls';
import { settled, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { chooses, closes, filter, opens } from '../../tests/window/entry_list';
import { changeTheSearch, SECOND } from '../../tests/window/list';
import { membersAsked } from '../../tests/window/members';
import { barsOf, expectInOrder, expectStillBars } from '../../tests/window/page';
import { AVATAR_PATH, pictureBytes, pictureShownIn, picturesOfPaths } from '../../tests/window/pictures';
import type { StandInShell } from '../../tests/window/shell';
import { expectIcon } from '../../tests/window/sidebar';
import { columnsOf, rowsIn } from '../../tests/window/table';
import { ACME, MEMBERS, MIA, membersPage, membersRead } from '../../tests/window/workspaces';
import type { LoggedEntry } from '../contract';

/** Opens the filter of who did it, whose reads of the members give Mia and Adam, and then Olivia. */
async function membersOffered(shell: StandInShell): Promise<HTMLElement> {
  const withPicture = { ...MIA, avatar_url: AVATAR_PATH };
  shell.replies(MEMBERS, membersPage(SECOND, withPicture), membersRead(ADAM, OLIVIA), { kind: 'waits' });
  const popover = await opens('Anyone', 'Members');
  await within(popover).findByRole('checkbox');
  return popover;
}

test('workspaces_051_the_page_shows_the_open_workspaces_log_under_its_title', async () => {
  const shell = await logDrawnFor({}, { kind: 'waits' });
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Audit log');
  expect(screen.getByRole('grid', { name: 'Audit log, loading' })).toBeDefined();

  await act(async () => shell.answerWaiting(LOG, logRead(entry(0))));

  expect(columnsOf(screen.getByRole('grid', { name: 'Audit log' }))).toEqual([
    'When',
    'Who',
    'What',
    'From',
    'Details',
  ]);
  expect(await rowsOf(1)).toEqual([['Olivia Owner', 'Renamed the workspaceworkspace.renamed']]);
  expect(shell.requestsOf(LOG)).toEqual([logAsked()]);
});

test('workspaces_051_a_log_that_couldnt_be_read_says_so', async () => {
  await logDrawnFor({}, INTERNAL_ERROR);

  expect(await screen.findByText("Couldn't load the audit log")).toBeDefined();
});

test('workspaces_052_each_member_whom_the_entries_name_is_read_once_and_shows_with_their_picture', async () => {
  const shell = await logDrawnFor({}, { kind: 'waits' });
  shell.answer('picture', () => pictureBytes('Ada'));
  shell.replies(MEMBER, memberRead(OLIVIA), memberRead(ADAM, { avatar_url: AVATAR_PATH }));

  await act(async () =>
    shell.answerWaiting(
      LOG,
      logRead(
        entry(0, { target_user_id: ADAM.user_id }),
        entry(1, { actor_user_id: ADAM.user_id.toUpperCase() }),
        entry(2),
      ),
    ),
  );

  await waitFor(() =>
    expect(whoAndWhat().map(([who]) => who)).toEqual(['Olivia Owner', 'Adam Admin', 'Olivia Owner']),
  );
  expect(shell.requestsOf(MEMBER)).toEqual([readOfMember(OLIVIA), readOfMember(ADAM)]);
  await waitFor(() => expect(pictureShownIn(rowsIn('Audit log')[1])).toMatch(/^blob:/));
});

test('workspaces_052_who_cant_be_named_is_said_as_far_as_the_log_says', async () => {
  const shell = await logDrawnFor({}, { kind: 'waits' });
  shell.replies(MEMBER, { kind: 'waits' }, NO_SUCH);
  await act(async () =>
    shell.answerWaiting(
      LOG,
      logRead(entry(0), entry(1, { actor_user_id: MIA.user_id }), entry(2, { actor_user_id: null })),
    ),
  );
  await waitFor(() =>
    expect(whoAndWhat().map(([who]) => who)).toEqual(['', "Someone who isn't a member", 'A deleted account']),
  );
  const cell = (): Element | undefined => rowsIn('Audit log')[0]?.querySelectorAll('[role="gridcell"]')[1];
  expect(cell()?.querySelector('.skeleton')).not.toBeNull();

  await act(async () => shell.answerWaiting(MEMBER, INTERNAL_ERROR));

  expect(cell()?.querySelector('.skeleton')).toBeNull();
  expect(cell()?.textContent).toBe('');
});

test('workspaces_052_a_member_whom_a_frame_names_is_read_again', async () => {
  const shell = await logDrawnFor({}, logRead(entry(0)));
  await rowsOf(1);
  shell.replies(MEMBER, memberRead(OLIVIA, { name: 'Olivia Smith' }));

  await act(() => shell.frame(memberFrame('member.updated', OLIVIA)));

  await waitFor(() => expect(whoAndWhat()[0]?.[0]).toBe('Olivia Smith'));
});

test('workspaces_052_a_person_who_may_not_read_the_members_sees_no_name_and_no_filter_of_them', async () => {
  const permissions = ['workspace.read', 'audit.read'];
  const shell = await logDrawnFor(
    { workspace: { ...ACME, permissions } },
    logRead(entry(0), entry(1, { actor_user_id: null })),
  );

  expect(await rowsOf(2)).toEqual([
    ['', 'Renamed the workspaceworkspace.renamed'],
    ['A deleted account', 'Renamed the workspaceworkspace.renamed'],
  ]);
  expect(shell.requestsOf(MEMBER)).toEqual([]);
  expect(screen.queryByRole('button', { name: 'Anyone' })).toBeNull();
  expect(filter('All actions')).toBeDefined();
});

test('entry_list_004_a_bar_stands_in_the_place_of_each_filter_that_comes_and_of_none_that_the_person_may_not_use', async () => {
  for (const [permissions, count] of [
    [['workspace.read', 'audit.read'], 2],
    [['workspace.read', 'audit.read', 'members.read'], 3],
  ] as const) {
    const shell = await logDrawnFor(
      { workspace: { ...ACME, permissions: [...permissions] } },
      { kind: 'waits' },
    );

    const bars = document.querySelectorAll('.h-8.skeleton').length;

    await act(async () => shell.answerWaiting(LOG, logRead(entry(0))));
    const filters = screen.getAllByRole('button').filter((button) => button.getAttribute('aria-haspopup'));
    expect([bars, filters.length]).toEqual([count, count]);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_053_the_sentence_of_each_action_names_its_role_and_whom_it_was_done_to', async () => {
  const change = { from: 'member', to: 'admin' };
  const said: [Partial<LoggedEntry>, string][] = [
    [
      { action: 'member.role_changed', details: change, target_user_id: MIA.user_id },
      "Changed Mia Member's role from member to admin",
    ],
    [
      {
        action: 'member.role_changed',
        // The copy of the contract documents no role `guest`, here and below.
        details: { from: 'owner', to: 'guest' },
        target_user_id: ADAM.user_id,
      },
      "Changed a member's role from owner to guest",
    ],
    [{ action: 'member.role_changed', details: change }, "Changed a member's role from member to admin"],
    [{ action: 'invitation.created', details: { role: 'member' } }, 'Invited someone, as a member'],
    [{ action: 'invitation.created', details: { role: 'admin' } }, 'Invited someone, as an admin'],
    [{ action: 'invitation.created', details: { role: 'owner' } }, 'Invited someone, as an owner'],
    [{ action: 'invitation.created', details: { role: 'guest' } }, 'Invited someone, as guest'],
    [{ action: 'invitation.updated', details: { role: 'admin' } }, 'Renewed an invitation, as an admin'],
    [
      { action: 'invitation.role_changed', details: change },
      "Changed an invitation's role from member to admin",
    ],
    [{ action: 'member.left' }, 'Left the workspace'],
    [{ action: 'workspace.transferred', target_user_id: MIA.user_id }, 'Transferred ownership to Mia Member'],
    [{ action: 'workspace.transferred', target_user_id: ADAM.user_id }, 'Transferred ownership'],
    [{ action: 'workspace.transferred' }, 'Transferred ownership'],
    [{ action: 'file.uploaded' }, 'Uploaded a file'],
  ];
  const shell = await logDrawnFor({}, { kind: 'waits' });
  // Mia, whom the first entry names after Olivia, and Adam, who is no member any more.
  shell.replies(MEMBER, memberRead(OLIVIA), memberRead(MIA), NO_SUCH);

  await act(async () =>
    shell.answerWaiting(LOG, logRead(...said.map(([changed], at) => entry(at, changed)))),
  );

  await waitFor(() =>
    expect(whoAndWhat().map(([, what]) => what)).toEqual(
      said.map(([{ action }, sentence]) => `${sentence}${action}`),
    ),
  );
});

test('workspaces_053_a_sentence_names_nobody_whose_read_failed_or_whom_the_person_may_not_read', async () => {
  const change = {
    action: 'member.role_changed',
    details: { from: 'member', to: 'admin' },
    target_user_id: MIA.user_id,
  };
  for (const permissions of [ACME_WITH_LOG.permissions, ['workspace.read', 'audit.read']]) {
    const shell = await logDrawnFor({ workspace: { ...ACME, permissions } }, { kind: 'waits' });
    shell.replies(MEMBER, INTERNAL_ERROR);

    await act(async () => shell.answerWaiting(LOG, logRead(entry(0, change))));

    const sentence = "Changed a member's role from member to adminmember.role_changed";
    await waitFor(() => expect(whoAndWhat()).toEqual([['', sentence]]));
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_053_a_sentence_that_names_a_member_waits_until_they_are_read', async () => {
  const shell = await logDrawnFor({}, { kind: 'waits' });
  shell.replies(MEMBER, memberRead(OLIVIA), { kind: 'waits' });
  const targetUserId = MIA.user_id;
  const details = { from: 'member', to: 'admin' };

  await act(async () =>
    shell.answerWaiting(
      LOG,
      logRead(
        entry(0, { action: 'member.role_changed', details, target_user_id: targetUserId }),
        entry(1, { action: 'workspace.transferred', target_user_id: targetUserId }),
        entry(2, { action: 'member.removed', target_user_id: targetUserId }),
      ),
    ),
  );

  const what = (): (string | undefined)[] => whoAndWhat().map(([, what]) => what);
  expect(what()).toEqual(['member.role_changed', 'workspace.transferred', 'Removed a membermember.removed']);
  await act(async () => shell.answerWaiting(MEMBER, memberRead(MIA)));
  expect(what()[1]).toBe('Transferred ownership to Mia Memberworkspace.transferred');
});

test('workspaces_054_an_entry_says_who_did_it_and_to_whom_as_far_as_they_can_be_named', async () => {
  const change = { action: 'member.role_changed', details: { from: 'member', to: 'admin' } };
  const lines = (): [string | null, string | null][] =>
    [...document.querySelectorAll('dt')].map((name) => [
      name.textContent,
      name.nextElementSibling?.textContent ?? null,
    ]);
  for (const [named, replies, says] of [
    [
      { ...change, target_user_id: MIA.user_id },
      [memberRead(OLIVIA), memberRead(MIA)],
      [
        ['Details', 'from memberto admin'],
        ['Done by', 'Olivia Owner'],
        ['Done to', 'Mia Member'],
      ],
    ],
    [
      { actor_user_id: null, target_user_id: MIA.user_id },
      [NO_SUCH],
      [
        ['Done by', 'A deleted account'],
        ['Done to', "Someone who isn't a member"],
      ],
    ],
    [{}, [INTERNAL_ERROR], []],
    [
      { action: 'invitation.created', details: { role: 'member' } },
      [INTERNAL_ERROR],
      [['Details', 'role member']],
    ],
    [
      { action: 'access.denied', details: { access: 'superadmin', permission: 'workspace.delete' } },
      [INTERNAL_ERROR],
      [['Details', 'permission workspace.deleteaccess superadmin']],
    ],
    [{ ...change, target_user_id: MIA.user_id }, [{ kind: 'waits' }], [['Details', 'from memberto admin']]],
  ] as const) {
    const shell = await logDrawnFor({}, { kind: 'waits' });
    shell.replies(MEMBER, ...replies);
    await act(async () => shell.answerWaiting(LOG, logRead(entry(0, named))));
    await settled();

    await userEvent.click(screen.getByRole('button', { name: 'Show everything this entry holds' }));

    expect(lines().slice(1, -3)).toEqual(says);
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_051_the_icon_of_the_page_stands_over_the_words_where_nothing_matches', async () => {
  await logDrawnFor({}, logRead(entry(0)), logRead());
  await rowsOf(1);
  await opens('All actions', 'Actions');

  await chooses('Removed a member');

  const title = await screen.findByText('Nothing matches these filters');
  expectIcon(title.closest('[role="status"]')?.previousElementSibling, 'ClipboardCheck');
});

test('workspaces_055_the_filter_offers_each_action_by_its_words_over_its_name_in_their_order', async () => {
  await logDrawnFor({}, logRead(entry(0)));
  await rowsOf(1);

  const popover = await opens('All actions', 'Actions');

  const offered = within(popover).getAllByRole('checkbox');
  expect(offered.map((box) => box.closest('label')?.textContent)).toEqual([
    "Changed a member's rolemember.role_changed",
    'Removed a membermember.removed',
    'A member leftmember.left',
    'Invited someoneinvitation.created',
    'Renewed an invitationinvitation.updated',
    "Changed an invitation's roleinvitation.role_changed",
    'Sent an invitation againinvitation.resent',
    'Cancelled an invitationinvitation.cancelled',
    'Accepted an invitationinvitation.accepted',
    'Declined an invitationinvitation.declined',
    'Uploaded a filefile.uploaded',
    'Deleted a filefile.deleted',
    'Created the workspaceworkspace.created',
    'Renamed the workspaceworkspace.renamed',
    'Changed the picturepicture.uploaded',
    'Removed the picturepicture.deleted',
    'Transferred ownershipworkspace.transferred',
    'Asked for something they may not doaccess.denied',
  ]);
});

test('workspaces_055_the_filter_offers_what_the_deployments_parts_let_happen', async () => {
  const all = 18;
  for (const [features, left] of [
    [{ email: true, files: true, invitations: true }, all],
    [{ email: true, files: true }, all - 7],
    [{ email: true, files: true, invitations: false }, all - 7],
    [{ email: true, files: false, invitations: true }, all - 4],
    [{ email: true }, all - 11],
  ] as const) {
    await logDrawnFor({ capabilities: { ...WITH_BOTH, features } }, logRead(entry(0)));
    await rowsOf(1);

    const popover = await opens('All actions', 'Actions');

    const offered = within(popover)
      .getAllByRole('checkbox')
      .map((box) => box.closest('label')?.textContent ?? '');
    expect(offered).toHaveLength(left);
    expect(offered.some((words) => /file\.|picture\./.test(words))).toBe(
      'files' in features && features.files,
    );
    expect(offered.some((words) => words.includes('invitation.'))).toBe(
      'invitations' in features && features.invitations,
    );
    undrawAndRemoveStandInShell();
  }
});

test('workspaces_056_the_filter_of_who_did_it_offers_each_member_a_page_at_a_time_with_a_search', async () => {
  const shell = await logDrawnFor({}, logRead(entry(0)), { kind: 'waits' });
  picturesOfPaths(shell);
  await rowsOf(1);

  const popover = await membersOffered(shell);

  const names = (): (string | undefined)[] =>
    within(popover)
      .getAllByRole('checkbox')
      .map((box) => box.closest('label')?.textContent ?? undefined);
  const field = within(popover).getByRole<HTMLInputElement>('searchbox', { name: 'Search members' });
  expect(document.activeElement).toBe(field);
  expect(field.placeholder).toBe('Search members');
  const group = within(popover).getByRole('group', { name: 'Members' });
  await waitFor(() => expect(pictureShownIn(group)).toMatch(/^blob:/));
  expect(names()).toEqual(['Mia Membermember@example.com']);
  expectInOrder(
    field,
    within(popover).getByRole('checkbox'),
    within(popover).getByRole('button', { name: 'Load more' }),
    within(popover).getByText('0 chosen'),
  );
  await userEvent.click(within(popover).getByRole('button', { name: 'Load more' }));
  await waitFor(() => expect(names()).toHaveLength(3));
  expect(document.activeElement).toBe(within(popover).getAllByRole('checkbox')[1]);
  await chooses('Olivia Owner|OOOlivia');
  expect(filter('1 person')).toBeDefined();
  field.focus();
  await changeTheSearch((person) => person.keyboard('mia'));
  expect(field.value).toBe('mia');
  expect(within(popover).getByText('Searching')).toBeDefined();
  await act(async () => shell.answerWaiting(MEMBERS, membersRead(MIA)));
  expect(names()).toHaveLength(1);
  expect(within(popover).getByText('1 chosen')).toBeDefined();
  await chooses('Mia|MMMia');

  expect(filter('2 people')).toBeDefined();
  expect(shell.requestsOf(LOG).slice(1)).toEqual([
    logAsked({ actor_user_id: [OLIVIA.user_id] }),
    logAsked({ actor_user_id: [OLIVIA.user_id, MIA.user_id] }),
  ]);
  expect(shell.requestsOf(MEMBERS)).toEqual([
    membersAsked(),
    membersAsked({ cursor: SECOND }),
    membersAsked({ search: 'mia' }),
  ]);
  await userEvent.click(within(popover).getByRole('button', { name: 'Clear' }));
  expect(within(popover).getByText('0 chosen')).toBeDefined();
  expect(shell.requestsOf(LOG).at(-1)).toEqual(logAsked());
  // The first Esc empties the search field, which holds the focus (COMPONENTS-013).
  await userEvent.keyboard('{Escape}');
  await closes();
  await focusComesBackTo(() => filter('Anyone'));
});

test('workspaces_056_a_list_of_members_that_fails_and_a_search_that_finds_nobody_say_so', async () => {
  const shell = await logDrawnFor({}, logRead(entry(0)));
  await rowsOf(1);
  shell.replies(MEMBERS, { kind: 'waits' }, membersRead(MIA), membersPage(SECOND), membersRead());
  const popover = await opens('Anyone', 'Members');
  expectStillBars(popover);
  const bars = [...barsOf(popover).children].filter((part) => part.querySelector('.skeleton') !== null);
  expect(bars).toHaveLength(3);
  expectInOrder(within(popover).getByRole('searchbox'), ...bars, within(popover).getByText('0 chosen'));
  await act(async () => shell.answerWaiting(MEMBERS, INTERNAL_ERROR));
  expect(within(popover).getByText("Couldn't load the members")).toBeDefined();

  await userEvent.click(within(popover).getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(within(popover).getAllByRole('checkbox')).toHaveLength(1));
  expect(document.activeElement).toBe(within(popover).getByRole('searchbox'));
  await changeTheSearch((person) => person.paste('zoe'));
  const more = await within(popover).findByRole('button', { name: 'Load more' });
  expect(within(popover).queryByText(/^No members match/)).toBeNull();
  await userEvent.click(more);

  const none = await within(popover).findByText('No members match “zoe”.');
  expect(none.getAttribute('role')).toBe('status');
});
