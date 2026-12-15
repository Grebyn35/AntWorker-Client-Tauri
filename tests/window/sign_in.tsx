// What the window tests of the sign-in share: the sign-in, Verify your email and Confirm it's you
// drawn as the window's composition file shows them, beside the region of the toasts, on a
// stand-in for the shell, the answers of the API that they take, and how a person fills the
// sign-in's form in.

import { screen } from '@testing-library/dom';
import type userEvent from '@testing-library/user-event';
import { answerWith, Toasts } from '../../src/shell';
import { ConfirmItsYou, proveWhoYouAre, SignIn, VerifyEmail } from '../../src/sign_in';
import { useCapabilities, useSession } from '../../src/startup';
import { type Reply, type SessionReply, shellTakingLines, TRACE_ID } from './shell';
import { aSession, Next, owingTheProof, read, signedIn, startedOn } from './start';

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

/** The first 6 characters of the stand-in's trace ID, as a toast quotes them. */
export const REFERENCE = TRACE_ID.slice(0, 6);

/**
 * What the start draws once it has read, as the window's composition file draws it: Sign in, while
 * the window holds no session or one that ended, Verify your email, while it holds one whose
 * account owes the proof of the address that it names and the capabilities have `email` on, and
 * otherwise what `Next` shows of the session.
 */
function Screens() {
  const held = useSession();
  const { features } = useCapabilities();
  if (held.kind !== 'signed_in') {
    return <SignIn />;
  }
  const { email_to_verify: email, email_verification_required: owed } = held.session;
  return owed && email !== null && features.email ? <VerifyEmail email={email} /> : <Next />;
}

/**
 * Draws the start, with the screens and Confirm it's you once it has read, and the region of the
 * toasts, on a stand-in for the shell that reads the capabilities and answers each ask for the
 * session with the next of `sessions`.
 */
function screensShown(sessions: SessionReply[]) {
  return startedOn(
    shellTakingLines(),
    [read()],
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

/**
 * Draws the start as `screensShown` does, where the ask for the session answers {@link signedIn},
 * and waits until what shows of a session whose account owes nothing shows.
 */
export async function signedInShown() {
  const drawn = screensShown([signedIn]);
  await screen.findByText(`Signed in as ${aSession.user_id}`);
  return drawn;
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
