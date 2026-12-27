// The stand-in for the shell in a window test (TEST-03): it answers the bridge's commands with
// what a test gives it, records what the window sent, and sends the shell's messages. It refuses
// a command that the window's grants don't name, as the shell does (SHELL-004), and the test then
// fails as the stand-in goes, as it does where a test gave the command `picture` an answer that
// the copy of the contract doesn't document (TEST-04, `picture_answers.ts`), or a read of a list a
// page that it can't get (`reply_checks.ts`).

import { readFileSync } from 'node:fs';
import { clearMocks, mockIPC } from '@tauri-apps/api/mocks';
import { waitFor } from '@testing-library/dom';
import { afterEach } from 'vitest';
import type { Frame, OperationName } from '../../src/contract';
import type { SendFailure, SessionRead } from '../../src/shell';
import { undrawTheWindow } from './composition';
import { checkFrame } from './contract';
import { deferred, testPage } from './page';
import { checkPicture, undocumentedPictures } from './picture_answers';
import { checkReply, checkSession, impossiblePages, pageAsked } from './reply_checks';

/** A command that the window sent. */
interface Sent {
  /** The command's name, without its area's prefix, `plugin:<area>|`. */
  readonly command: string;
  readonly input: unknown;
}

/** What answers a command: a function of the command's input that gives the answer, or a promise of it. */
type Answer = (input: unknown) => unknown;

/**
 * The trace ID of a refusal that the stand-in gives, and of a frame of the stream's own that a test
 * gives, as the stand-in API's `TRACE_ID`.
 */
export const TRACE_ID = '4bf92f3577b34da6a3ce929d0e0e4736';

/**
 * The failure of a request that the API refused with `request.internal_error`, as the bridge's
 * `send` gives it, of the trace ID {@link TRACE_ID}: a refusal that the copy of the contract
 * documents for `POST /v1/sessions`, among other operations.
 */
export const REFUSED: Extract<SendFailure, { kind: 'refusal' }> = {
  kind: 'refusal',
  status: 500,
  code: 'request.internal_error',
  trace_id: TRACE_ID,
};

/**
 * What the stand-in gives the window for a request of an operation, in an API's place: a success,
 * with the status and the body that the copy of the contract documents for the operation, a
 * refusal of a status and a code that the copy documents for it, with the wait and the field
 * errors that the test gives it, where the copy documents them for that answer, as `checkRefusal`
 * in `contract.ts` says, or a success or a refusal that it doesn't document, where a test of
 * TEST-04's exception says so, no answer, an answer that the copy doesn't document, a general refusal that an area
 * answered, by a code of a refusal that the copy documents for the operation (ARCH-05), or nothing
 * until the test gives the request its reply ({@link StandInShell.answerWaiting}).
 */
export type Reply =
  | {
      readonly kind: 'success';
      readonly status: number;
      readonly body: unknown;
      /** `false` where the copy need not document the answer: only a test of one of TEST-04's exceptions gives one, and says so. */
      readonly checked?: false;
    }
  | {
      readonly kind: 'refusal';
      readonly status: number;
      readonly code: string;
      readonly retry_after?: number;
      /** The field errors of a refusal of `request.invalid_fields`: each field's JSON Pointer and its code. */
      readonly errors?: readonly { readonly field: string; readonly code: string }[];
      /**
       * `false` where the copy need not document the refusal's status and code for the operation:
       * only a test of what the client does with an answer that the contract doesn't document,
       * TEST-04's exception, gives one, and says so.
       */
      readonly checked?: false;
    }
  | { readonly kind: 'no_answer' }
  | { readonly kind: 'undocumented' }
  | {
      readonly kind: 'answered';
      readonly code: string;
      /**
       * `false` where the copy need not document a refusal of `code` for the operation: only a
       * test of one of TEST-04's exceptions gives one, and says so.
       */
      readonly checked?: false;
    }
  | { readonly kind: 'waits' };

/** A request that waits for its reply. */
interface Waiting {
  readonly operation: string;
  readonly settle: (reply: Exclude<Reply, { kind: 'waits' }>) => void;
}

/**
 * What the stand-in gives the window when it asks for the session (STARTUP-008): the session as
 * the shell answers it, whose session, where it has one, the copy of the contract must document as
 * the answer of `GET /v1/users/me/sessions/current`, the failure `unread`, or nothing until the
 * test gives it ({@link StandInShell.answerSessionWaiting}).
 */
export type SessionReply = SessionRead | { readonly kind: 'unread' } | { readonly kind: 'waits' };

/** The window's grants, from the repository's root. */
const GRANTS = 'src-tauri/capabilities/main.json';

/** The members of the list `permissions` of {@link GRANTS}, read once. */
let grants: readonly string[] | null = null;

/** Each command that the window sent and that its grants don't name, since the stand-in was made. */
let ungranted: string[] = [];

