import { screen, waitFor } from '@testing-library/dom';
import { act } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { INTERNAL_ERROR } from '../../tests/window/answers';
import { moveClock } from '../../tests/window/clock';
import { draw, undrawAndRemoveStandInShell } from '../../tests/window/draw';
import { SECOND } from '../../tests/window/list';
import { type Reply, type StandInShell, shellTakingLines } from '../../tests/window/shell';
import { refusal } from '../../tests/window/sign_in';
import { giveSystemTheme } from '../../tests/window/system';
import { ACME } from '../../tests/window/workspaces';
import type { Member, ReceivedInvitation } from '../contract';
import { type LiveKind, type LiveList, rowMotion, send, useLiveList } from './index';

const LIST = 'GET /v1/workspaces/{workspace_id}/members';
const ONE = 'GET /v1/workspaces/{workspace_id}/members/{user_id}';
const WITH_NO_ONE = 'GET /v1/users/me/invitations';

/** What a list of a test is asked for. */
interface Asks {
  readonly search: string;
}

/** Members, whom an operation reads one by one, of whom a list shows no owner, as a filter would have it. */
const MEMBERS: LiveKind<Member, Asks> = {
  readPage: async ({ search }, cursor) => {
    const query = { ...(search === '' ? {} : { search }), ...(cursor === null ? {} : { cursor }) };
    return (await send({ operation: LIST, path: { workspace_id: ACME.id }, query })).body;
  },
  held: (member) => member,
  idOf: ({ user_id }) => user_id,
  one: {
    read: async (userId) =>
      (await send({ operation: ONE, path: { workspace_id: ACME.id, user_id: userId } })).body,
    goneAs: 'workspaces.member_not_found',
    timeOf: ({ joined_at }) => joined_at,
  },
  fits: (_, { role }) => role !== 'owner',
};

/** Things that no operation reads one by one. */
const RECEIVED: LiveKind<ReceivedInvitation, Asks> = {
  readPage: async (_, cursor) =>
    (await send({ operation: WITH_NO_ONE, ...(cursor === null ? {} : { query: { cursor } }) })).body,
  held: (invitation) => invitation,
  idOf: ({ id }) => id,
  one: null,
  fits: () => true,
};

/** The member whose number is `of`, who joined on that day of June. */
const member = (of: number, changed: Partial<Member> = {}): Member => ({
  user_id: `0a1b2c3d-4e5f-4a6b-8c7d-00000000000${of}`,
  name: `Member ${of}`,
  email: `member${of}@example.com`,
  role: 'member',
  joined_at: `2026-06-0${of}T10:00:00Z`,
  ...changed,
});

/** The thing whose number is `of`, which no operation reads by itself. */
const received = (of: number): ReceivedInvitation => ({
  id: `1a1b2c3d-4e5f-4a6b-8c7d-00000000000${of}`,
  workspace_id: ACME.id,
  workspace_name: `Workspace ${of}`,
  role: 'member',
  expires_at: '2026-12-11T10:00:00Z',
  inviter_name: null,
});

/** The answer of 200 that holds `items`, with the cursor of the next page, where there is one. */
const page = (items: readonly unknown[], nextCursor: string | null = null) =>
  ({ kind: 'success', status: 200, body: { items, next_cursor: nextCursor } }) as const;

/** The answer of 200 that holds `one`. */
const readAs = (one: Member) => ({ kind: 'success', status: 200, body: one }) as const;

/** The list that a test draws, as the area that draws it reads it. */
let drawn: LiveList<Member, Asks>;

/** The list of `kind`, a row for each item, of its words by `wordsOf`, moving as the list says. */
function Rows<Item>({
  kind,
  wordsOf,
  onDrawn,
}: {
  readonly kind: LiveKind<Item, Asks>;
  readonly wordsOf: (item: Item) => string;
  readonly onDrawn: (list: LiveList<Item, Asks>) => void;
}) {
  const live = useLiveList(kind, { search: '' });
  onDrawn(live);
  const { shown } = live.list;
  return shown.kind === 'rows' ? (
    <>
      <button type="button" onClick={live.list.loadMore}>
        More
      </button>
      <ul aria-label="Rows">
        {shown.rows.map((item) => (
          <li key={kind.idOf(item)} className={rowMotion(live.moving.get(kind.idOf(item)))}>
            {wordsOf(item)}
          </li>
        ))}
      </ul>
    </>
  ) : (
    <p>{shown.kind}</p>
  );
}

