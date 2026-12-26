import { expect, test } from 'vitest';
import { conforms, copy, type Json, ofTheCopy } from '../../tests/window/contract';
import { settled } from '../../tests/window/draw';
import { checkFormat, pattern } from '../../tests/window/formats';
import { SECOND } from '../../tests/window/list';
import { AVATAR_PATH, pictureBytes, WORKSPACE_PICTURE_PATH } from '../../tests/window/pictures';
import { removeStandInShell, StandInShell } from '../../tests/window/shell';
import {
  ACME,
  ACME_LABS,
  FILES,
  filesRead,
  LIST,
  MEMBERS,
  MIA,
  membersRead,
  NORTHWIND,
  SIDE_PROJECT,
  workspacesPage,
  workspacesRead,
} from '../../tests/window/workspaces';
import type { File, WorkspaceItem } from '../contract';
import { picture, send } from './bridge';

/** Whether `schema` holds of `value`, as the stand-in for the shell reads it. */
function holds(schema: Json, value: Json): boolean {
  try {
    conforms(schema, value, '');
    return true;
  } catch {
    return false;
  }
}

test('test_04_a_list_of_fewer_or_more_items_than_its_schema_takes_is_refused', () => {
  const schema = { type: 'array', minItems: 1, maxItems: 2 };
  const tokens = ofTheCopy('#/components/schemas/ProviderSignInRequest/properties/device_tokens');
  const of = (count: number) => Array.from({ length: count }, (_, at) => `T${at + 1}`);

  const held = [0, 1, 2, 3].map((count) => holds(schema, of(count)));

  expect(held).toEqual([false, true, true, false]);
  expect(holds(tokens, of(20))).toBe(true);
  expect(holds(tokens, of(21))).toBe(false);
});

test('test_04_a_name_of_a_field_that_breaks_its_schema_of_names_is_refused', () => {
  const schema = { type: 'object', propertyNames: { type: 'string', maxLength: 2 } };

  expect(holds(schema, { ab: 1 })).toBe(true);
  expect(holds(schema, { ab: 1, abc: 2 })).toBe(false);
});

test('test_04_a_schema_that_holds_a_keyword_that_the_stand_in_doesnt_read_is_refused', () => {
  expect(() => conforms({ type: 'array', uniqueItems: true }, [1], '')).toThrow(
    "`uniqueItems`, which the stand-in doesn't read",
  );
  expect(() => conforms({ type: 'string', pattern: 1 }, 'a', '')).toThrow(
    "`pattern` that is no text, which the stand-in doesn't read",
  );
  expect(() => conforms({ type: 'array', maxItems: '2' }, [], '')).toThrow(
    "`maxItems` that is no number, which the stand-in doesn't read",
  );
});

test('test_04_a_text_that_breaks_its_pattern_is_refused', () => {
  const deviceId = ofTheCopy('#/components/schemas/DeviceId');
  const anywhere = { type: 'string', pattern: 'b' };

  expect(holds(deviceId, 'kept_ID-1')).toBe(true);
  expect(holds(deviceId, 'kept ID')).toBe(false);
  expect(holds(anywhere, 'abc')).toBe(true);
  expect(holds(anywhere, 'ac')).toBe(false);
});

test('test_04_a_pattern_is_read_as_ecma_262_reads_it_with_the_flag_u', () => {
  const space = { type: 'string', pattern: '^\\s$' };
  const any = { type: 'string', pattern: '^.$' };
  const count = { type: 'string', pattern: '^[^a]{2}$' };

  for (const [schema, taken, refused] of [
    [space, [' ', '\t', '﻿', ' '], ['\u0085', 'x']],
    [any, ['a', '\u0085', '😀'], ['\n', '\r', ' ', ' ']],
    [count, ['bc', '😀😀'], ['😀', 'b']],
  ] as const) {
    for (const text of taken) {
      expect(holds(schema, text), `${schema.pattern}: ${JSON.stringify(text)}`).toBe(true);
    }
    for (const text of refused) {
      expect(holds(schema, text), `${schema.pattern}: ${JSON.stringify(text)}`).toBe(false);
    }
  }
});

test('test_04_a_pattern_that_the_stand_in_can_t_read_is_refused', () => {
  for (const written of ['(', '[a', 'a{', '\\p{Nope}', '\\-']) {
    expect(() => pattern(written), written).toThrow("the stand-in can't read the pattern");
    // A pattern that the stand-in can't read is refused also where the value is no text.
    expect(() => conforms({ pattern: written }, 1, ''), written).toThrow(
      "the stand-in can't read the pattern",
    );
  }
});