/**
 * Whether the window's grants name `command`: a command `plugin:<plugin>|<name>`, each of small
 * letters and `_`, where the list `permissions` of {@link GRANTS} holds `<plugin>:allow-<name>` or
 * `core:<plugin>:allow-<name>`, with `-` for each `_` of `<name>`. Throws where `permissions` is no
 * list of texts, which the stand-in doesn't read.
 */
function granted(command: string): boolean {
  if (grants === null) {
    const settings: unknown = JSON.parse(readFileSync(GRANTS, 'utf8'));
    const listed: unknown = Reflect.get(Object(settings), 'permissions');
    if (!Array.isArray(listed) || listed.some((grant) => typeof grant !== 'string')) {
      throw new Error(`the stand-in reads ${GRANTS}'s \`permissions\` as a list of texts alone`);
    }
    grants = listed as string[];
  }
  const named = /^plugin:([a-z_]+)\|([a-z_]+)$/.exec(command);
  if (named === null) {
    return false;
  }
  const allow = `${named[1]}:allow-${named[2]?.replaceAll('_', '-')}`;
  return grants.includes(allow) || grants.includes(`core:${allow}`);
}

/** Tauri's mock of the way from the window's page to the shell, of which the stand-in reads the call of a command. */
interface Internals {
  invoke: (command: string, input?: unknown, options?: unknown) => Promise<unknown>;
}

/** The stand-in for the shell, which a test tells what to answer. */
export class StandInShell {
  /**
   * Each command that the window sent to the shell and the stand-in took, in the order in which it
   * sent them, but for those of Tauri's plugin of events, `plugin:event|…`, which Tauri's mock
   * answers itself ({@link stopped} holds the stops among them).
   */
  readonly sent: Sent[] = [];
  /**
   * The message of each `plugin:event|unlisten` that the window sent and the stand-in took, in the
   * order in which the window sent them: each stop of a listener of a message of the shell.
   */
  readonly stopped: string[] = [];
  private readonly answers = new Map<string, Answer>();
  private readonly replied = new Map<string, Reply[]>();
  private readonly waiting: Waiting[] = [];
  private sessionReplies: SessionReply[] = [];
  private readonly sessionsWaiting: ((reply: Exclude<SessionReply, { kind: 'waits' }>) => void)[] = [];
  /** The commands, by their whole names, that the stand-in refuses as the shell refuses one that fails. */
  private readonly refused = new Set<string>();
  /**
   * While the stand-in holds the answers of `plugin:event|listen` ({@link holdListens}), what gives
   * the window each of those that it holds, in the order in which the window sent them, and `null`
   * while it gives them at once.
   */
  private heldListens: (() => void)[] | null = null;
  /** What answers a command that the window is granted, and sends the shell's messages. */
  private readonly passOn: Internals['invoke'];

  constructor() {
    mockIPC(
      (name, input) => {
        const command = name.replace(/^plugin:[a-z_]+\|/, '');
        this.sent.push({ command, input });
        const answer = this.answers.get(command);
        if (answer === undefined) {
          throw new Error(`the stand-in for the shell has no answer for ${name}`);
        }
        const given = answer(input);
        if (command === 'picture') {
          checkPicture(input, given);
        }
        return given;
      },
      { shouldMockEvents: true },
    );
    const internals = Reflect.get(window, '__TAURI_INTERNALS__') as Internals;
    const passOn = internals.invoke;
    this.passOn = passOn;
    ungranted = [];
    undocumentedPictures();
    internals.invoke = (command, input, options) => {
      if (!granted(command)) {
        ungranted.push(command);
        return Promise.reject(new Error(`the window's grants don't name ${command}`));
      }
      if (this.refused.has(command)) {
        return Promise.reject(new Error(`the stand-in refuses ${command}`));
      }
      if (command === 'plugin:event|unlisten') {
        this.stopped.push(String(Reflect.get(Object(input), 'event')));
      }
      const held = this.heldListens;
      if (command === 'plugin:event|listen' && held !== null) {
        const answer = passOn(command, input, options);
        const given = deferred<unknown>();
        held.push(() => given.resolve(answer));
        return given.promise;
      }
      return passOn(command, input, options);
    };
  }

  /**
   * Holds the answer that Tauri's mock gives at once to each `plugin:event|listen` that the window
   * sends from here on, until {@link releaseListens} gives it to the window.
   */
  holdListens(): void {
    this.heldListens ??= [];
  }

  /** Gives the window the answer of the oldest `plugin:event|listen` that the stand-in holds, and holds the others. */
  releaseOldestListen(): void {
    this.heldListens?.shift()?.();
  }

  /**
   * Gives the window the answer of each `plugin:event|listen` that the stand-in holds, in the order
   * in which the window sent them, and holds none from here on.
   */
  releaseListens(): void {
    const held = this.heldListens ?? [];
    this.heldListens = null;
    for (const given of held) {
      given();
    }
  }

