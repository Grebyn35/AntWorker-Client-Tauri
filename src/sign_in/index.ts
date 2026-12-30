// The `sign_in` area's part of the window: signing in with an email address and a password, and
// with the second factor of an account that has an authenticator app, creating an account, a forgotten
// password, signing in and registering through a provider, the address that the sign-in shows filled in
// after a session that ended elsewhere, Verify your email, Set up authenticator and Accept terms, each
// with its sign-out, but for Set up authenticator's recovery codes, Confirm it's you, the proof of who the
// person is that the API asks for before an action, which the window's composition file gives the bridge,
// and the sign-out that it gives the window's frame. It offers `security` the fields of a password and of the
// code of an authenticator app or a recovery code, why the API refused a password that the person chose, and
// what a setup of an authenticator app shows (ADR-0077).
//
// This is the area's index file (ARCH-10).

export { AcceptTerms } from './accept_terms';
export { CodesToSave, refusesTheCode, SetupCode, SetupToScan } from './authenticator';
export { CodeField, type CodeKind } from './code_field';
export { ConfirmItsYou, proveWhoYouAre } from './confirm_its_you';
export { PasswordField } from './password_field';
export { refusedPassword } from './refusals';
export { useSessionsAddress } from './sessions_address';
export { SetUpAuthenticator } from './set_up_authenticator';
export { SignIn } from './sign_in';
export { useSignOut } from './sign_out';
export { VerifyEmail } from './verify_email';
