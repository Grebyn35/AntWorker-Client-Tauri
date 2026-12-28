import { expect, test } from 'vitest';
import { conforms, copy, type Json, ofTheCopy } from '../../tests/window/contract';
import { settled, thrownOnRemoval } from '../../tests/window/draw';
import { checkFormat, pattern } from '../../tests/window/formats';
import { AVATAR_PATH, pictureBytes, WORKSPACE_PICTURE_PATH } from '../../tests/window/pictures';
import { StandInShell } from '../../tests/window/shell';
import { accountRead } from '../../tests/window/window_frame_reads';
import { picture } from './bridge';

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

test('test_04_an_etag_is_refused_where_the_copy_documents_none_of_the_answer', () => {
  const shell = new StandInShell();
  const answered = { kind: 'success', status: 204, body: null, etag: '"1"' } as const;

  expect(() => shell.replies('GET /v1/users/me', { ...accountRead, etag: '"1"' })).not.toThrow();
  expect(() => shell.replies('DELETE /v1/users/me/avatar', answered)).toThrow(
    'DELETE /v1/users/me/avatar 204: the copy documents no `ETag` of the answer',
  );
  expect(() => shell.replies('DELETE /v1/users/me/avatar', { ...answered, checked: false })).not.toThrow();
});