  /**
   * Refuses `command`, by its whole name, such as `plugin:event|unlisten`, from here on, as the
   * shell refuses a command that fails.
   */
  refuse(command: string): void {
    this.refused.add(command);
  }

  /** Answers `command` with what `answer` gives, from here on. */
  answer(command: string, answer: Answer): void {
    this.answers.set(command, answer);
  }

  /**
   * Gives each request of `operation` that the window sends from here on the next of `replies`,
   * and each after the last the last. Each reply is checked here as `checkReply` in
   * `reply_checks.ts` says, which fails the test where the copy of the contract doesn't document an
   * answer that it checks (TEST-04).
   */
  replies(operation: OperationName, ...replies: Reply[]): void {
    for (const reply of replies) {
      checkReply(operation, reply);
    }
    this.replied.set(operation, [...replies]);
    this.answers.set('send', (input) => this.reply(input));
    this.answers.set('upload', (input) => this.reply(input));
  }

  /**
   * Gives the oldest request of `operation` that waits for its reply `reply`, checked as
   * {@link replies} checks one. Throws where no request of the operation waits.
   */
  answerWaiting(operation: OperationName, reply: Exclude<Reply, { kind: 'waits' }>): void {
    this.answerWaitingAt(
      operation,
      reply,
      this.waiting.findIndex((waiting) => waiting.operation === operation),
    );
  }

  /**
   * Gives the newest request of `operation` that waits for its reply `reply`, as
   * {@link answerWaiting} gives the oldest, so that a test can end a later request before an
   * earlier one. Throws where no request of the operation waits.
   */
  answerNewestWaiting(operation: OperationName, reply: Exclude<Reply, { kind: 'waits' }>): void {
    const at = this.waiting.reduce(
      (last, waiting, index) => (waiting.operation === operation ? index : last),
      -1,
    );
    this.answerWaitingAt(operation, reply, at);
  }

  /** Gives the request that waits at `at` of the waiting ones, of `operation`, `reply`, checked as {@link replies} checks one. */
  private answerWaitingAt(
    operation: OperationName,
    reply: Exclude<Reply, { kind: 'waits' }>,
    at: number,
  ): void {
    checkReply(operation, reply);
    const [waiting] = this.waiting.splice(at, at === -1 ? 0 : 1);
    if (waiting === undefined) {
      throw new Error(`no request of ${operation} waits for its reply`);
    }
    waiting.settle(reply);
  }

  /**
   * Gives each ask for the session from here on the next of `replies`, and each after the last the
   * last. The session of each is checked against the copy of the contract here (TEST-04).
   */
  sessions(...replies: SessionReply[]): void {
    for (const reply of replies) {
      checkSession(reply);
    }
    this.sessionReplies = [...replies];
    this.answers.set('session', () => this.answerSession());
  }

  /**
   * Gives the oldest ask for the session that waits `reply`, checked as {@link sessions} checks
   * one. Throws where no ask waits.
   */
  answerSessionWaiting(reply: Exclude<SessionReply, { kind: 'waits' }>): void {
    checkSession(reply);
    const settle = this.sessionsWaiting.shift();
    if (settle === undefined) {
      throw new Error('no ask for the session waits for its reply');
    }
    settle(reply);
  }

  /** What the bridge's `session` gets, from the replies that a test gave. */
  private answerSession(): Promise<unknown> {
    const replies = this.sessionReplies;
    const reply = replies.length > 1 ? replies.shift() : replies[0];
    if (reply === undefined) {
      return Promise.reject(new Error('the stand-in for the shell has no session to answer'));
    }
    if (reply.kind === 'waits') {
      const answer = deferred<unknown>();
      this.sessionsWaiting.push((given) => sessionSettled(given).then(answer.resolve, answer.reject));
      return answer.promise;
    }
    return sessionSettled(reply);
  }

  /** The requests of `operation` that the window sent, in the order in which it sent them. */
  requestsOf(operation: OperationName): unknown[] {
    return this.inputsOf('send')
      .map((input) => (input as { request: { operation: string } }).request)
      .filter((request) => request.operation === operation);
  }

  /** What the bridge's `send` gets for `input`, a request of the window, from the replies that a test gave. */
  private reply(input: unknown): Promise<unknown> {
    const operation = (input as { request: { operation: string } }).request.operation;
    const replies = this.replied.get(operation);
    const reply = replies && replies.length > 1 ? replies.shift() : replies?.[0];
    if (reply === undefined) {
      return Promise.reject(new Error(`the stand-in for the shell has no reply for ${operation}`));
    }
    const check = pageAsked(input);
    if (reply.kind === 'waits') {
      const answer = deferred<unknown>();
      this.waiting.push({
        operation,
        settle: (given) => {
          check(given);
          settled(operation, given).then(answer.resolve, answer.reject);
        },
      });
      return answer.promise;
    }
    check(reply);
    return settled(operation, reply);
  }

