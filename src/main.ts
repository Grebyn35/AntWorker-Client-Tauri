// The window: the half of the app that draws the screens.
//
// This is the window's composition file (ARCH-12): it names each area that has a part in the
// window, and joins the areas into one page.

import { createElement, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { followRegion, WindowLocale } from './components';
import { answerWith, region, showUpdateLine, start, Toasts, write } from './shell';
import { ConfirmItsYou, proveWhoYouAre, SetUpAuthenticator, SignIn, VerifyEmail } from './sign_in';
import { Start, useCapabilities, useSession } from './startup';

// The `shell` area starts first, so that an error from here on is a line of the log (SHELL-010).
start(window);
// A request that the API refuses for a fresh proof of who the person is waits for `sign_in`'s
// Confirm it's you (SHELL-067, SIGN_IN-032).
answerWith({ reauthentication: proveWhoYouAre });
const root = document.getElementById('app');
if (root === null) {
  throw new Error('the page has no element for the app');
}
// The screens fill the window above the line that says an update is ready.
const screens = document.createElement('div');
screens.className = 'flex flex-1 flex-col';
const line = document.createElement('div');
root.className = 'flex min-h-screen flex-col';
root.replaceChildren(screens, line);
/**
 * What the window shows once the start has read the capabilities and the session (STARTUP-025):
 * Sign in, while it holds no session or one that ended, Verify your email, while it holds the
 * session that the API answered, whose account owes the proof of the address that it names, and
 * the capabilities have the feature `email` on, and otherwise Set up authenticator, which shows
 * while the account owes the setup and not the proof, and its recovery codes once they show.
 */
function Screens(): ReactNode {
  const held = useSession();
  const { features } = useCapabilities();
  if (held.kind !== 'signed_in') {
    return createElement(SignIn, null);
  }
  const { email_to_verify: email, email_verification_required: owed } = held.session;
  if (owed && email !== null && features.email) {
    return createElement(VerifyEmail, { email });
  }
  return createElement(SetUpAuthenticator, { owed: held.session.second_factor_setup_required && !owed });
}

/** Draws the window, whose dates and times follow `answer`, the device's region. */
const drawn = (answer: string | null): void => {
  followRegion(answer);
  createRoot(screens).render(
    createElement(
      WindowLocale,
      null,
      createElement(Start, null, createElement(Screens, null), createElement(ConfirmItsYou, null)),
      createElement(Toasts, null),
    ),
  );
  showUpdateLine(line);
};
// The window is drawn once the shell has answered the device's region (SHELL-057).
region().then(drawn, () => {
  write('error', 'region.unanswered', {});
  drawn(null);
});