test('test_04_each_pattern_and_each_format_of_the_copy_is_read', () => {
  const patterns: string[] = [];
  const formats: string[] = [];
  const values: Json[] = [copy()];
  for (let value = values.pop(); value !== undefined; value = values.pop()) {
    if (Array.isArray(value)) {
      values.push(...value);
    } else if (typeof value === 'object' && value !== null) {
      for (const [key, field] of Object.entries(value)) {
        if (key === 'pattern' && typeof field === 'string') {
          patterns.push(field);
        } else if (key === 'format' && typeof field === 'string') {
          formats.push(field);
        } else {
          values.push(field);
        }
      }
    }
  }

  expect(patterns.length).toBeGreaterThan(0);
  expect(formats.length).toBeGreaterThan(0);
  for (const written of patterns) {
    expect(() => pattern(written), written).not.toThrow();
  }
  for (const named of formats) {
    expect(() => checkFormat(named, null), named).not.toThrow();
  }
});

test('test_04_a_text_that_is_no_uuid_is_refused_where_the_format_is_uuid', () => {
  const schema = { type: 'string', format: 'uuid' };

  expect(holds(schema, '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d')).toBe(true);
  expect(holds(schema, '0A1B2C3D-4E5F-4A6B-8C7D-9E0F1A2B3C4D')).toBe(true);
  for (const text of [
    '0a1b2c3d4e5f4a6b8c7d9e0f1a2b3c4d',
    '0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4',
    'g0000000-0000-0000-0000-000000000000',
  ]) {
    expect(holds(schema, text), text).toBe(false);
  }
});

test('test_04_a_date_time_is_a_time_of_rfc_3339', () => {
  const schema = { type: 'string', format: 'date-time' };
  const taken = [
    '2026-12-11T10:00:00Z',
    '2026-12-11t10:00:00.123z',
    '2026-12-11T10:00:00+01:00',
    '2024-02-29T00:00:00Z',
    '2016-12-31T23:59:60Z',
    '2016-12-31T18:59:60-05:00',
  ];
  const refused = [
    '2026-12-11 10:00:00Z',
    '2026-12-11T10:00:00',
    '2026-12-11T10:00:00+0100',
    '2026-12-11T10:00:00.Z',
    '2026-13-01T00:00:00Z',
    '2023-02-29T00:00:00Z',
    '2026-04-31T00:00:00Z',
    '2026-12-11T24:00:00Z',
    '2026-12-11T10:60:00Z',
    '2026-12-11T10:00:60Z',
    '2026-12-11T10:00:00+24:00',
  ];

  for (const text of taken) {
    expect(holds(schema, text), text).toBe(true);
  }
  for (const text of refused) {
    expect(holds(schema, text), text).toBe(false);
  }
});

test('test_04_a_number_of_int32_or_int64_is_one_that_its_bits_hold', () => {
  const int32 = { type: 'integer', format: 'int32' };
  const int64 = { type: 'integer', format: 'int64' };

  expect([2 ** 31 - 1, -(2 ** 31), 2 ** 31, 1.5].map((number) => holds(int32, number))).toEqual([
    true,
    true,
    false,
    false,
  ]);
  expect([2 ** 53, -(2 ** 63), 2 ** 63, 1.5].map((number) => holds(int64, number))).toEqual([
    true,
    true,
    false,
    false,
  ]);
  expect(holds({ type: 'string', format: 'int32' }, 'a text')).toBe(true);
});

test('test_04_a_format_that_the_stand_in_doesnt_read_is_refused_and_binary_and_password_say_nothing', () => {
  expect(() => conforms({ type: 'string', format: 'email' }, 'olivia@example.com', '')).toThrow(
    "the format `email`, which the stand-in doesn't read",
  );
  expect(holds({ type: 'string', format: 'binary' }, 'any bytes')).toBe(true);
  expect(holds({ type: 'string', format: 'password' }, 'any words')).toBe(true);
});

test('test_04_a_general_refusal_that_an_area_answered_is_one_whose_code_the_copy_documents_for_the_operation', () => {
  const shell = new StandInShell();

  shell.replies('GET /v1/users/me/sessions/current', { kind: 'answered', code: 'request.unauthenticated' });
  expect(() =>
    shell.replies('GET /v1/capabilities', { kind: 'answered', code: 'request.unauthenticated' }),
  ).toThrow('the copy documents no refusal request.unauthenticated of GET /v1/capabilities');
  expect(() =>
    shell.replies('GET /v1/capabilities', {
      kind: 'answered',
      code: 'request.unauthenticated',
      checked: false,
    }),
  ).not.toThrow();
});

test('test_04_a_refusal_s_wait_is_refused_where_the_copy_documents_no_retry_after_of_its_answer_or_it_is_no_whole_number_of_seconds', () => {
  const shell = new StandInShell();
  const rateLimited = { kind: 'refusal', status: 429, code: 'request.rate_limited' } as const;

  shell.replies(
    'POST /v1/sessions',
    { ...rateLimited, retry_after: 0 },
    { ...rateLimited, retry_after: 720 },
  );
  expect(() =>
    shell.replies('POST /v1/sessions', {
      kind: 'refusal',
      status: 500,
      code: 'request.internal_error',
      retry_after: 720,
    }),
  ).toThrow('POST /v1/sessions 500: the copy documents no `Retry-After` of the answer');
  for (const wait of [1.5, -1]) {
    expect(
      () => shell.replies('POST /v1/sessions', { ...rateLimited, retry_after: wait }),
      String(wait),
    ).toThrow(`a \`Retry-After\` of ${wait} is no whole number of seconds, 0 or more`);
  }
  expect(() =>
    shell.replies('POST /v1/sessions', {
      kind: 'refusal',
      status: 500,
      code: 'request.internal_error',
      retry_after: 720,
      checked: false,
    }),
  ).not.toThrow();
});

