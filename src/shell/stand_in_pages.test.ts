import { expect, test } from 'vitest';
import { thrownOnRemoval } from '../../tests/window/draw';
import { SECOND } from '../../tests/window/list';
import { StandInShell } from '../../tests/window/shell';
import {
  ACME,
  ACME_LABS,
  FILES,
  LIST,
  MEMBERS,
  MIA,
  membersRead,
  NORTHWIND,
  SIDE_PROJECT,
  workspacesPage,
  workspacesRead,
} from '../../tests/window/workspaces';
import type { UserFile, WorkspaceItem } from '../contract';
import { send } from './bridge';

/** What a test asks of a page of the person's workspaces beside how many it holds, 2. */
interface Asked {
  readonly search?: string;
  readonly cursor?: string;
}

/**
 * What `removeStandInShell` throws once a stand-in for the shell answered each read of the person's
 * workspaces of `asked`, in turn, with that of `pages` in its place, or with the last of `pages`,
 * or `null` where it throws nothing.
 */
async function pagesChecked(
  pages: ReturnType<typeof workspacesPage>[],
  ...asked: Asked[]
): Promise<string | null> {
  const shell = new StandInShell();
  shell.replies(LIST, ...pages);
  for (const each of asked) {
    await send({ operation: LIST, query: { limit: 2, ...each } });
  }
  return thrownOnRemoval();
}

test('test_04_a_page_of_the_workspaces_that_its_request_cant_get_is_refused', async () => {
  const before = workspacesPage(SECOND, NORTHWIND, ACME);
  const together: WorkspaceItem = { ...SIDE_PROJECT, joined_at: ACME.joined_at };

  const taken = [
    await pagesChecked([workspacesRead(NORTHWIND, ACME)], {}),
    await pagesChecked([workspacesRead(ACME, together)], {}),
    await pagesChecked([workspacesRead(ACME, ACME_LABS)], { search: 'AC' }),
    await pagesChecked([before, workspacesRead(together, ACME_LABS)], {}, { cursor: SECOND }),
    await pagesChecked([before, workspacesRead(NORTHWIND)], {}, {}),
  ];

  expect(taken).toEqual([null, null, null, null, null]);
  expect(await pagesChecked([workspacesRead(NORTHWIND, ACME, SIDE_PROJECT)], {})).toContain(
    '3 items, more than 2',
  );
  expect(await pagesChecked([workspacesRead(SIDE_PROJECT, ACME)], {})).toContain(
    'Acme came after the one above',
  );
  expect(await pagesChecked([before, workspacesRead(NORTHWIND)], {}, { cursor: SECOND })).toContain(
    'Northwind came after the one above',
  );
  expect(await pagesChecked([workspacesRead(ACME)], { search: 'ac' }, { search: 'side' })).toContain(
    "Acme doesn't contain the search",
  );
});

test('test_04_the_order_of_a_page_is_read_to_the_last_digit_of_its_times_a_leap_second_s_too', async () => {
  const joined = (joinedAt: string): WorkspaceItem => ({ ...ACME, joined_at: joinedAt });
  const inOrder: readonly (readonly [string, string])[] = [
    ['2026-12-11T10:00:00.0009Z', '2026-12-11T10:00:00.0001Z'],
    ['2026-12-11T10:00:00.1Z', '2026-12-11T10:00:00.09Z'],
    ['2026-12-31T23:59:60Z', '2026-12-31T23:59:59.9Z'],
    ['2026-12-11t10:00:01z', '2026-12-11T11:00:00+01:00'],
  ];

  for (const [later, earlier] of inOrder) {
    expect(await pagesChecked([workspacesRead(joined(later), joined(earlier))], {}), later).toBeNull();
    expect(await pagesChecked([workspacesRead(joined(earlier), joined(later))], {}), later).toContain(
      'Acme came after the one above',
    );
  }
});