  /** Sends the window a message, as the shell does unasked. */
  async send(message: string, payload: unknown): Promise<void> {
    await this.passOn('plugin:event|emit', { event: message, payload });
  }

  /**
   * Gives the window `frame`, as the shell gives it a frame of the stream, which is checked
   * against the copy's event catalog here, so that the test fails where the catalog holds no such
   * frame (TEST-04).
   */
  async frame(frame: Frame): Promise<void> {
    checkFrame(frame as unknown as Parameters<typeof checkFrame>[0]);
    await this.send('frame', frame);
  }

  /** The inputs of each `command` that the window sent. */
  inputsOf(command: string): unknown[] {
    return this.sent.filter((sent) => sent.command === command).map((sent) => sent.input);
  }

  /** Waits until the window has sent `command` `times` times. */
  async sentTimes(command: string, times: number): Promise<void> {
    await waitFor(() => {
      if (this.inputsOf(command).length < times) {
        throw new Error(`the window sent ${command} fewer than ${times} times`);
      }
    });
  }
}

/** What the bridge's `session` gets of `reply`: the session, or the failure `unread`. */
function sessionSettled(reply: Exclude<SessionReply, { kind: 'waits' }>): Promise<unknown> {
  return reply.kind === 'unread' ? Promise.reject({ kind: 'unread' }) : Promise.resolve(reply);
}

/** What the bridge's `send` gets of `reply` to a request of `operation`: an answer, or a failure (ARCH-05). */
function settled(operation: string, reply: Exclude<Reply, { kind: 'waits' }>): Promise<unknown> {
  if (reply.kind === 'success') {
    return Promise.resolve({ operation, status: reply.status, body: reply.body });
  }
  return Promise.reject(failure(reply));
}

/** The failure that the bridge's `send` rejects with for `reply`, which is no success. */
function failure(reply: Exclude<Reply, { kind: 'waits' | 'success' }>): SendFailure {
  switch (reply.kind) {
    case 'refusal':
      return {
        kind: 'refusal',
        status: reply.status,
        code: reply.code,
        trace_id: TRACE_ID,
        ...(reply.retry_after === undefined ? {} : { retry_after: reply.retry_after }),
        ...(reply.errors === undefined ? {} : { errors: reply.errors }),
      };
    case 'no_answer':
      return { kind: 'no_answer' };
    case 'undocumented':
      return { kind: 'undocumented' };
    case 'answered':
      return { kind: 'answered', code: reply.code };
  }
}

/** The window's code, started on a stand-in for the shell, in a page of the test's own. */
interface Started {
  readonly shell: StandInShell;
  /** The page whose uncaught errors are the test's own. */
  readonly page: Window;
  /** The element that the window's code draws in. */
  readonly root: HTMLElement;
}

/** A stand-in for the shell that takes each line of the log. */
export function shellTakingLines(): StandInShell {
  const shell = new StandInShell();
  shell.answer('log', () => null);
  return shell;
}

/**
 * Starts the window's code, `start`, in a page of the test's own, on a stand-in for the shell
 * that takes each line of the log.
 */
export function startOnStandIn(start: (page: Window, root: HTMLElement) => void): Started {
  const shell = shellTakingLines();
  const { page, root } = testPage();
  start(page, root);
  return { shell, page, root };
}

/**
 * Takes the stand-in away, as each test ends, by the `afterEach` below, once it has taken away the
 * window that the test started on it (`undrawTheWindow`). Throws where the window sent a command
 * that its grants don't name, where a test gave the command `picture` an answer that the copy of the
 * contract doesn't document ({@link checkPicture}), and where it gave a read of a list a page that
 * the read can't get ({@link pageAsked}), of the first two since the stand-in was made, and of a page
 * since the last stand-in was taken away.
 */
export function removeStandInShell(): void {
  undrawTheWindow();
  clearMocks();
  const sent = ungranted;
  const pictures = undocumentedPictures();
  const pages = impossiblePages();
  ungranted = [];
  if (sent.length > 0) {
    throw new Error(`the window sent what ${GRANTS} doesn't grant it: ${sent.join(', ')}`);
  }
  if (pictures.length > 0) {
    throw new Error(`the stand-in answered \`picture\` as the copy doesn't document: ${pictures.join('; ')}`);
  }
  if (pages.length > 0) {
    throw new Error(`the stand-in gave a read a page that it can't get: ${pages.join('; ')}`);
  }
}

// Vitest runs the `afterEach` that was set last first, so the one of `tests/window/draw.ts`, which
// imports this file, has taken away what the test drew before this one runs.
afterEach(removeStandInShell);