/** The words of each row, each after the class by which it moves, where it does. */
const rowsNow = (): string[] =>
  screen.queryAllByRole('listitem').map((row) => `${row.className} ${row.textContent}`.trim());

/** Draws the list of members, whose first read gives `first`, and whose reads after it give `replies`, on a clock that the test moves from then on, so that no row ends its move by itself. */
async function membersDrawn(first: Reply, ...replies: Reply[]): Promise<StandInShell> {
  const shell = shellTakingLines();
  shell.replies(LIST, first, ...replies);
  draw(
    <Rows
      kind={MEMBERS}
      wordsOf={({ name, role }) => `${name}, ${role}`}
      onDrawn={(list) => {
        drawn = list;
      }}
    />,
  );
  await waitFor(() => expect(shell.requestsOf(LIST)).toHaveLength(1));
  await act(async () => undefined);
  vi.useFakeTimers();
  return shell;
}

/** Draws the list of the things that no operation reads one by one, as {@link membersDrawn} does the members', whose first read gives the first of them, and gives what takes what is said of them. */
async function receivedDrawn(...replies: Reply[]) {
  const shell = shellTakingLines();
  shell.replies(WITH_NO_ONE, page([received(1)]), ...replies);
  let drawn: LiveList<ReceivedInvitation, Asks> | undefined;
  draw(
    <Rows
      kind={RECEIVED}
      wordsOf={({ workspace_name }) => workspace_name}
      onDrawn={(list) => {
        drawn = list;
      }}
    />,
  );
  await screen.findByText('Workspace 1');
  vi.useFakeTimers();
  return { shell, live: () => (drawn as LiveList<ReceivedInvitation, Asks>).live };
}

/** Has the list take what `says` says of its items, and lets what it asks for come about. */
const says = (what: () => void): Promise<void> => act(async () => what());

beforeEach(() => giveSystemTheme(window, false));

afterEach(() => {
  vi.useRealTimers();
});

test('shell_154_an_item_that_came_is_read_and_its_row_comes_by_its_time_where_the_filter_holds_it', async () => {
  const shell = await membersDrawn(page([member(5), member(3)]));
  shell.replies(ONE, readAs(member(4)), readAs(member(6, { role: 'owner' })));

  await says(() => drawn.live.changed(member(4).user_id, true));
  await says(() => drawn.live.changed(member(6).user_id, true));

  expect(rowsNow()).toEqual(['Member 5, member', 'motion-row-in Member 4, member', 'Member 3, member']);
  expect(shell.requestsOf(ONE)).toHaveLength(2);
});

test('shell_154_no_row_comes_over_a_page_that_held_no_item_and_has_a_next_one', async () => {
  const shell = await membersDrawn(page([], SECOND));
  shell.replies(ONE, readAs(member(4)));

  await says(() => drawn.live.changed(member(4).user_id, true));

  expect([rowsNow(), shell.requestsOf(ONE).length]).toEqual([[], 1]);
});

test('shell_093_an_item_that_two_pages_hold_shows_in_one_row_where_the_last_has_it', async () => {
  const { live } = await receivedDrawn(
    page([received(1), received(2)], SECOND),
    page([received(1), received(3)]),
  );
  await says(() => live().follow());
  expect(rowsNow()).toEqual(['Workspace 1', 'Workspace 2']);

  await act(async () => screen.getByRole('button', { name: 'More' }).click());

  expect(rowsNow()).toEqual(['Workspace 2', 'Workspace 1', 'Workspace 3']);
});

test('shell_154_the_row_of_one_that_came_doesnt_come_once_more_as_the_first_page_is_read_again', async () => {
  const shell = await membersDrawn(page([member(1)]), page([member(2), member(1)]));
  shell.replies(ONE, readAs(member(2)));
  await says(() => drawn.live.changed(member(2).user_id, true));
  moveClock(400);

  await says(() => drawn.live.follow());

  expect(rowsNow()).toEqual(['Member 2, member', 'Member 1, member']);
});

