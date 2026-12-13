// The copy of the contract, as the stand-in for the shell reads it to check what it answers the
// window in an API's place (TEST-04): whether the copy documents an answer of an operation, and
// whether a value is one that a schema of the copy describes. It reads the copy itself, apart
// from the types that `just contract` makes, which are the code under test's (TEST-03), as the
// stand-in API's own check, `tests/support/src/api/copy.rs`, does.

import { readFileSync } from 'node:fs';

/** A value of JSON. */
type Json = null | boolean | number | string | readonly Json[] | { readonly [name: string]: Json };

/** An object of JSON. */
type JsonObject = { readonly [name: string]: Json };

/** The keywords of a schema that `conforms` reads. */
const READ = new Set([
  '$ref',
  'type',
  'properties',
  'required',
  'additionalProperties',
  'items',
  'enum',
  'oneOf',
  'allOf',
  'format',
  'minimum',
  'maximum',
  'minLength',
  'maxLength',
]);

/**
 * The keywords of a schema that `conforms` passes over: the words for humans and the marks of the
 * contract, and the bounds that it doesn't read, a text's `pattern`, a list's number of items and
 * the names of a map's fields, which the API holds a request to.
 */
const PASSED_OVER = new Set([
  'description',
  'default',
  'x-audit-action',
  'x-event',
  'pattern',
  'maxItems',
  'minItems',
  'propertyNames',
]);

let read: JsonObject | null = null;

/** The copy, `contract/openapi.json` from the repository's root, read once. */
function copy(): JsonObject {
  read ??= objectOf(JSON.parse(readFileSync('contract/openapi.json', 'utf8')) as Json);
  if (read === null) {
    throw new Error('the copy of the contract is no object');
  }
  return read;
}

function objectOf(value: Json | undefined): JsonObject | null {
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

/**
 * Throws where the copy documents no refusal `status` of `operation` whose problem's code is
 * `code`.
 */
export function checkRefusal(operation: string, status: number, code: string): void {
  const schema = schemaOf(documented(operation, status), 'application/problem+json');
  if (schema === null) {
    throw new Error(`the copy documents no problem as the answer ${status} of ${operation}`);
  }
  const codes = codesOf(schema);
  if (!codes.includes(code)) {
    throw new Error(
      `the copy documents ${JSON.stringify(codes)} for ${status} of ${operation}, and not ${code}`,
    );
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
 * `value`, at `at`, and where `schema` holds a keyword of neither `READ` nor `PASSED_OVER`.
 */
function conforms(schema: Json, value: Json, at: string): void {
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
  const items = keywords.items;
  if (items !== undefined && Array.isArray(value)) {
    value.forEach((item, index) => {
      conforms(items, item, `${at}/${index}`);
    });
  }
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

/** Checks the `format`, the `minimum` and `maximum`, and the `minLength` and `maxLength` of `schema` against `value`, at `at`. */
function bounds(schema: JsonObject, value: Json, at: string): void {
  const format = schema.format;
  if (typeof format === 'string' && typeof value === 'string') {
    const holds =
      format === 'uuid'
        ? /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(value)
        : format === 'date-time'
          ? value.length >= 20 && value[10] === 'T'
          : true;
    if (!holds) {
      throw new Error(`${at}: ${value} is no text of the format \`${format}\``);
    }
  }
  const least = schema.minimum;
  const most = schema.maximum;
  if (
    typeof value === 'number' &&
    ((typeof least === 'number' && value < least) || (typeof most === 'number' && value > most))
  ) {
    throw new Error(`${at}: ${value} is out of its bounds`);
  }
  const shortest = schema.minLength;
  const longest = schema.maxLength;
  if (typeof value === 'string') {
    const length = [...value].length;
    if (
      (typeof shortest === 'number' && length < shortest) ||
      (typeof longest === 'number' && length > longest)
    ) {
      throw new Error(`${at}: a text of ${length} characters is out of its bounds`);
    }
  }
}

/** Checks the `properties`, the `required` and the `additionalProperties` of `schema` against `value`, where it is an object, at `at`. */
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
  for (const [name, field] of Object.entries(fields)) {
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