test('test_04_a_page_is_read_against_the_page_before_it_as_that_stood_when_it_was_asked_for_of_the_same_request_and_the_same_test', async () => {
  const shell = new StandInShell();
  shell.replies(LIST, workspacesPage(SECOND, NORTHWIND, ACME), { kind: 'waits' });
  const first = { operation: LIST, query: { limit: 2 } } as const;
  await send(first);
  const next = send({ operation: LIST, query: { limit: 2, cursor: SECOND } });
  await shell.sentTimes('send', 2);
  shell.replies(LIST, workspacesPage(SECOND, NORTHWIND));
  await send(first);
  shell.replies(LIST, workspacesPage(SECOND, SIDE_PROJECT));
  await send(first);
  shell.answerWaiting(LIST, workspacesRead(ACME));
  await next;

  expect(thrownOnRemoval()).toBeNull();
  expect(await pagesChecked([workspacesRead(NORTHWIND)], { cursor: SECOND })).toBeNull();
  expect(
    await pagesChecked(
      [workspacesPage(SECOND, SIDE_PROJECT), workspacesRead(ACME)],
      {},
      { search: 'a', cursor: SECOND },
    ),
  ).toBeNull();
});

test('test_04_a_page_that_its_request_cant_get_is_refused_also_where_the_test_makes_another_stand_in_after_it', async () => {
  new StandInShell().replies(LIST, workspacesRead(SIDE_PROJECT, ACME));
  await send({ operation: LIST, query: { limit: 2 } });

  new StandInShell();

  expect(thrownOnRemoval()).toContain('Acme came after the one above');
});

/** The file `name`, uploaded on `day` of November, but for whose it is, as the copy of the contract documents a workspace's and a person's own. */
const fileOf = (name: string, day: number): Omit<UserFile, 'user_id'> => ({
  id: `6a5b4c3d-2e1f-4098-a7b6-c5d4e3f2a1${day}`,
  name,
  media_type: 'image/png',
  size_bytes: 48_000,
  visibility: 'private',
  content_url: '/v1/content',
  content_url_expires_at: null,
  created_at: `2026-11-${day}T10:00:00Z`,
});

/** Why the stand-in refuses the page of `files` that answers `request`, or `null` where it takes it. */
async function whyRefused(request: Parameters<typeof send>[0], ...files: unknown[]): Promise<string | null> {
  const shell = new StandInShell();
  shell.replies(request.operation, {
    kind: 'success',
    status: 200,
    body: { items: files, next_cursor: null },
  });
  await send(request);
  return thrownOnRemoval();
}

test('test_04_a_page_of_a_workspaces_files_or_of_a_persons_own_that_its_request_cant_get_is_refused', async () => {
  for (const [all, of] of [
    [
      { operation: FILES, path: { workspace_id: ACME.id } },
      { workspace_id: ACME.id, uploader_id: null },
    ],
    [{ operation: 'GET /v1/users/me/files' }, { user_id: MIA.user_id }],
  ] as const) {
    const logo = { ...fileOf('logo.png', 28), ...of };
    const report = { ...fileOf('report.pdf', 27), ...of };
    const logos = { ...all, query: { search: 'LOGO' } };

    expect([await whyRefused(all, logo, report), await whyRefused(logos, logo)]).toEqual([null, null]);
    expect(await whyRefused(all, report, logo)).toContain('logo.png came after the one above');
    expect(await whyRefused(logos, report)).toContain("report.pdf doesn't contain the search");
  }
});

test('test_04_a_page_of_a_workspaces_files_that_holds_one_of_another_is_refused', async () => {
  const elsewhere = { ...fileOf('logo.png', 28), workspace_id: SIDE_PROJECT.id, uploader_id: null };

  const why = await whyRefused({ operation: FILES, path: { workspace_id: ACME.id } }, elsewhere);

  expect(why).toContain('logo.png is of another workspace');
});