test('shell_154_an_item_that_changed_is_read_only_where_a_row_shows_it_and_goes_where_there_is_none_of_it', async () => {
  const shell = await membersDrawn(page([member(5), member(3)]));
  shell.replies(ONE, readAs(member(5, { name: 'Ada' })), INTERNAL_ERROR, {
    kind: 'refusal',
    status: 404,
    code: 'workspaces.member_not_found',
  });

  await says(() => drawn.live.changed(member(4).user_id, false));
  expect(shell.requestsOf(ONE)).toHaveLength(0);
  await says(() => drawn.live.changed(member(5).user_id, false));
  await says(() => drawn.live.changed(member(3).user_id, false));
  expect(rowsNow()).toEqual(['Ada, member', 'Member 3, member']);
  await says(() => drawn.live.changed(member(3).user_id, false));

  expect(rowsNow()).toEqual(['Ada, member', 'motion-row-out Member 3, member']);
});

test('shell_155_the_row_of_an_item_that_is_gone_fades_and_goes_with_no_request', async () => {
  const shell = await membersDrawn(page([member(5), member(3)]));

  await says(() => drawn.live.gone(member(5).user_id));

  expect(rowsNow()).toEqual(['motion-row-out Member 5, member', 'Member 3, member']);
  moveClock(400);
  expect(rowsNow()).toEqual(['Member 3, member']);
  expect([shell.requestsOf(LIST).length, shell.requestsOf(ONE).length]).toEqual([1, 0]);
});

test('shell_155_the_wait_for_the_end_of_a_rows_move_ends_as_the_list_goes', async () => {
  await membersDrawn(page([member(2), member(1)]));
  const before = vi.getTimerCount();
  await says(() => drawn.live.gone(member(1).user_id));
  expect(vi.getTimerCount()).toBe(before + 1);

  undrawAndRemoveStandInShell();

  expect(vi.getTimerCount()).toBe(before);
});

test('shell_156_what_frames_gave_of_an_item_shows_in_its_row_with_no_request_each_over_the_one_before', async () => {
  const shell = await membersDrawn(page([member(5), member(3)]));

  await says(() => {
    drawn.live.told(member(3).user_id, (held) => ({ ...held, name: 'Ada', role: 'admin' }));
    drawn.live.told(member(3).user_id, (held) => ({ ...held, role: 'member' }));
    drawn.live.told(member(4).user_id, (held) => ({ ...held, role: 'admin' }));
  });
  expect(rowsNow()).toEqual(['Member 5, member', 'Ada, member']);
  await says(() => drawn.live.told(member(3).user_id, (held) => ({ ...held, role: 'owner' })));

  expect(rowsNow()).toEqual(['Member 5, member', 'motion-row-out Ada, member']);
  expect(shell.requestsOf(ONE)).toHaveLength(0);
});

test('shell_157_where_no_operation_reads_one_item_the_first_page_is_read_again_and_brings_the_row_of_one_that_came', async () => {
  const both = page([received(2), received(1)]);
  const { shell, live } = await receivedDrawn(both, both);

  await says(() => live().changed(received(2).id, true));
  expect(rowsNow()).toEqual(['motion-row-in Workspace 2', 'Workspace 1']);
  await says(() => live().changed(received(1).id, true));

  expect(rowsNow()).toEqual(['motion-row-in Workspace 2', 'Workspace 1']);
  expect(shell.requestsOf(WITH_NO_ONE)).toHaveLength(3);
});

test('shell_157_one_that_came_and_that_the_page_read_for_it_lacks_doesnt_come_with_a_later_page', async () => {
  const { live } = await receivedDrawn(page([received(1)]), page([received(2), received(1)]));

  await says(() => live().changed(received(2).id, true));
  await says(() => live().follow());

  expect(rowsNow()).toEqual(['Workspace 2', 'Workspace 1']);
});

test('shell_157_while_a_search_holds_an_item_that_came_has_the_first_page_read_again_with_it', async () => {
  const shell = await membersDrawn(page([member(5)]), page([member(5)]), page([member(5)]));
  act(() => drawn.list.search('member5'));
  moveClock(300);
  await act(async () => undefined);

  await says(() => drawn.live.changed(member(4).user_id, true));

  expect(shell.requestsOf(ONE)).toHaveLength(0);
  expect(shell.requestsOf(LIST)).toHaveLength(3);
});

test('shell_158_what_was_said_after_a_page_was_asked_for_holds_over_its_answer_and_what_was_said_before_does_not', async () => {
  const shell = await membersDrawn(page([member(5), member(3)]), { kind: 'waits' });
  shell.replies(ONE, readAs(member(4)));
  await says(() => drawn.live.told(member(5).user_id, (held) => ({ ...held, role: 'admin' })));
  await says(() => drawn.live.follow());

  await says(() => {
    drawn.live.gone(member(3).user_id);
    drawn.live.changed(member(4).user_id, true);
  });
  await act(async () => shell.answerWaiting(LIST, page([member(5), member(3)])));

  expect(rowsNow()).toEqual(['Member 5, member', 'motion-row-in Member 4, member']);
});

