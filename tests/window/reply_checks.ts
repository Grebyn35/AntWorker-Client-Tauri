// What the stand-in for the shell checks of a reply that a window test gives it, against the copy of
// the contract (TEST-04): that the copy documents the answer for the operation, and that a page of
// the person's workspaces, of their own files, invitations or sessions, or of a workspace's members, files or
// invitations, is one that the request it answers can get.

import { checkAnswered, checkEtag, checkRefusal, checkSuccess } from './contract';
import type { Reply, SessionReply } from './shell';
import { FILES, LIST, MEMBERS } from './workspaces';

/** The operations whose pages {@link pageAsked} checks. */
const LISTS: ReadonlySet<string> = new Set([
  LIST,
  MEMBERS,
  FILES,
  'GET /v1/workspaces/{workspace_id}/invitations',
  'GET /v1/users/me/files',
  'GET /v1/users/me/invitations',
  'GET /v1/users/me/sessions',
]);

/** The body that `checkSuccess` takes. */
type Body = Parameters<typeof checkSuccess>[2];

/**
 * Throws where `reply` is a success, a refusal or a general refusal that an area answered that the
 * copy of the contract doesn't document for `operation` (TEST-04). A reply of another kind, and one
 * that holds `checked: false`, which a test of one of TEST-04's exceptions gives, is checked of
 * nothing.
 */
export function checkReply(operation: string, reply: Reply): void {
  if (reply.kind === 'success' && reply.checked !== false) {
    checkSuccess(operation, reply.status, reply.body as Body);
    if (reply.etag !== undefined) {
      checkEtag(operation, reply.status);
    }
  } else if (reply.kind === 'refusal' && reply.checked !== false) {
    checkRefusal(operation, reply.status, reply.code, {
      ...(reply.retry_after === undefined ? {} : { retry_after: reply.retry_after }),
      ...(reply.errors === undefined ? {} : { errors: reply.errors }),
    });
  } else if (reply.kind === 'answered' && reply.checked !== false) {
    checkAnswered(operation, reply.code);
  }
}

/**
 * Throws where `reply` holds a session that the copy of the contract doesn't document as the answer
 * of `GET /v1/users/me/sessions/current` (TEST-04).
 */
export function checkSession(reply: SessionReply): void {
  if (reply.kind === 'signed_in') {
    checkSuccess('GET /v1/users/me/sessions/current', 200, reply.session as unknown as Body);
  }
}

/** An item of a page of one of the lists, as far as {@link pageAsked} reads it. */
interface Item {
  readonly name?: string;
  /** The name of the workspace that an invitation of the person's own is to. */
  readonly workspace_name?: string;
  /** The name that the device of a session gave, or `null` where it gave none. */
  readonly device_name?: string | null;
  readonly email?: string;
  readonly role?: string;
  /** When the person joined a workspace, or when a member did. */
  readonly joined_at?: string;
  /** When a file was uploaded, an invitation of a workspace was created, or a session began. */
  readonly created_at?: string;
  /** The workspace of a file, or of an invitation. */
  readonly workspace_id?: string;
}

/** The time by which the list of `item` is ordered: when it was joined, or, of a file, uploaded, of an invitation of a workspace, created, or, of a session, begun. An invitation of the person's own holds none. */
function timeOf({ joined_at, created_at }: Item): string | undefined {
  return joined_at ?? created_at;
}

/** A page of one of the lists. */
interface Page {
  readonly items: readonly Item[];
  readonly next_cursor: string | null;
}

/** A request of a page, as the window sends it to the shell. */
interface Asked {
  readonly operation: string;
  readonly path?: { readonly workspace_id?: string };
  readonly query?: {
    readonly limit?: number;
    readonly cursor?: string;
    readonly search?: string;
    readonly role?: string;
  };
}

/** Why each page that a test gave, since the last call of {@link impossiblePages}, is one that its request can't get. */
let impossible: string[] = [];

/** The time of the last item of the page before ({@link timeOf}), of each cursor that a page gave, by what was asked and the cursor. */
let pagesBefore = new Map<string, string>();