test('test_04_a_refusal_s_field_errors_are_refused_where_the_copy_s_schema_of_a_field_error_without_its_message_doesnt_describe_them', () => {
  const shell = new StandInShell();
  const invalid = { kind: 'refusal', status: 400, code: 'request.invalid_fields' } as const;
  const given = (errors: unknown) =>
    ({ ...invalid, errors }) as unknown as Parameters<typeof shell.replies>[1];

  shell.replies(
    'POST /v1/sessions',
    given([]),
    given([{ field: '/password', code: 'too_short' }]),
    given([{ field: '/a_field_of_no_request', code: 'unknown' }]),
  );
  for (const errors of [
    [{ field: '/password', code: 1 }],
    [{ code: 'too_short' }],
    { field: '/password', code: 'too_short' },
  ]) {
    expect(() => shell.replies('POST /v1/sessions', given(errors)), JSON.stringify(errors)).toThrow(
      'POST /v1/sessions 400/errors',
    );
  }
});

/** What `removeStandInShell` throws as it takes the stand-in for the shell away, or `null` where it throws nothing. */
function thrownOnRemoval(): string | null {
  try {
    removeStandInShell();
    return null;
  } catch (why) {
    return why instanceof Error ? why.message : String(why);
  }
}

/**
 * What `removeStandInShell` throws once a stand-in for the shell answered the command `picture` of
 * `path`, which the window asked for, with what `answer` gives, or `null` where it throws nothing.
 */
async function pictureChecked(path: string, answer: () => unknown): Promise<string | null> {
  const shell = new StandInShell();
  shell.answer('picture', answer);
  await Promise.allSettled([picture(path)]);
  await settled();
  return thrownOnRemoval();
}

test('test_04_a_picture_s_answer_is_refused_where_its_path_is_of_neither_operation_of_a_picture_or_its_refusal_is_one_the_copy_doesnt_document_for_it', async () => {
  const notFound = { kind: 'refusal', status: 404, code: 'request.not_found' } as const;
  const bytes = () => pictureBytes('Olivia');

  const taken = [
    await pictureChecked(AVATAR_PATH, bytes),
    await pictureChecked(WORKSPACE_PICTURE_PATH, bytes),
    await pictureChecked(AVATAR_PATH, () =>
      Promise.reject({ kind: 'refusal', status: 404, code: 'files.not_found' }),
    ),
    await pictureChecked(AVATAR_PATH, () => Promise.reject({ ...notFound, checked: false })),
    await pictureChecked(AVATAR_PATH, () => Promise.reject({ kind: 'no_answer' })),
    await pictureChecked('/v1/users/me', () => Promise.reject('invalid args `path` for command `picture`')),
  ];

  expect(taken).toEqual([null, null, null, null, null, null]);
  for (const path of ['/v1/users/me', AVATAR_PATH.replaceAll('-', ''), `${AVATAR_PATH}/`]) {
    expect(await pictureChecked(path, bytes), path).toContain(`${path} is the path of neither`);
  }
  expect(await pictureChecked('/v1/users/me', () => Promise.reject({ kind: 'no_answer' }))).toContain(
    '/v1/users/me is the path of neither',
  );
  expect(await pictureChecked(AVATAR_PATH, () => Promise.reject(notFound))).toContain(
    'for 404 of GET /v1/public/avatars/{avatar_id}, and not request.not_found',
  );
});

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

test('test_04_a_page_of_a_workspaces_files_that_its_request_cant_get_is_refused', async () => {
  const checked = async (search: string | null, ...files: File[]) => {
    const shell = new StandInShell();
    shell.replies(FILES, filesRead(...files));
    const query = search === null ? {} : { search };
    await send({ operation: FILES, path: { workspace_id: ACME.id }, query });
    return thrownOnRemoval();
  };
  const [logo, report] = ['logo.png', 'report.pdf'].map((name, index) => ({
    id: `6a5b4c3d-2e1f-4098-a7b6-c5d4e3f2a1b${index}`,
    workspace_id: ACME.id,
    name,
    media_type: 'image/png',
    size_bytes: 48_000,
    visibility: 'private' as const,
    content_url: '/v1/content',
    content_url_expires_at: null,
    created_at: `2026-11-2${8 - index}T10:00:00Z`,
    uploader_id: null,
  })) as [File, File];

  expect([await checked(null, logo, report), await checked('LOGO', logo)]).toEqual([null, null]);
  expect(await checked(null, report, logo)).toContain('logo.png came after the one above');
  expect(await checked('logo', report)).toContain("report.pdf doesn't contain the search");
  expect(await checked(null, { ...logo, workspace_id: SIDE_PROJECT.id })).toContain(
    'logo.png is a file of another workspace',
  );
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
