// The copy of the contract, as the stand-in for the shell reads it to check what it answers the
// window in an API's place (TEST-04): whether the copy documents an answer of an operation, and
// whether a value is one that a schema of the copy describes. It reads the copy itself, apart
// from the types that `just contract` makes, which are the code under test's (TEST-03), as the
// stand-in API's own check, `tests/support/src/api/copy.rs`, does.

import { readFileSync } from 'node:fs';
import { checkFormat, pattern } from './formats';

/** A value of JSON. */
export type Json = null | boolean | number | string | readonly Json[] | { readonly [name: string]: Json };

/** An object of JSON. */
type JsonObject = { readonly [name: string]: Json };

/** The keywords of a schema that `conforms` reads. */
const READ = new Set([
  '$ref',
  'type',
  'properties',
  'required',
  'additionalProperties',
  'propertyNames',
  'items',
  'minItems',
  'maxItems',
  'enum',
  'oneOf',
  'allOf',
  'format',
  'pattern',
  'minimum',
  'maximum',
  'minLength',
  'maxLength',
]);

/**
 * The keywords of a schema that `conforms` passes over, which say nothing of a value: the words for
 * humans and the marks of the contract.
 */
const PASSED_OVER = new Set(['description', 'default', 'x-audit-action', 'x-event']);

let read: JsonObject | null = null;

/** The copy, `contract/openapi.json` from the repository's root, read once. */
export function copy(): JsonObject {
  read ??= objectOf(JSON.parse(readFileSync('contract/openapi.json', 'utf8')) as Json);
  if (read === null) {
    throw new Error('the copy of the contract is no object');
  }
  return read;
}

export function objectOf(value: Json | undefined): JsonObject | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as JsonObject) : null;
}

