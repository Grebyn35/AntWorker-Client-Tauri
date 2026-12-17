// What the window tests of the sign-in share: the sign-in, Verify your email, Set up authenticator,
// Accept terms and Confirm it's you drawn as the window's composition file shows them, beside the
// region of the toasts, on a stand-in for the shell, the operations that they send and the answers
// of the API that they take, the lines and the controls of the screens that tests of more than one
// file read, how a person fills the sign-in's form in, types into six code boxes, and types into a
// field and then presses a button, and a copy and a cut of a selection of the page, also in the
// turn in which the page draws what the selection holds.

import { createEvent, fireEvent, screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import { answerWith, Toasts } from '../../src/shell';
import {
  AcceptTerms,
  ConfirmItsYou,
  proveWhoYouAre,
  SetUpAuthenticator,
  SignIn,
  VerifyEmail,
} from '../../src/sign_in';
import { useCapabilities, useSession } from '../../src/startup';
import { type Reply, type SessionReply, shellTakingLines, TRACE_ID } from './shell';
import {
  aSession,
  Next,
  owingTheProof,
  owingTheSetup,
  owingTheTerms,
  read,
  signedIn,
  startedOn,
  TERMS_URL,
  TERMS_VERSION,
  withTerms,
} from './start';

// A request that the API refuses for a fresh proof waits for Confirm it's you, as the window's
// composition file has it (SIGN_IN-032).
answerWith({ reauthentication: proveWhoYouAre });

/** A person at the page, as `userEvent` or `personWithClock` gives one. */
type Person = ReturnType<typeof userEvent.setup> | typeof userEvent;

/** The email address and the password that a test types. */
export const EMAIL = 'owner@example.com';
export const PASSWORD = 'correct horse';

/** The challenge of a sign-in that waits for its second factor. */
export const CHALLENGE = 'k3cTmL9pQ2wX7vB1nR5sY8dF4hJ6gA0z';

/** The answer of 201 that gives the session of {@link aSession}, as the shell gives the window a `SessionResponse`, which holds no token. */
export const created: Reply = { kind: 'success', status: 201, body: aSession };

/** The answer of 200 to `POST /v1/sessions` that gives {@link CHALLENGE}. */
export const challenged: Reply = {
  kind: 'success',
  status: 200,
  body: { challenge: CHALLENGE, expires_at: '2026-12-11T10:05:00Z' },
};

/** A refusal that the stand-in gives. */
type Refusal = Extract<Reply, { kind: 'refusal' }>;

/** A refusal of `status` and `code`, whose trace ID is the stand-in's `TRACE_ID`. */
export const refusal = (status: number, code: string, more: Partial<Refusal> = {}): Refusal => ({
  kind: 'refusal',
  status,
  code,
  ...more,
});

/**
 * A refusal of 503 of `request.unavailable`, a code other than `request.rate_limited`, which holds
 * a `Retry-After` of 720 seconds, as a test of a button's wait gives it: the stand-in checks that
 * the copy documents it for the operation that it answers.
 */
export const UNAVAILABLE = refusal(503, 'request.unavailable', { retry_after: 720 });

/** The first 6 characters of the stand-in's trace ID, as a toast quotes them. */
export const REFERENCE = TRACE_ID.slice(0, 6);

/** The line under the heading that Sign in shows after a session that ended. */
export const SIGNED_OUT = 'You were signed out on this device. Sign in again to carry on.';

/**
 * The link `Sign out` of Verify your email, Set up authenticator and Accept terms, and the
 * operation that it sends.
 */
export const signOutLink = () => screen.getByRole('link', { name: 'Sign out' });
export const SIGN_OUT = 'DELETE /v1/users/me/sessions/current';

/**
 * What the start draws once it has read, as the window's composition file draws it: Sign in, while
 * the window holds no session or one that ended, Verify your email, while it holds one whose
 * account owes the proof of the address that it names and the capabilities have `email` on, and
 * otherwise Set up authenticator, with Accept terms where the account owes their acceptance and
 * neither the proof nor the setup while the capabilities name terms, beside what `Next` shows of
 * the session.
 */
function Screens() {
  const held = useSession();
  const { features, terms_of_service: terms } = useCapabilities();
  if (held.kind !== 'signed_in') {
    return <SignIn />;
  }
  const { email_to_verify: email, email_verification_required: owed } = held.session;
  if (owed && email !== null && features.email) {
    return <VerifyEmail email={email} />;
  }
  const setup = held.session.second_factor_setup_required;
  const acceptance = held.session.terms_acceptance_due && !owed && !setup && terms !== null;
  return (
    <>
      <SetUpAuthenticator owed={setup && !owed} next={acceptance ? <AcceptTerms /> : null} />
      <Next />
    </>
  );
}

/**
 * Draws the start, with the screens and Confirm it's you once it has read, and the region of the
 * toasts, on a stand-in for the shell that answers each read of the capabilities with the next of
 * `reads`, and each ask for the session with the next of `sessions`.
 */
function screensShown(sessions: SessionReply[], reads: Reply[] = [read()]) {
  return startedOn(
    shellTakingLines(),
    reads,
    sessions,
    <>
      <Screens />
      <ConfirmItsYou />
      <Toasts />
    </>,
  );
}

/**
 * Draws the start as `screensShown` does, where the ask for the session answers `session`, and
 * waits until the sign-in shows.
 */
export async function signInShown(session: SessionReply = { kind: 'none' }) {
  const drawn = screensShown([session]);
  await screen.findByRole('heading', { name: 'Sign in' });
  return drawn;
}

/**
 * Draws the start as `screensShown` does, whose asks for the session answer `sessions`, the first
 * of whose accounts owes the proof of `owner@example.com`, and waits until Verify your email shows.
 */
export async function verifyShown(sessions: SessionReply[] = [owingTheProof]) {
  const drawn = screensShown(sessions);
  await screen.findByRole('heading', { name: 'Verify your email' });
  return drawn;
}

/** The operation that starts a setup of an authenticator app, and the one that turns the app on. */
export const START_SETUP = 'POST /v1/users/me/second-factors/totp/setup';
export const TURN_ON = 'POST /v1/users/me/second-factors/totp/setup/confirm';

/** The secret of the setup that {@link setupStarted} gives, and the `otpauth://` URI that holds it. */
export const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
export const SETUP_URI = `otpauth://totp/Workspace:owner%40example.com?secret=${SECRET}&issuer=Workspace`;

/** The answer of 200 to the start of a setup, of {@link SECRET}. */
export const setupStarted: Extract<Reply, { kind: 'success' }> = {
  kind: 'success',
  status: 200,
  body: { secret: SECRET, uri: SETUP_URI, expires_at: '2026-12-11T10:15:00Z' },
};

/** The line of the setup to scan, which shows once the start has answered. */
export const SCAN_LINE =
  'Sign-in here needs an authenticator app. Scan the code with your app, then enter the 6-digit code it shows.';

/** The heading of the recovery codes, which show once the app is turned on. */
export const SAVE = 'Save your recovery codes';

/** The line of a setup that ran out. */
export const RAN_OUT = 'This setup has run out: one lasts 15 minutes. Start again to get a new code to scan.';

/**
 * Draws the start as `screensShown` does, whose asks for the session answer `sessions`, the first
 * of whose accounts owes the setup of an authenticator app, and whose starts of a setup answer
 * `starts`, and waits until Set up authenticator shows.
 */
export async function setupShown(starts: Reply[], sessions: SessionReply[] = [owingTheSetup]) {
  const drawn = screensShown(sessions);
  drawn.shell.replies(START_SETUP, ...starts);
  await screen.findByRole('heading', { name: 'Set up two-step verification' });
  return drawn;
}

export const READ_TERMS = 'GET /v1/users/me/terms';
export const ACCEPT_TERMS = 'POST /v1/users/me/terms/accept';

/** The line of the terms of {@link TERMS_VERSION}, of the board's state "New version to accept". */
export const TERMS_LINE = `The Terms of Service have changed. Version ${TERMS_VERSION} is now in force. Read them, then accept to carry on.`;

/** Accept terms' button, which accepts the terms, and its link, which opens them. */
export const acceptButton = () => screen.getByRole('button', { name: 'Accept and continue' });
export const readLink = () => screen.getByRole('link', { name: 'Read the Terms of Service' });

/** The answer of 200 to the read of the terms, of `version`, which the account accepted at `accepted`. */
export const termsRead = (version = TERMS_VERSION, accepted: string | null = null): Reply => ({
  kind: 'success',
  status: 200,
  body: { version, url: TERMS_URL, accepted_at: accepted },
});

/**
 * Draws the start as `screensShown` does, whose reads of the capabilities answer {@link withTerms},
 * whose asks for the session answer `sessions`, the first of whose accounts owes the acceptance of
 * the terms, and whose reads of the terms answer `reads`, and waits until Accept terms shows.
 */
export async function termsShown(reads: Reply[] = [termsRead()], sessions: SessionReply[] = [owingTheTerms]) {
  const drawn = screensShown(sessions, [read(withTerms)]);
  drawn.shell.replies(READ_TERMS, ...reads);
  await screen.findByRole('heading', { name: 'Updated terms' });
  return drawn;
}

/**
 * Draws the start as `screensShown` does, where the ask for the session answers {@link signedIn},
 * and waits until what shows of a session whose account owes nothing shows.
 */
export async function signedInShown() {
  const drawn = screensShown([signedIn]);
  await screen.findByText(`Signed in as ${aSession.user_id}`);
  return drawn;
}

/** Whether the page canceled a copy and a cut of a selection, as {@link copyAndCut} gives them. */
export interface Canceled {
  readonly copy: boolean;
  readonly cut: boolean;
}

/**
 * Has the document's selection hold `selected` alone, fires a copy and then a cut at the element
 * where `selected` starts, and empties the selection. Gives whether each was canceled.
 */
export function copyAndCut(selected: Range): Canceled {
  const selection = document.getSelection();
  if (selection === null) {
    throw new Error('the document has a selection');
  }
  selection.removeAllRanges();
  selection.addRange(selected);
  const start = selected.startContainer;
  const at = start instanceof Element ? start : start.parentElement;
  if (at === null) {
    throw new Error('a selection of the page starts in an element');
  }
  const copy = createEvent.copy(at);
  fireEvent(at, copy);
  const cut = createEvent.cut(at);
  fireEvent(at, cut);
  selection.removeAllRanges();
  return { copy: copy.defaultPrevented, cut: cut.defaultPrevented };
}

/**
 * Calls `show`, which has the page draw what `drawn` finds, and copies and cuts a selection of what
 * `drawn` finds, as {@link copyAndCut} does, at the first change of the page after which it finds
 * an element, which an observer of the page's changes hears in the turn of the event loop in which
 * React drew it: before a passive effect of that drawing that React runs in a later turn. Gives
 * whether each was canceled.
 */
export async function copyAndCutAsDrawn(drawn: () => Element | null, show: () => void): Promise<Canceled> {
  let canceled: Canceled | null = null;
  const changes = new MutationObserver(() => {
    const element = drawn();
    if (canceled === null && element !== null) {
      canceled = copyAndCut(rangeOf(element));
    }
  });
  changes.observe(document.body, { childList: true, subtree: true });
  try {
    show();
    return await waitFor(() => {
      if (canceled === null) {
        throw new Error('the page drew nothing that the test finds');
      }
      return canceled;
    });
  } finally {
    changes.disconnect();
  }
}

/** A range of the page that holds what `node` holds, or `node` itself where `whole` is given. */
export function rangeOf(node: Node, whole?: 'whole'): Range {
  const range = document.createRange();
  if (whole === undefined) {
    range.selectNodeContents(node);
  } else {
    range.selectNode(node);
  }
  return range;
}

/**
 * Types seven characters into the input of six code boxes that `boxes` gives, and fails unless the
 * input holds the first six, each of which a box shows, and no box shows the seventh.
 */
export async function expectSixBoxes(boxes: () => HTMLInputElement): Promise<void> {
  await userEvent.type(boxes(), '1234567');

  expect(boxes().value).toBe('123456');
  for (const typed of ['1', '2', '3', '4', '5', '6']) {
    expect(screen.getByText(typed)).toBeDefined();
  }
  expect(screen.queryByText('7')).toBeNull();
}

/**
 * Types `typed` into `field`, and presses the button that `button` gives, which takes focus from
 * the field: a test that then reads where focus goes reads a move of it.
 */
export async function typeAndPress(
  field: HTMLInputElement,
  typed: string,
  button: () => HTMLElement,
): Promise<void> {
  await userEvent.type(field, typed);
  await userEvent.click(button());
}

/** The field of the email address. */
export function emailField(): HTMLInputElement {
  return field('Email');
}

/** The field of the password, which is no textbox while it hides the password. */
export function passwordField(): HTMLInputElement {
  return field('Password');
}

/** The input that the label `name` names. */
function field(name: string): HTMLInputElement {
  const input = screen.getByLabelText(name, { selector: 'input' });
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`${name} names no input`);
  }
  return input;
}

/** Types {@link EMAIL} and {@link PASSWORD}, or `password`, into the form's fields as `person`, and presses `Sign in`. */
export async function signInAs(person: Person, password = PASSWORD): Promise<void> {
  await person.clear(emailField());
  await person.type(emailField(), EMAIL);
  await person.type(passwordField(), password);
  await person.click(screen.getByRole('button', { name: 'Sign in' }));
}

/**
 * Signs in as {@link signInAs} does, on a stand-in that answers the start's ask for the session with
 * `session` and the sign-in with a challenge, and waits for the two-step code.
 */
export async function twoStepShown(person: Person, session: SessionReply = { kind: 'none' }) {
  const drawn = await signInShown(session);
  drawn.shell.replies('POST /v1/sessions', challenged);
  await signInAs(person);
  await screen.findByRole('heading', { name: 'Two-step verification' });
  return drawn;
}
