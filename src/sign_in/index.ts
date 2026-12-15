// The `sign_in` area's part of the window: signing in with an email address and a password, and
// with the second factor of an account that has an authenticator app, Verify your email and Set up
// authenticator, each with its sign-out, and Confirm it's you, the proof of who the person is that
// the API asks for before an action, which the window's composition file gives the bridge.
//
// This is the area's index file (ARCH-10).

export { ConfirmItsYou, proveWhoYouAre } from './confirm_its_you';
export { SetUpAuthenticator } from './set_up_authenticator';
export { SignIn } from './sign_in';
export { VerifyEmail } from './verify_email';