test('shell_158_a_read_of_an_item_that_was_sent_after_a_frame_holds_over_what_the_frame_said', async () => {
  const shell = await membersDrawn(page([member(5)]));
  shell.replies(ONE, readAs(member(5)));
  await says(() => drawn.live.told(member(5).user_id, (held) => ({ ...held, role: 'admin' })));
  expect(rowsNow()).toEqual(['Member 5, admin']);

  await says(() => drawn.live.changed(member(5).user_id, false));

  expect(rowsNow()).toEqual(['Member 5, member']);
});

test('shell_158_a_read_that_says_that_an_item_is_gone_says_less_than_a_frame_that_said_so_after_it_was_sent', async () => {
  const shell = await membersDrawn(page([member(5), member(4)]), { kind: 'waits' });
  shell.replies(ONE, { kind: 'waits' });
  await says(() => drawn.live.changed(member(4).user_id, false));
  await says(() => drawn.live.follow());
  await says(() => drawn.live.gone(member(4).user_id));

  await act(async () => shell.answerWaiting(ONE, refusal(404, 'workspaces.member_not_found')));
  // What the API had read before the item went.
  await act(async () => shell.answerWaiting(LIST, page([member(5), member(4)])));

  expect(rowsNow()).toEqual(['Member 5, member']);
});

test('shell_158_where_the_note_shows_and_no_page_is_read_nothing_is_read_of_an_item', async () => {
  const shell = await membersDrawn(INTERNAL_ERROR);
  expect(screen.getByText('failed')).toBeDefined();

  await says(() => drawn.live.changed(member(4).user_id, true));

  expect([shell.requestsOf(LIST).length, shell.requestsOf(ONE).length]).toEqual([1, 0]);
});

test('shell_159_the_answer_to_a_request_that_made_or_changed_an_item_shows_in_its_row_with_no_read', async () => {
  const shell = await membersDrawn(page([member(5), member(3)], SECOND));
  const at = drawn.live.sends();

  await says(() => drawn.live.answered(member(3, { name: 'Ada' }), at));
  await says(() => drawn.live.answered(member(4), at));
  await says(() => drawn.live.answered(member(2), at));

  expect(rowsNow()).toEqual(['Member 5, member', 'motion-row-in Member 4, member', 'Ada, member']);
  expect(shell.requestsOf(ONE)).toHaveLength(0);
});

test('shell_159_an_answer_whose_request_went_before_a_frame_or_a_read_changes_nothing_of_what_they_gave', async () => {
  const shell = await membersDrawn(page([member(5), member(4)]));
  shell.replies(ONE, readAs(member(5, { name: 'Ada' })));
  const at = drawn.live.sends();
  await says(() => drawn.live.changed(member(5).user_id, false));
  await says(() => drawn.live.gone(member(4).user_id));

  await says(() => drawn.live.answered(member(5, { name: 'Older' }), at));
  await says(() => drawn.live.answered(member(4, { name: 'Older' }), at));

  expect(rowsNow()).toEqual(['Ada, member', 'motion-row-out Member 4, member']);
});

test('shell_158_a_read_that_was_sent_before_a_change_gives_nothing_over_the_answer_to_the_change', async () => {
  const shell = await membersDrawn(page([member(5)]));
  shell.replies(ONE, { kind: 'waits' });
  await says(() => drawn.live.changed(member(5).user_id, false));
  const at = drawn.live.sends();
  await says(() => drawn.live.answered(member(5, { name: 'Ada' }), at));

  await act(async () => shell.answerWaiting(ONE, readAs(member(5, { name: 'Older' }))));

  expect(rowsNow()).toEqual(['Ada, member']);
});

