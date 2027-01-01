// The window: the half of the app that draws the screens.
//
// This is the window's composition file (ARCH-12): it names each area that has a part in the
// window, and joins the areas into one page.

import { createElement, type ReactNode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { followRegion, WindowLocale } from './components';
import type { Profile } from './contract';
import { Bell, BesideMembers, HeldInvitations, OnNoWorkspace } from './invitations';
import { useMembersPage } from './members';
import { type Page, type Pages, showChosen, WindowFrame } from './navigation';
import { ChangeEmail, HeldAccount, useAccountRead, useProfilePage } from './profile';
import { useDevicesPage, useSecurityPage } from './security';
import {
  answerWith,
  CaughtScreens,
  type Chosen,
  chosen,
  HeldPictures,
  HeldTransfers,
  HeldUpdate,
  region,
  type SendFailure,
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
  useSessionsAddress,
  useSignOut,
  VerifyEmail,
} from './sign_in';
import { Start, useCapabilities, useSession, Waits } from './startup';
import { useWorkspaceFilesPage } from './workspace_files';
import {
  HeldWorkspace,
  holdKeptWorkspace,
  NoWorkspace,
  type OpenWorkspace,
  readPermissionsAgain,
  readWorkspaceAgain,
  useAuditLogPage,
  useOpenWorkspace,
  useSettingsPage,
  WorkspaceControl,
} from './workspaces';
import { useYourFilesPage } from './your_files';

// The `shell` area starts first, so that an error from here on is a line of the log (SHELL-010).
start(window);
// A request that the API refuses for a fresh proof of who the person is waits for `sign_in`'s
// Confirm it's you (SHELL-067, SIGN_IN-032), and one that it refuses for a permission in a workspace,
// or for a workspace that it doesn't find, for `workspaces`' read of the workspace again (SHELL-082,
// WORKSPACES-014, SHELL-085, WORKSPACES-020).
answerWith({
  reauthentication: proveWhoYouAre,
  permissionDenied: readPermissionsAgain,
  notFound: readWorkspaceAgain,
});
const root = document.getElementById('app');
if (root === null) {
  throw new Error('the page has no element for the app');
}
// The screens fill the window.
root.className = 'flex min-h-screen flex-col';
/** The pages of one place of the window's frame: those that the areas' hooks give now, in their order. */
function pagesOf(...given: readonly (Page | null)[]): Page[] {
  return given.filter((page) => page !== null);
}

/**
 * The window's frame of `account` and of the workspace `open`, or of No workspace where it is
 * `null`, which says that the workspace `went` went where it is given, whose workspace's control
 * opens another through `choose`, with `signOut`, `sign_in`'s. Its pages are those that the areas
 * give it, each in its place (NAVIGATION-003), and a product's own and those of the workspace only
 * while one is open, so that No workspace shows where none is (WORKSPACES-003). What `invitations` has goes
 * where the boards draw it: in the page Members, on No workspace, and behind the bell, where the deployment has
 * invitations.
 */
function Drawn({
  account,
  open,
  went,
  choose,
  signOut,
}: {
  readonly account: Profile;
  readonly open: OpenWorkspace | null;
  readonly went: string | null;
  readonly choose: (workspace: OpenWorkspace, changed: boolean) => void;
  readonly signOut: () => Promise<SendFailure | null>;
}): ReactNode {
  const { features } = useCapabilities();
  const pages: Pages = {
    own: pagesOf(),
    workspace: pagesOf(
      useMembersPage(BesideMembers),
      useWorkspaceFilesPage(),
      useAuditLogPage(),
      useSettingsPage(),
    ),
    everyWorkspace: pagesOf(),
    account: pagesOf(useProfilePage(), useSecurityPage(), useDevicesPage(), useYourFilesPage()),
  };
  return createElement(WindowFrame, {
    pages: open === null ? { ...pages, own: [], workspace: [] } : pages,
    workspace: (folded: boolean) => createElement(WorkspaceControl, { open, folded, onOpen: choose }),
    workspaceKey: open?.id ?? null,
    workspaceName: open?.name ?? null,
    account: {
      name: account.name,
      email: account.email,
      ...(account.avatar_url === undefined ? {} : { avatar_url: account.avatar_url }),
    },
    signOut,
    // A deployment with nothing that could wait for the person has no bell.
    ...(features.invitations === true ? { action: createElement(Bell, null) } : {}),
    ...(open === null
      ? {
          noPage: createElement(NoWorkspace, {
            went,
            onCreated: (workspace: OpenWorkspace) => choose(workspace, false),
            withInvitations: OnNoWorkspace,
          }),
        }
      : {}),
  });
}

/**
 * The window's frame once `profile`'s read of the account and `workspaces`' read of the workspace
 * that opens have ended with what it shows, and the start-up screen until then (STARTUP-032). It gives
 * `learn`, `sign_in`'s, the address of the account that `profile` holds (SIGN_IN-060).
 */
function WindowFrameOnceRead({ learn }: { readonly learn: (address: string) => void }): ReactNode {
  const account = useAccountRead();
  const address = account.state === 'read' ? account.account.email : null;
  useEffect(() => {
    if (address !== null) {
      learn(address);
    }
  }, [address, learn]);
  const workspace = useOpenWorkspace();
  const signOut = useSignOut();
  const drawn =
    account.state === 'read' && workspace.state === 'read'
      ? createElement(
          HeldInvitations,
          null,
          createElement(Drawn, {
            account: account.account,
            open: workspace.open,
            went: workspace.went,
            choose: workspace.choose,
            signOut,
          }),
        )
      : null;
  return createElement(Waits, { reads: [account, workspace] }, drawn);
}

/**
 * What the window shows once the start has read the capabilities and the session (STARTUP-025):
 * Sign in, while it holds no session or one that ended, to which it gives the address of the account of the
 * one that ended, and otherwise Set up authenticator, which
 * shows the setup while the account owes it and not the proof of its address, and its recovery
 * codes once they show, until their button moves on. Where it shows neither, it shows Verify your
 * email, to which it gives `profile`'s dialog that changes the address, where the account owes the
 * proof of the address that it names and the capabilities have the feature `email` on, Accept
 * terms, where the account owes their acceptance and neither the proof nor the setup, while the
 * capabilities name terms of service, and the window's frame, whose areas read what it shows as
 * it is drawn, in the pictures, the uploads and the downloads that the window holds while it is
 * drawn (SHELL-091, SHELL-117, SHELL-132), where the account owes none of the three.
 */
function Screens(): ReactNode {
  const held = useSession();
  const { features, terms_of_service: terms } = useCapabilities();
  const [address, learn] = useSessionsAddress();
  if (held.kind !== 'signed_in') {
    // Drawn anew where a session that ended turns out to be one that the person signed out of.
    return createElement(SignIn, { key: held.kind, address });
  }
  const { email_to_verify: email, email_verification_required: owed } = held.session;
  const setup = held.session.second_factor_setup_required;
  const due = held.session.terms_acceptance_due;
  let next: ReactNode = null;
  if (owed && email !== null && features.email) {
    next = createElement(VerifyEmail, { email, changeEmail: ChangeEmail, onChanged: learn });
  } else if (due && !owed && !setup && terms !== null) {
    next = createElement(AcceptTerms, null);
  } else if (!owed && !setup && !due) {
    next = createElement(
      HeldPictures,
      null,
      createElement(
        HeldTransfers,
        null,
        createElement(
          HeldAccount,
          null,
          createElement(HeldWorkspace, null, createElement(WindowFrameOnceRead, { learn })),
        ),
      ),
    );
  }
  return createElement(SetUpAuthenticator, { owed: setup && !owed, next });
}

/**
 * Draws the window, whose dates and times follow `answer`, the device's region, and which holds
 * `kept`, what the person chose on this device, or nothing chosen where it is `null`, in its theme,
 * and gives `workspaces` the workspace that the device keeps (WORKSPACES-011), with every screen
 * inside the update that the window holds (SHELL-080), and inside what takes their place once one
 * threw (SHELL-104).
 */
const drawn = (answer: string | null, kept: Chosen | null): void => {
  showChosen(window, kept);
  holdKeptWorkspace(kept?.workspace_id ?? null);
  followRegion(answer);
  createRoot(root).render(
    createElement(
      WindowLocale,
      null,
      createElement(
        HeldUpdate,
        null,
        createElement(
          CaughtScreens,
          null,
          createElement(Start, null, createElement(Screens, null), createElement(ConfirmItsYou, null)),
        ),
      ),
      createElement(Toasts, null),
    ),
  );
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