/** Gives why each page that a test gave since the last call is one that its request can't get ({@link pageAsked}), and forgets the pages. */
export function impossiblePages(): string[] {
  const each = impossible;
  impossible = [];
  pagesBefore = new Map();
  return each;
}

/**
 * Whether the time `one` is after the time `other`, each a `date-time` as `checkFormat` in
 * `formats.ts` takes it, to the last digit of its seconds, a leap second's too.
 */
function isAfter(one: string, other: string): boolean {
  const [first, second] = [one, other].map((time) => {
    const [, minute = '', seconds = '', offset = ''] =
      /^(.*:)([\d.]+)([^\d.].*)$/.exec(time.toUpperCase()) ?? [];
    const [whole = '', digits = ''] = seconds.split('.');
    return { whole: Date.parse(`${minute}00${offset}`) / 1_000 + Number(whole), digits };
  }) as [{ whole: number; digits: string }, { whole: number; digits: string }];
  if (first.whole !== second.whole) {
    return first.whole > second.whole;
  }
  const length = Math.max(first.digits.length, second.digits.length);
  return first.digits.padEnd(length, '0') > second.digits.padEnd(length, '0');
}

/**
 * Gives what takes the reply to `input`, a request that the window sends now, and checks a page of
 * the person's workspaces, of their own files, invitations or sessions, or of a workspace's members, files or
 * invitations, in it against what the copy says of the reads' order, "the latest joined first", of files "the latest
 * uploaded first", of a workspace's invitations "the latest created first" and of sessions "the latest started
 * first", and of their parameters. A page is one that the request
 * can't get where:
 *
 * - it holds more than the request's `limit`;
 * - it holds an item whose name, that of a session's device and of an invitation's workspace among them, and whose email where it has one,
 *   doesn't contain the request's `search`, ignoring case, or whose role isn't the request's `role`;
 * - it holds a file, or an invitation, of another workspace than the one that the request's path names;
 * - an item joined, was uploaded, was created, or began, after the one above it, or after the last of the page whose `next_cursor` the
 *   request names, as the test had given that page when the window sent the request.
 *
 * The window takes the page as it is, and the reason waits for {@link impossiblePages}, of which
 * `removeStandInShell` throws.
 */
export function pageAsked(input: unknown): (reply: Reply) => void {
  const { operation, path, query = {} } = (input as { request: Asked }).request;
  if (!LISTS.has(operation)) {
    return () => undefined;
  }
  const { limit = 50, cursor, search, role } = query;
  const asked = `${operation} ${JSON.stringify({ path, search, role })}`;
  const before = cursor === undefined ? undefined : pagesBefore.get(`${asked} ${cursor}`);
  return (reply) => {
    if (reply.kind !== 'success') {
      return;
    }
    const { items, next_cursor: next } = reply.body as Page;
    const words = search?.toLowerCase() ?? '';
    const wrong = (why: string) => impossible.push(`${asked}: ${why}`);
    if (items.length > limit) {
      wrong(`${items.length} items, more than ${limit}`);
    }
    items.forEach((item, index) => {
      const { email = '', role: its, workspace_id: of } = item;
      const name = item.name ?? item.workspace_name ?? item.device_name ?? email;
      const whose = path?.workspace_id?.toLowerCase();
      if (whose !== undefined && of !== undefined && of.toLowerCase() !== whose) {
        wrong(`${name} is of another workspace`);
      }
      if (!name.toLowerCase().includes(words) && !email.toLowerCase().includes(words)) {
        wrong(`${name} doesn't contain the search`);
      }
      if (role !== undefined && its !== role) {
        wrong(`${name} has another role`);
      }
      const [time, above] = [timeOf(item), index === 0 ? before : timeOf(items[index - 1] as Item)];
      if (time !== undefined && above !== undefined && isAfter(time, above)) {
        wrong(`${name} came after the one above`);
      }
    });
    const lastItem = items.at(-1);
    const last = lastItem === undefined ? before : timeOf(lastItem);
    if (next !== null && last !== undefined) {
      pagesBefore.set(`${asked} ${next}`, last);
    }
  };
}
