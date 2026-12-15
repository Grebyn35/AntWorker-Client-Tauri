// The `sign_in` area's words (UI-03): those of `Screen-03-Sign-in.dc.html`,
// `Screen-05-Two-step-code.dc.html`, `Screen-08-Verify-email.dc.html` and
// `Dlg-12-Failures-and-answers.dc.html`, and the owner's for what no board gives words for
// (ADR-0007), as the spec's Boards and Design say.

import { words } from '../components';

/** The area's words. */
export const say = words({
  en: {
    signIn: 'Sign in',
    signingIn: 'Signing in',
    email: 'Email',
    emailExample: 'you@example.com',
    password: 'Password',
    showPassword: 'Show password',
    signedOut: 'You were signed out on this device. Sign in again to carry on.',
    tookTooLong: 'The code took too long. Sign in again to carry on.',
    wrongEmailOrPassword: 'Wrong email or password. Check both and try again.',
    validEmail: 'Enter a valid email address.',
    yourPassword: 'Enter your password.',
    tooManyTries: (until: string) => `Too many tries. Try again ${until}.`,
    couldntSignIn: "Couldn't sign in",
    twoStep: 'Two-step verification',
    enterAppCode: 'Enter the 6-digit code from your authenticator app.',
    enterRecoveryCode:
      'Enter one of the recovery codes you saved when you set up two-step verification. Each works once.',
    recoveryCode: 'Recovery code',
    recoveryCodeForm: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX',
    verify: 'Verify',
    useRecoveryCode: 'Use a recovery code',
    useApp: 'Use the authenticator app',
    backToSignIn: 'Back to sign in',
    wrongAppCode: 'That code is not right. Enter the one your app shows now.',
    wrongRecoveryCode: 'That code is not right, or it was used before. Enter another of your recovery codes.',
    couldntVerify: "Couldn't verify the code",
    verifyEmail: 'Verify your email',
    sendCodeTo: (email: string) =>
      `Send a 6-digit code to ${email}, then enter it here. A code lasts 10 minutes.`,
    codeSentTo: (email: string) => `A 6-digit code was sent to ${email}. It lasts 10 minutes.`,
    sendNewCode: 'Send a new code',
    signOut: 'Sign out',
    wrongEmailCode: 'That code is not right. Check the email and try again.',
    codeExpired: 'This code has expired. Send a new one.',
    newCodeSent: 'A new code is on its way',
    useNewestEmail: 'Use the newest email. Earlier codes no longer work.',
    tooManyCodes: (until: string) => `Too many codes sent. Try again ${until}.`,
    couldntSendCode: "Couldn't send the code",
    couldntSignOut: "Couldn't sign out",
  },
});