/** What `reference`, a `$ref` of the copy, refers to. */
function resolved(reference: string): Json | undefined {
  let at: Json | undefined = copy();
  for (const part of reference.replace(/^#\//, '').split('/')) {
    at = objectOf(at)?.[part.replaceAll('~1', '/').replaceAll('~0', '~')];
  }
  return at;
}

/** The schema of the copy at `reference`, such as `#/components/schemas/DeviceId`. Throws where there is none. */
export function ofTheCopy(reference: string): Json {
  const schema = resolved(reference);
  if (schema === undefined) {
    throw new Error(`the copy holds no schema at ${reference}`);
  }
  return schema;
}

/** `value` where it is a `$ref` of the copy, what it refers to, and otherwise `value`. */
function followed(value: Json | undefined): JsonObject | null {
  const object = objectOf(value);
  const reference = object?.$ref;
  return typeof reference === 'string' ? objectOf(resolved(reference)) : object;
}

/**
 * What the copy documents as the answer `status` of `operation`, such as `GET /v1/capabilities`.
 *
 * Throws where the copy documents no such answer.
 */
function documented(operation: string, status: number): JsonObject {
  const [method = '', path = ''] = operation.split(' ');
  const item = objectOf(objectOf(copy().paths)?.[path])?.[method.toLowerCase()];
  const answer = followed(objectOf(objectOf(item)?.responses)?.[String(status)]);
  if (answer === null) {
    throw new Error(`the copy documents no answer ${status} of ${operation}`);
  }
  return answer;
}

/** The schema of the body of `media` that `answer`, an answer of the copy, documents, or `null` for none. */
function schemaOf(answer: JsonObject, media: string): Json | null {
  const content = objectOf(answer.content);
  if (content === null) {
    return null;
  }
  const schema = objectOf(content[media])?.schema;
  return schema ?? null;
}

/**
 * Throws where the copy documents no success `status` of `operation` whose body is `body`: a body
 * of JSON that its schema describes, or `null` where the copy documents no body.
 */
export function checkSuccess(operation: string, status: number, body: Json): void {
  if (status >= 400) {
    throw new Error(`${status} is no success`);
  }
  const answer = documented(operation, status);
  const schema = schemaOf(answer, 'application/json');
  if (schema === null) {
    if (body !== null || objectOf(answer.content) !== null) {
      throw new Error(`the copy documents no such body of the answer ${status} of ${operation}`);
    }
    return;
  }
  conforms(schema, body, `${operation} ${status}`);
}

/** Whether the copy documents the header `name`, in small letters, of `answer`. */
function namesHeader(answer: JsonObject, name: string): boolean {
  return Object.keys(objectOf(answer.headers) ?? {}).some((header) => header.toLowerCase() === name);
}

/** Throws where the copy documents no header `ETag` of the answer `status` of `operation`. */
export function checkEtag(operation: string, status: number): void {
  if (!namesHeader(documented(operation, status), 'etag')) {
    throw new Error(`${operation} ${status}: the copy documents no \`ETag\` of the answer`);
  }
}

/** What a refusal gives the window beside its status, its code and its trace ID, where it gives it (SHELL-022). */
interface RefusalFields {
  /** The seconds that the answer's `Retry-After` asks to wait. */
  readonly retry_after?: number;
  /** The field and the code of each of the problem's field errors. */
  readonly errors?: Json;
}

/**
 * Throws where the copy documents no refusal `status` of `operation` whose problem's code is
 * `code`, and where `given` holds what the copy doesn't document of that answer: a `retry_after`
 * where the answer has no header `Retry-After`, or one that is no whole number of seconds, 0 or
 * more, and `errors` that the schema of the problem's `errors` doesn't describe, read with its
 * schema of a field error less the field `message`, which the shell keeps of no field error
 * (SHELL-022).
 */
export function checkRefusal(
  operation: string,
  status: number,
  code: string,
  given: RefusalFields = {},
): void {
  const answer = documented(operation, status);
  const schema = schemaOf(answer, 'application/problem+json');
  if (schema === null) {
    throw new Error(`the copy documents no problem as the answer ${status} of ${operation}`);
  }
  const codes = codesOf(schema);
  if (!codes.includes(code)) {
    throw new Error(
      `the copy documents ${JSON.stringify(codes)} for ${status} of ${operation}, and not ${code}`,
    );
  }
  const at = `${operation} ${status}`;
  const wait = given.retry_after;
  if (wait !== undefined) {
    if (!namesHeader(answer, 'retry-after')) {
      throw new Error(`${at}: the copy documents no \`Retry-After\` of the answer`);
    }
    if (!Number.isSafeInteger(wait) || wait < 0) {
      throw new Error(`${at}: a \`Retry-After\` of ${wait} is no whole number of seconds, 0 or more`);
    }
  }
  if (given.errors !== undefined) {
    conforms(errorsAsGiven(schema, at), given.errors, `${at}/errors`);
  }
}

/**
 * The schema of the field `errors` of `problem`, a problem of the copy, whose items are the copy's
 * schema of a field error less the field `message`. Throws where the problem names no `errors`
 * whose items are an object's schema.
 */
function errorsAsGiven(problem: Json, at: string): Json {
  const errors = followed(propertyOf(problem, 'errors') ?? undefined);
  const error = followed(errors?.items);
  if (errors === null || error === null) {
    throw new Error(`${at}: the copy's problem names no field errors`);
  }
  const properties = Object.entries(objectOf(error.properties) ?? {}).filter(([name]) => name !== 'message');
  const required = Array.isArray(error.required) ? error.required : [];
  return {
    ...errors,
    items: {
      ...error,
      properties: Object.fromEntries(properties),
      required: required.filter((name) => name !== 'message'),
    },
  };
}

/** The schema of the field `name` of `schema`, or of a schema of its `allOf`, or `null` where none names it. */
function propertyOf(schema: Json, name: string): Json | null {
  const object = followed(schema);
  const own = objectOf(object?.properties)?.[name];
  if (own !== undefined) {
    return own;
  }
  const members = object?.allOf;
  for (const member of Array.isArray(members) ? members : []) {
    const found = propertyOf(member, name);
    if (found !== null) {
      return found;
    }
  }
  return null;
}

/**
 * Throws where the copy documents no refusal of `operation`, of any status, whose problem's code is
 * `code`.
 */
export function checkAnswered(operation: string, code: string): void {
  const [method = '', path = ''] = operation.split(' ');
  const item = objectOf(objectOf(copy().paths)?.[path])?.[method.toLowerCase()];
  const answers = objectOf(objectOf(item)?.responses) ?? {};
  const codes = Object.entries(answers)
    .filter(([status]) => Number(status) >= 400)
    .flatMap(([, answer]) => {
      const refusal = followed(answer);
      const schema = refusal === null ? null : schemaOf(refusal, 'application/problem+json');
      return schema === null ? [] : codesOf(schema);
    });
  if (!codes.includes(code)) {
    throw new Error(`the copy documents no refusal ${code} of ${operation}`);
  }
}

/**
 * Throws where the copy's event catalog, the schema `Frame`, holds no frame `frame` as the shell
 * gives it the window: the frame's `event`, its `id` where it has one, and the `data` and the
 * `trace_id` that the data of the frame of the catalog holds (STARTUP-014).
 */
export function checkFrame(frame: { readonly [name: string]: Json }): void {
  const event = frame.event;
  const members = objectOf(objectOf(copy().components)?.schemas)?.Frame;
  const catalog = objectOf(members)?.oneOf;
  const schema = (Array.isArray(catalog) ? catalog : [])
    .map(followed)
    .find((member) => member?.['x-event'] === event);
  if (schema === undefined || schema === null) {
    throw new Error(`the copy's event catalog holds no frame ${JSON.stringify(event)}`);
  }
  const at = `the frame ${String(event)}`;
  const unnamed = Object.keys(frame).find((name) => !['event', 'id', 'data', 'trace_id'].includes(name));
  if (unnamed !== undefined) {
    throw new Error(`${at}: \`${unnamed}\` is no field of a frame that the shell gives the window`);
  }
  const properties = objectOf(schema.properties);
  const id = frame.id;
  const required = Array.isArray(schema.required) ? schema.required : [];
  if (id === undefined) {
    if (required.includes('id')) {
      throw new Error(`${at}: lacks \`id\`, which the copy requires`);
    }
  } else {
    conforms(properties?.id ?? null, id, `${at}/id`);
  }
  const data = objectOf(properties?.data)?.contentSchema;
  conforms(data ?? null, { data: frame.data ?? null, trace_id: frame.trace_id ?? null }, `${at}/data`);
}

/** The codes that the `enum` of the field `code` of `schema`, or of a schema of its `allOf`, names. */
function codesOf(schema: Json): string[] {
  const object = followed(schema);
  if (object === null) {
    return [];
  }
  const own = objectOf(objectOf(object.properties)?.code)?.enum;
  const members = object.allOf;
  return [
    ...(Array.isArray(own) ? own.filter((code): code is string => typeof code === 'string') : []),
    ...(Array.isArray(members) ? members.flatMap(codesOf) : []),
  ];
}

/**
 * Throws, with where and why, where a keyword of `schema`, a schema of the copy, doesn't hold of
 * `value`, at `at`, where `schema` holds a keyword of neither `READ` nor `PASSED_OVER`, where it
 * holds a `format` or a `pattern` that the stand-in doesn't read ({@link checkFormat},
 * {@link pattern}), and where a `format` or a `pattern` is no text, or a bound of `bounds` and
 * `list` no number.
 */
export function conforms(schema: Json, value: Json, at: string): void {
  const keywords = objectOf(schema);
  if (keywords === null) {
    throw new Error(`${at}: the copy's schema is no object`);
  }
  const unread = Object.keys(keywords).find((key) => !READ.has(key) && !PASSED_OVER.has(key));
  if (unread !== undefined) {
    throw new Error(`${at}: the copy's schema holds \`${unread}\`, which the stand-in doesn't read`);
  }
  const reference = keywords.$ref;
  if (typeof reference === 'string') {
    const target = resolved(reference);
    if (target === undefined) {
      throw new Error(`${at}: no schema of ${reference}`);
    }
    conforms(target, value, at);
  }
  const kinds = keywords.type;
  if (kinds !== undefined) {
    const named = (Array.isArray(kinds) ? kinds : [kinds]).filter(
      (kind): kind is string => typeof kind === 'string',
    );
    if (!named.some((kind) => isOf(value, kind))) {
      throw new Error(`${at}: ${JSON.stringify(value)} is of none of the types ${JSON.stringify(named)}`);
    }
  }
  const values = keywords.enum;
  if (Array.isArray(values) && !values.some((one) => JSON.stringify(one) === JSON.stringify(value))) {
    throw new Error(`${at}: ${JSON.stringify(value)} is none of ${JSON.stringify(values)}`);
  }
  bounds(keywords, value, at);
  object(keywords, value, at);
  list(keywords, value, at);
  const all = keywords.allOf;
  if (Array.isArray(all)) {
    for (const member of all) {
      conforms(member, value, at);
    }
  }
  const one = keywords.oneOf;
  if (Array.isArray(one)) {
    const held = one.filter((member) => {
      try {
        conforms(member, value, at);
        return true;
      } catch {
        return false;
      }
    }).length;
    if (held !== 1) {
      throw new Error(`${at}: ${JSON.stringify(value)} is of ${held} of the \`oneOf\`'s schemas, not one`);
    }
  }
}

/** Whether `value` is of the type `kind` of JSON Schema. */
function isOf(value: Json, kind: string): boolean {
  switch (kind) {
    case 'string':
      return typeof value === 'string';
    case 'integer':
      return Number.isInteger(value);
    case 'number':
      return typeof value === 'number';
    case 'boolean':
      return typeof value === 'boolean';
    case 'array':
      return Array.isArray(value);
    case 'object':
      return objectOf(value) !== null;
    case 'null':
      return value === null;
    default:
      return false;
  }
}

/** The number that `keyword` of `schema` holds, or `null` where it holds none. Throws where it holds no number. */
function bound(schema: JsonObject, keyword: string, at: string): number | null {
  const given = schema[keyword];
  if (given === undefined) {
    return null;
  }
  if (typeof given !== 'number') {
    throw new Error(
      `${at}: the copy's schema holds \`${keyword}\` that is no number, which the stand-in doesn't read`,
    );
  }
  return given;
}

/** The text that `keyword` of `schema` holds, or `null` where it holds none. Throws where it holds no text. */
function text(schema: JsonObject, keyword: string, at: string): string | null {
  const given = schema[keyword];
  if (given === undefined) {
    return null;
  }
  if (typeof given !== 'string') {
    throw new Error(
      `${at}: the copy's schema holds \`${keyword}\` that is no text, which the stand-in doesn't read`,
    );
  }
  return given;
}

/**
 * Checks the `format` of `schema` against `value`, its `minimum` and `maximum`, where `value` is a
 * number, and its `minLength`, `maxLength` and `pattern`, where it is a text, at `at`.
 */
function bounds(schema: JsonObject, value: Json, at: string): void {
  const format = text(schema, 'format', at);
  if (format !== null) {
    withWhere(() => checkFormat(format, value), at);
  }
  const least = bound(schema, 'minimum', at);
  const most = bound(schema, 'maximum', at);
  if (typeof value === 'number' && ((least !== null && value < least) || (most !== null && value > most))) {
    throw new Error(`${at}: ${value} is out of its bounds`);
  }
  const shortest = bound(schema, 'minLength', at);
  const longest = bound(schema, 'maxLength', at);
  const written = text(schema, 'pattern', at);
  const matcher = written === null ? null : withWhere(() => pattern(written), at);
  if (typeof value !== 'string') {
    return;
  }
  const length = [...value].length;
  if ((shortest !== null && length < shortest) || (longest !== null && length > longest)) {
    throw new Error(`${at}: a text of ${length} characters is out of its bounds`);
  }
  if (matcher !== null && !matcher.test(value)) {
    throw new Error(`${at}: ${JSON.stringify(value)} doesn't match the pattern ${JSON.stringify(written)}`);
  }
}

/** What `make` gives, or, where it throws, its error with `at` before its message. */
function withWhere<T>(make: () => T, at: string): T {
  try {
    return make();
  } catch (refused) {
    throw new Error(`${at}: ${refused instanceof Error ? refused.message : String(refused)}`);
  }
}

/**
 * Checks the `properties`, the `required`, the `additionalProperties` and the `propertyNames` of
 * `schema` against `value`, where it is an object, at `at`.
 */
function object(schema: JsonObject, value: Json, at: string): void {
  const fields = objectOf(value);
  if (fields === null) {
    return;
  }
  const properties = objectOf(schema.properties);
  const required = schema.required;
  for (const name of Array.isArray(required) ? required : []) {
    if (typeof name === 'string' && !(name in fields)) {
      throw new Error(`${at}: lacks \`${name}\`, which the copy requires`);
    }
  }
  const more = schema.additionalProperties;
  const names = schema.propertyNames;
  for (const [name, field] of Object.entries(fields)) {
    if (names !== undefined) {
      conforms(names, name, `${at}/${name}, its name`);
    }
    const property = properties?.[name];
    if (property !== undefined) {
      conforms(property, field, `${at}/${name}`);
    } else if (more === false) {
      throw new Error(`${at}/${name}: is a field that the copy doesn't name`);
    } else if (objectOf(more) !== null) {
      conforms(more as Json, field, `${at}/${name}`);
    }
  }
}

/** Checks the `minItems`, the `maxItems` and the `items` of `schema` against `value`, where it is a list, at `at`. */
function list(schema: JsonObject, value: Json, at: string): void {
  if (!Array.isArray(value)) {
    return;
  }
  const least = bound(schema, 'minItems', at);
  const most = bound(schema, 'maxItems', at);
  if ((least !== null && value.length < least) || (most !== null && value.length > most)) {
    throw new Error(`${at}: a list of ${value.length} items is out of its bounds`);
  }
  const items = schema.items;
  if (items !== undefined) {
    value.forEach((item, index) => {
      conforms(items, item, `${at}/${index}`);
    });
  }
}