test('shell_159_while_a_search_holds_the_answer_that_made_an_item_has_the_first_page_read_again_and_one_that_a_row_shows_changes_in_it', async () => {
  const shell = await membersDrawn(page([member(5)]), page([member(5)]), { kind: 'waits' });
  act(() => drawn.list.search('member5'));
  moveClock(300);
  await act(async () => undefined);

  await says(() => drawn.live.answered(member(5, { name: 'Ada' }), drawn.live.sends()));
  expect([rowsNow(), shell.requestsOf(LIST).length]).toEqual([['Ada, member'], 2]);
  await says(() => drawn.live.answered(member(4), drawn.live.sends()));

  expect([rowsNow(), shell.requestsOf(LIST).length]).toEqual([['Ada, member'], 3]);
});

test('shell_159_an_answer_that_comes_before_the_search_was_read_has_the_first_page_read_with_it', async () => {
  const shell = await membersDrawn(page([member(5)]), page([member(5)]));
  act(() => drawn.list.search('member5'));

  await says(() => drawn.live.answered(member(6), drawn.live.sends()));

  expect(rowsNow()).toEqual(['Member 5, member']);
  expect(shell.requestsOf(LIST).at(-1)).toMatchObject({ query: { search: 'member5' } });
});

test('shell_162_the_item_that_the_person_is_asked_of_is_read_then_and_as_it_changes_though_no_row_shows_it', async () => {
  const shell = await membersDrawn(page([member(5)]), page([member(5)]));
  const reads = [{}, { name: 'Ada' }, { name: 'Ava' }, { role: 'owner' }] as const;
  shell.replies(ONE, ...reads.map((changed) => readAs(member(4, changed))));
  const sent = (): number[] => [shell.requestsOf(LIST).length, shell.requestsOf(ONE).length];
  const { live } = drawn;
  let asked = (): void => undefined;

  await says(() => {
    asked = live.asksOf(member(4).user_id);
  });

  expect([live.known(member(4).user_id)?.name, ...sent()]).toEqual(['Member 4', 1, 1]);
  await says(() => live.changed(member(4).user_id, false));
  expect([live.known(member(4).user_id)?.name, ...sent()]).toEqual(['Ada', 1, 2]);
  await says(() => live.changed(member(3).user_id, false));
  expect(sent()).toEqual([1, 2]);
  // While the search field holds words, the list is read again too, and no row comes.
  act(() => drawn.list.search('member5'));
  moveClock(300);
  await act(async () => undefined);
  await says(() => live.changed(member(4).user_id, true));
  expect([live.known(member(4).user_id)?.name, ...sent()]).toEqual(['Ava', 3, 3]);
  expect(rowsNow()).toEqual(['Member 5, member']);
  // Where frames were lost, which may have been of it.
  await says(() => live.follow());
  expect([live.known(member(4).user_id)?.role, ...sent()]).toEqual(['owner', 4, 4]);
  await says(() => live.gone(member(4).user_id));
  expect(live.known(member(4).user_id)?.role).toBe('owner');
  asked();
  await says(() => {
    live.changed(member(4).user_id, false);
    live.follow();
  });
  expect(sent()).toEqual([6, 4]);
});

test('shell_162_an_item_that_changed_before_the_person_was_asked_of_it_is_read_though_the_page_under_way_leaves_it_out', async () => {
  const shell = await membersDrawn(page([member(4)]), { kind: 'waits' });
  shell.replies(ONE, readAs(member(4, { role: 'owner' })));
  await says(() => drawn.live.follow());
  expect(shell.requestsOf(ONE)).toEqual([]);

  await says(() => void drawn.live.asksOf(member(4).user_id));

  expect(shell.requestsOf(ONE)).toHaveLength(1);
  await act(async () => shell.answerWaiting(LIST, page([])));
  expect(drawn.live.known(member(4).user_id)?.role).toBe('owner');
});

test('shell_162_an_item_that_the_person_is_asked_of_is_read_once_for_each_change_where_a_row_shows_it_and_also_where_the_note_shows', async () => {
  for (const [first, shown] of [
    [page([member(4)]), 'Member 4, member'],
    [INTERNAL_ERROR, 'failed'],
  ] as const) {
    const shell = await membersDrawn(first);
    expect(screen.getByText(shown)).toBeDefined();
    shell.replies(ONE, readAs(member(4)));
    await says(() => void drawn.live.asksOf(member(4).user_id));
    expect(shell.requestsOf(ONE)).toHaveLength(1);

    await says(() => drawn.live.changed(member(4).user_id, false));

    expect([shell.requestsOf(LIST).length, shell.requestsOf(ONE).length]).toEqual([1, 2]);
    vi.useRealTimers();
    undrawAndRemoveStandInShell();
  }
});
