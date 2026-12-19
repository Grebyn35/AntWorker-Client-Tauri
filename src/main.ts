// The window: the half of the app that draws the screens.
//
// This is the window's composition file (ARCH-12): it names each area that has a part in the
// window, and joins the areas into one page.

import { createElement, type ReactNode, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { followRegion, WindowLocale } from './components';
import type { Profile, WorkspaceItem } from './contract';
import { type Pages, showChosen, WindowFrame } from './navigation';
import { HeldAccount, useAccountRead } from './profile';
import {
  answerWith,
  type Chosen,
  chosen,
  region,
  type SendFailure,
  showUpdateLine,
  start,
  Toasts,
  write,
} from './shell';
import {
  AcceptTerms,
  ConfirmItsYou,
  proveWhoYouAre,
  SetUpAuthenticator,
  SignIn,
  useSignOut,
  VerifyEmail,
} from './sign_in';
import { Start, useCapabilities, useSession, Waits } from './startup';
import { HeldWorkspace, NoWorkspace, useOpenWorkspace, WorkspaceControl } from './workspaces';

// The `shell` area starts first, so that an error from here on is a line of the log (SHELL-010).
start(window);
// A request that the API refuses for a fresh proof of who the person is waits for `sign_in`'s
// Confirm it's you (SHELL-067, SIGN_IN-032).
answerWith({ reauthentication: proveWhoYouAre });
const root = document.getElementById('app');
if (root === null) {
  throw new Error('the page has no element for the app');
}
// The screens fill the window above the line that says an update is ready, which shows under the
// screens before the app alone (SHELL-015).
const screens = document.createElement('div');
screens.className = 'flex flex-1 flex-col';
const line = document.createElement('div');
root.className = 'flex min-h-screen flex-col';
root.replaceChildren(screens, line);
/** The pages that the window's frame is given: the areas of the slice give it none yet. */
const PAGES: Pages = { own: [], workspace: [], everyWorkspace: [], account: [] };

/**
 * The window's frame of `account` and of the workspace `open`, or of No workspace where it is
 * `null`, with `signOut`, `sign_in`'s. While it is drawn, the window hides the line that says an
 * update is ready, which the frame's sidebar shows in its place (SHELL-015, NAVIGATION-010).
 */
function Drawn({
  account,
  open,
  signOut,
}: {
  readonly account: Profile;
  readonly open: WorkspaceItem | null;
  readonly signOut: () => Promise<SendFailure | null>;
}): ReactNode {
  useLayoutEffect(() => {
    line.hidden = true;
    return () => {
      line.hidden = false;
    };
  }, []);
  return createElement(WindowFrame, {
    pages: PAGES,
    workspace: createElement(WorkspaceControl, { open }),
    workspaceName: open?.name ?? null,
    account: { name: account.name, email: account.email },
    signOut,
    ...(open === null ? { noPage: createElement(NoWorkspace, null) } : {}),
  });
}

/**
 * The window's frame once `profile`'s read of the account and `workspaces`' read of the workspace
 * that opens have ended with what it shows, and the start-up screen until then (STARTUP-032).
 */
function Frame(): ReactNode {
  const account = useAccountRead();
  const workspace = useOpenWorkspace();
  const signOut = useSignOut();
  const drawn =
    account.state === 'read' && workspace.state === 'read'
      ? createElement(Drawn, { account: account.account, open: workspace.open, signOut })
      : null;
  return createElement(Waits, { reads: [account, workspace] }, drawn);
}

/**
 * What the window shows once the start has read the capabilities and the session (STARTUP-025):
 * Sign in, while it holds no session or one that ended, and otherwise Set up authenticator, which
 * shows the setup while the account owes it and not the proof of its address, and its recovery
 * codes once they show, until their button moves on. Where it shows neither, it shows Verify your
 * email, where the account owes the proof of the address that it names and the capabilities have
 * the feature `email` on, Accept terms, where the account owes their acceptance and neither the
 * proof nor the setup, while the capabilities name terms of service, and the window's frame,
 * whose areas read what it shows as it is drawn, where the account owes none of the three.
 */
function Screens(): ReactNode {
  const held = useSession();
  const { features, terms_of_service: terms } = useCapabilities();
  if (held.kind !== 'signed_in') {
    return createElement(SignIn, null);
  }
  const { email_to_verify: email, email_verification_required: owed } = held.session;
  const setup = held.session.second_factor_setup_required;
  const due = held.session.terms_acceptance_due;
  let next: ReactNode = null;
  if (owed && email !== null && features.email) {
    next = createElement(VerifyEmail, { email });
  } else if (due && !owed && !setup && terms !== null) {
    next = createElement(AcceptTerms, null);
  } else if (!owed && !setup && !due) {
    next = createElement(HeldAccount, null, createElement(HeldWorkspace, null, createElement(Frame, null)));
  }
  return createElement(SetUpAuthenticator, { owed: setup && !owed, next });
}

/**
 * Draws the window, whose dates and times follow `answer`, the device's region, and which holds
 * `kept`, what the person chose on this device, or nothing chosen where it is `null`, in its theme.
 */
const drawn = (answer: string | null, kept: Chosen | null): void => {
  showChosen(window, kept);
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
/** What the person chose on this device, or `null` where the ask fails, which the log then says. */
const kept = chosen().catch(() => {
  write('error', 'chosen.unanswered', {});
  return null;
});
// The window is drawn once the shell has answered the device's region (SHELL-057), and what the
// person chose on this device, whose theme it shows from its first drawing (NAVIGATION-001).
region().then(
  (answer) => kept.then((choice) => drawn(answer, choice)),
  () => {
    write('error', 'region.unanswered', {});
    return kept.then((choice) => drawn(null, choice));
  },
);