test('test_04_a_page_of_invitations_that_its_request_cant_get_is_refused', async () => {
  const all = {
    operation: 'GET /v1/workspaces/{workspace_id}/invitations',
    path: { workspace_id: ACME.id },
  } as const;
  const to = (name: string, day: number, workspace = ACME.id) => ({
    id: `3f2e1d0c-00${day}-4938-8271-6f5e4d3c2b1a`,
    workspace_id: workspace,
    email: `${name}@example.com`,
    role: 'member',
    created_at: `2026-12-${day}T10:00:00Z`,
    expires_at: '2026-12-31T10:00:00Z',
    inviter_id: null,
  });
  const ofNorthwind = {
    id: '6b5c4d3e-7f80-491a-8b2c-3d4e5f607182',
    workspace_id: SIDE_PROJECT.id,
    workspace_name: 'Northwind',
    role: 'admin',
    expires_at: '2026-12-31T10:00:00Z',
    inviter_name: null,
  };
  const own = { operation: 'GET /v1/users/me/invitations' } as const;

  expect([
    await whyRefused({ ...all, query: { search: 'ZOE' } }, to('zoe', 20)),
    await whyRefused({ ...own, query: { search: 'north' } }, ofNorthwind),
  ]).toEqual([null, null]);
  expect(await whyRefused(all, to('sam', 10), to('zoe', 20))).toContain('came after the one above');
  expect(await whyRefused(all, to('zoe', 20, SIDE_PROJECT.id))).toContain('is of another workspace');
  expect(await whyRefused({ ...all, query: { search: 'sam' } }, to('zoe', 20))).toContain("doesn't contain");
  expect(await whyRefused({ ...own, query: { search: 'acme' } }, ofNorthwind)).toContain("doesn't contain");
});

test('test_04_a_page_of_a_persons_sessions_that_its_request_cant_get_is_refused', async () => {
  const all = { operation: 'GET /v1/users/me/sessions' } as const;
  const began = (day: number, deviceName: string | null) => ({
    id: `1a2b3c4d-00${day}-4e5f-8a6b-7c8d9e0f1a2b`,
    created_at: `2026-11-${day}T10:00:00Z`,
    access_token_expires_at: '2026-12-11T10:00:00Z',
    refresh_token_expires_at: '2026-12-11T10:00:00Z',
    expires_at: '2026-12-11T10:00:00Z',
    authenticated_at: '2026-12-03T10:00:00Z',
    current: false,
    device_id: null,
    device_name: deviceName,
    provider: null,
  });
  const [later, earlier] = [began(28, 'Office iMac'), began(14, null)];
  const macs = { ...all, query: { search: 'imac' } };

  expect([await whyRefused(all, later, earlier), await whyRefused(macs, later)]).toEqual([null, null]);
  expect(await whyRefused(all, earlier, later)).toContain('Office iMac came after the one above');
  expect(await whyRefused(macs, earlier)).toContain("doesn't contain the search");
});

test('test_04_a_page_of_a_workspaces_members_that_its_request_cant_get_is_refused', async () => {
  const checked = async (query: { readonly search?: string; readonly role?: 'admin' | 'member' }) => {
    const shell = new StandInShell();
    shell.replies(MEMBERS, { kind: 'waits' });
    const read = send({ operation: MEMBERS, path: { workspace_id: ACME.id }, query });
    await shell.sentTimes('send', 1);
    shell.answerWaiting(MEMBERS, membersRead(MIA));
    await read;
    return thrownOnRemoval();
  };

  const taken = [
    await checked({ search: 'mia' }),
    await checked({ search: 'EXAMPLE' }),
    await checked({ role: 'member' }),
  ];

  expect(taken).toEqual([null, null, null]);
  expect(await checked({ search: 'zoe' })).toContain("Mia Member doesn't contain the search");
  expect(await checked({ role: 'admin' })).toContain('Mia Member has another role');
});
