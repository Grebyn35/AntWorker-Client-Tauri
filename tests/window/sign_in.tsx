// What the window tests of the sign-in share: the sign-in, Verify your email, Set up authenticator,
// Accept terms and Confirm it's you drawn as the window's composition file shows them, beside the
// region of the toasts, on a stand-in for the shell, the operations that they send and the answers
// of the API that they take, the codes that a person types, the lines and the controls of the
// screens that tests of more than one file read, where the note of a failure and the still bars
// stand under a screen's heading, the test of a screen whose first request waits, how a person
// fills the sign-in's form in and types a code that the screen refuses, how the code boxes show a
// refused code, and how a person turns an authenticator app on, on these screens and in the window
// that the composition file starts. It gives `REFERENCE` and `NOTHING_CHANGED` of `reference.ts`,
// and what `typing.ts` holds but `codeBoxesOf`, too.

import { screen, waitFor } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { expect } from 'vitest';
import type { OperationName } from '../../src/contract';
import { ChangeEmail } from '../../src/profile';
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
import { SIGN_OUT } from './answers';
import { expectDisabled } from './controls';
import {
  barsOf,
  codeBoxesNamed,
  expectAccessible,
  expectRightUnder,
  expectStillBars,
  holderOf,
} from './page';
import { type Reply, type SessionReply, type StandInShell, shellTakingLines } from './shell';
import {
  Next,
  newSession,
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
import { emailField, passwordField, typeAndPress, verifyButton } from './typing';
import { startTheWindow } from './window';

export { SIGN_OUT } from './answers';
export { NOTHING_CHANGED, REFERENCE } from './reference';
export {
  boxesOf,
  emailField,
  expectSixBoxes,
  labeledInput,
  passwordField,
  passwordRow,
  typeAndPress,
  verifyButton,
} from './typing';

// A request that the API refuses for a fresh proof waits for Confirm it's you, as the window's
// composition file has it (SIGN_IN-032).
answerWith({ reauthentication: proveWhoYouAre });

/** A person at the page, as `userEvent` or `personWithClock` gives one. */
type Person = ReturnType<typeof userEvent.setup> | typeof userEvent;

/** The email address and the password that a test types. */
export const EMAIL = 'owner@example.com';
export const PASSWORD = 'correct horse';

/**
 * A code of six digits, of the form that the copy's `AppCode` and `VerificationCode` describe, and
 * a recovery code, of the form of its `RecoveryCode`.
 */
export const CODE = '421337';
export const RECOVERY = 'K7QM-3XDT-9RHV-N2PC-6WZB-4YF8';

/** The challenge of a sign-in that waits for its second factor. */
export const CHALLENGE = 'k3cTmL9pQ2wX7vB1nR5sY8dF4hJ6gA0z';

/** The answer of 201 that gives the session of {@link newSession}, as the shell gives the window a `SessionResponse`, which holds no token. */
export const created: Reply = { kind: 'success', status: 201, body: newSession };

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

/** The field errors that name `fields`, in their order, each with a code that no screen reads. */
const errorsOf = (fields: readonly string[]) => fields.map((field) => ({ field, code: 'invalid_format' }));

/** A refusal of `request.invalid_fields` whose field errors name `fields` ({@link errorsOf}). */
export const fieldErrors = (...fields: string[]): Refusal =>
  refusal(400, 'request.invalid_fields', { errors: errorsOf(fields) });

/**
 * A refusal of `request.rate_limited` with no `Retry-After`, whose field errors name `fields`
 * ({@link errorsOf}), which the copy doesn't document, as its `Problem` holds field errors
 * "present only for a validation failure": a test gives it, as TEST-04's exception allows, to show
 * that a screen reads the field errors of `request.invalid_fields` alone, and shows this refusal as
 * one of its own code.
 */
export const fieldErrorsOfAnotherCode = (...fields: string[]): Refusal => ({
  ...refusal(429, 'request.rate_limited'),
  errors: errorsOf(fields),
  checked: false,
});

/**
 * A refusal of 503 of `request.unavailable`, a code other than `request.rate_limited`, which holds
 * a `Retry-After` of 720 seconds, as a test of a button's wait gives it: the stand-in checks that
 * the copy documents it for the operation that it answers.
 */
export const UNAVAILABLE = refusal(503, 'request.unavailable', { retry_after: 720 });

/** The line under the heading that Sign in shows after a session that ended. */
export const SIGNED_OUT = 'You were signed out on this device. Sign in again to carry on.';

/**
 * The link `Sign out` of Verify your email, Set up authenticator and Accept terms, which sends
 * {@link SIGN_OUT} of `answers.ts`, which this file gives too.
 */
export const signOutLink = () => screen.getByRole('link', { name: 'Sign out' });

/** The answer of 204 to `SIGN_OUT`. */
export const signOutAnswered: Extract<Reply, { kind: 'success' }> = {
  kind: 'success',
  status: 204,
  body: null,
};

/**
 * What the start draws once it has read, as the window's composition file draws it: Sign in, while the
 * window holds no session or one that ended, and otherwise Set up authenticator, with Verify your email
 * where the account owes the proof of the address that it names and the capabilities have `email` on, and
 * Accept terms where it owes their acceptance and neither the proof nor the setup while the capabilities
 * name terms, beside what `Next` shows of the session but where Verify your email is given.
 */
function Screens() {
  const held = useSession();
  const { features, terms_of_service: terms } = useCapabilities();
  if (held.kind !== 'signed_in') {
    return <SignIn />;
  }
  const { email_to_verify: email, email_verification_required: owed } = held.session;
  const setup = held.session.second_factor_setup_required;
  const acceptance = held.session.terms_acceptance_due && !owed && !setup && terms !== null;
  const proof =
    owed && email !== null && features.email ? <VerifyEmail email={email} changeEmail={ChangeEmail} /> : null;
  return (
    <>
      <SetUpAuthenticator owed={setup && !owed} next={proof ?? (acceptance ? <AcceptTerms /> : null)} />
      {proof === null ? <Next /> : null}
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

/** The `otpauth://` URI of a setup of `secret`. */
const uriOf = (secret: string) =>
  `otpauth://totp/Workspace:owner%40example.com?secret=${secret}&issuer=Workspace`;

/** The secret of the setup that {@link setupStarted} gives, and the `otpauth://` URI that holds it. */
export const SECRET = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
export const SETUP_URI = uriOf(SECRET);

/** The answer of 200 to the start of a setup, of `secret`. */
export const setupOf = (secret: string): Extract<Reply, { kind: 'success' }> => ({
  kind: 'success',
  status: 200,
  body: { secret, uri: uriOf(secret), expires_at: '2026-12-11T10:15:00Z' },
});

/** The answer of 200 to the start of a setup, of {@link SECRET}. */
export const setupStarted = setupOf(SECRET);

/** The line of the setup to scan, which shows once the start has answered. */
export const SCAN_LINE =
  'Sign-in here needs an authenticator app. Scan the code with your app, then enter the 6-digit code it shows.';

/** The heading of the recovery codes, which show once the app is turned on. */
export const SAVE = 'Save your recovery codes';

/** The line of a setup that ran out. */
export const RAN_OUT = 'This setup has run out: one lasts 15 minutes. Start again to get a new code to scan.';

/**
 * Fails unless `line` stands right under Set up authenticator's heading, `Start again` right under
 * `line`, and `Sign out` right under `Start again`, as `expectRightUnder` reads each (SIGN_IN-041,
 * SIGN_IN-044).
 */
export function expectStartAgainInPlace(line: Element): void {
  expectRightUnder(line, screen.getByRole('heading', { name: 'Set up two-step verification' }));
  expectRightUnder(startAgainButton(), line);
  expectRightUnder(signOutLink(), startAgainButton());
}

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

/** Set up authenticator's code boxes, which their label names, its `Turn on`, and its `Start again`. */
export const setupCodeBoxes = () => codeBoxesNamed('Code from the app');
export const turnOnButton = () => screen.getByRole('button', { name: 'Turn on' });
export const startAgainButton = () => screen.getByRole('button', { name: 'Start again' });

/**
 * Draws the start as {@link setupShown} does, whose starts of a setup answer `starts`, and whose
 * asks for the session answer `sessions`, and waits until the setup to scan shows.
 */
export async function scanShown(starts: Reply[] = [setupStarted], sessions?: SessionReply[]) {
  const drawn = await setupShown(starts, sessions);
  await screen.findByText(SCAN_LINE);
  return drawn;
}

/**
 * Shows the setup to scan of {@link setupStarted}, as {@link scanShown} does, whose asks for the
 * session answer `sessions`, and whose `Turn on` answers `turnOn`, and types {@link CODE} into its
 * code boxes as `person`, and presses Enter, which sends `Turn on`.
 */
export async function turnOnSent(turnOn: Reply, sessions?: SessionReply[], person: Person = userEvent) {
  const drawn = await scanShown([setupStarted], sessions);
  drawn.shell.replies(TURN_ON, turnOn);
  await person.type(setupCodeBoxes(), `${CODE}{Enter}`);
  return drawn;
}

/**
 * Sends `Turn on` as {@link turnOnSent} does, as `person`, which the setup refuses as one that ran
 * out, and waits until the panel of a setup that ran out shows.
 */
export async function ranOutShown(person: Person = userEvent) {
  const drawn = await turnOnSent(refusal(422, 'auth.setup_expired'), undefined, person);
  await screen.findByText(RAN_OUT);
  return drawn;
}

/** The ten recovery codes of the board, which {@link turnedOn} gives. */
export const CODES = [
  '7K2M-9QXD-4T8R-HV3N-6WPC-1ZBY',
  'Q4NH-2VXT-8M6K-PD7R-3WZC-9YB5',
  'M8RT-5KXQ-1N4H-ZC6V-7PWD-2YB3',
  'X3VH-6NQK-9T2M-4RDP-8WZC-5YB7',
  'T9KQ-4MXH-7N2V-RD5P-1WZC-6YB8',
  'H5NV-8TQK-2M9X-PD3R-4WZC-7YB1',
  'K6XM-1HQT-5N8V-RD9P-2WZC-3YB4',
  'V2TH-7KQN-3M6X-PD8R-5WZC-9YB6',
  'N4QK-9XHT-6M1V-RD2P-7WZC-8YB5',
  'R8HX-3TQM-4N7K-PD6V-9WZC-1YB2',
];

/** The answer of 200 to `Turn on`, which gives {@link CODES}. */
export const turnedOn: Extract<Reply, { kind: 'success' }> = {
  kind: 'success',
  status: 200,
  body: { recovery_codes: CODES },
};

/** The button of the recovery codes that moves on. */
export const savedButton = () => screen.getByRole('button', { name: 'I have saved them' });

/**
 * Starts the window's composition file on `shell`, as `startTheWindow` does, where the first session
 * that `shell` gives owes the setup of a second factor, types {@link CODE} into the setup's code
 * boxes once they show, and presses Enter, which the start of the setup and `Turn on` answer with
 * {@link setupStarted} and {@link turnedOn}, and waits until the recovery codes show.
 */
export async function codesShownInTheWindow(shell: StandInShell): Promise<void> {
  shell.replies(START_SETUP, setupStarted);
  shell.replies(TURN_ON, turnedOn);

  await startTheWindow();
  await userEvent.type(await waitFor(setupCodeBoxes), `${CODE}{Enter}`);
  await screen.findByRole('heading', { name: SAVE });
}

export const READ_TERMS = 'GET /v1/users/me/terms';
export const ACCEPT_TERMS = 'POST /v1/users/me/terms/accept';

/** The line of the terms of {@link TERMS_VERSION}, of the board's state "New version to accept". */
export const TERMS_LINE = `The Terms of Service have changed. Version ${TERMS_VERSION} is now in force. Read them, then accept to carry on.`;

/** Accept terms' button, which accepts the terms, and its link, which opens them. */
export const acceptButton = () => screen.getByRole('button', { name: 'Accept and continue' });
export const readLink = () => screen.getByRole('link', { name: 'Read the Terms of Service' });

/**
 * The answer of 200 that gives the terms of `version`, which the account accepted at `accepted`, as
 * a read of the terms and an acceptance of them answer it.
 */
export const termsRead = (
  version = TERMS_VERSION,
  accepted: string | null = null,
): Extract<Reply, { kind: 'success' }> => ({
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
 * Draws the start as {@link termsShown} does, whose reads of the terms answer `reads`, and whose
 * asks for the session answer `sessions`, and waits until the line of the terms of
 * {@link TERMS_VERSION} shows ({@link TERMS_LINE}).
 */
export async function termsLineShown(reads?: Reply[], sessions?: SessionReply[]) {
  const drawn = await termsShown(reads, sessions);
  await screen.findByText(TERMS_LINE);
  return drawn;
}

/**
 * Fails unless the note of a failure, what holds its alert and its `Try again`, stands right under
 * the heading `heading`, with `Sign out` right under the note, as `expectRightUnder` reads each
 * (SIGN_IN-043, SIGN_IN-053).
 */
export function expectNoteInPlace(heading: string): void {
  const note = holderOf(screen.getByRole('alert'), screen.getByRole('button', { name: 'Try again' }));
  expectRightUnder(note, screen.getByRole('heading', { name: heading }));
  expectRightUnder(signOutLink(), note);
}

/**
 * Fails unless the still bars, what holds each of them ({@link barsOf}), stand right under the
 * heading `heading`, with `Sign out` right under them, as `expectRightUnder` reads each
 * (SIGN_IN-033, SIGN_IN-043, SIGN_IN-047, SIGN_IN-053).
 */
export function expectBarsInPlace(heading: string): void {
  const bars = barsOf(document.body);
  expectRightUnder(bars, screen.getByRole('heading', { name: heading }));
  expectRightUnder(signOutLink(), bars);
}

/**
 * Fails unless the screen that `drawn` drew, whose heading is `heading` and whose first request of
 * `operation` waits, sends it once, shows still bars in their place under the heading, as
 * {@link expectBarsInPlace} reads it, and no button, and its `Sign out` takes no press, which sends
 * no {@link SIGN_OUT}, and unless the page passes the accessibility check then (SIGN_IN-033,
 * SIGN_IN-047).
 */
export async function expectBarsWhileTheFirstRequestWaits(
  { shell, root }: { readonly shell: StandInShell; readonly root: HTMLElement },
  operation: OperationName,
  heading: string,
): Promise<void> {
  // The screen's effect sends the request, which can be a turn of the event loop after the heading shows.
  await waitFor(() => expect(shell.requestsOf(operation)).toEqual([{ operation }]));
  expectStillBars(root);
  expectBarsInPlace(heading);
  expect(screen.queryByRole('button')).toBeNull();
  expectDisabled(signOutLink(), true);
  await userEvent.click(signOutLink());
  expect(shell.requestsOf(SIGN_OUT)).toEqual([]);
  await expectAccessible(root);
}

/**
 * Fails unless the note of a read of the terms that failed stands in its place under Accept terms'
 * heading, as {@link expectNoteInPlace} reads it, and `Accept and continue` doesn't show
 * (SIGN_IN-053).
 */
export function expectTermsNoteInPlace(): void {
  expectNoteInPlace('Updated terms');
  expect(screen.queryByRole('button', { name: 'Accept and continue' })).toBeNull();
}

/**
 * Draws the start as `screensShown` does, where the ask for the session answers {@link signedIn},
 * and waits until what shows of a session whose account owes nothing shows.
 */
export async function signedInShown() {
  const drawn = screensShown([signedIn]);
  await screen.findByText(`Signed in as ${newSession.user_id}`);
  return drawn;
}

/**
 * Types {@link CODE} into the code boxes that `boxes` gives and presses `button`, `Verify` where
 * none is given, and fails unless the boxes show it refused with `line` ({@link expectCodeRefused}).
 */
export async function expectWrongCode(boxes: () => HTMLInputElement, line: string, button = verifyButton) {
  await typeAndPress(boxes(), CODE, button);
  await expectCodeRefused(boxes, line);
}

/**
 * Fails unless an alert shows that says `line` and stands right under the code boxes that `boxes`
 * gives, and the boxes are empty, marked invalid and described by the alert, and take focus
 * (SIGN_IN-012, SIGN_IN-017, SIGN_IN-027, SIGN_IN-040).
 */
export async function expectCodeRefused(boxes: () => HTMLInputElement, line: string): Promise<void> {
  expect((await screen.findByRole('alert')).textContent).toBe(line);
  expectRightUnder(screen.getByRole('alert'), boxes());
  expect(boxes().value).toBe('');
  expect(boxes().getAttribute('aria-invalid')).toBe('true');
  expect(boxes().getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);
  await waitFor(() => expect(document.activeElement).toBe(boxes()));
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
