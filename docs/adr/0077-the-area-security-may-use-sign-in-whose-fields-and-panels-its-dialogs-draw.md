# ADR-0077: The area `security` may use `sign_in`, whose fields and panels its dialogs draw

## Context

The page Security of the account asks for what the screens of `sign_in` ask for and shows what they show. `Dlg-04-Passwords.dc.html` draws a field of a password with `Show password`, and the code boxes of an authenticator app's code with the link to a recovery code, as `Dlg-02-Confirm-its-you.dc.html` does. `Dlg-05-Authenticator-app.dc.html` draws the setup of an authenticator app and the recovery codes that come with it, of which `Screen-09-Set-up-authenticator.dc.html` says: "The same two panels are the dialog under Account, Security".

What held before this decision:

- `sign_in` was built whole, and its review had taken six passes. Its parts for these are the field of a password, which gives no copy of what it holds (SIGN_IN-002, ADR-0046), the field of a code of either kind, the setup with its key and the list of the recovery codes, of which the page cancels a copy (SIGN_IN-046, ADR-0044), and what a person reads of a password that the API refused.
- ARCH-11 let `security` use `shell`, `startup`, `navigation` and `components`, and no other area.
- `members`, `invitations` and `workspace_files` may use `workspaces`, on which they stand, and `workspace_files` and `your_files` share an area of its own, `file_list` (ADR-0073).

Open was how the parts reach both areas.

## Decision

- **`security` may use `sign_in`,** which joins its row of ARCH-11's list.
- **`sign_in` offers it, in its index file, the parts of a form and of a panel,** and no screen: `PasswordField`, `CodeField`, `SetupToScan`, `SetupCode` and `CodesToSave`, with `refusedPassword`, which says why the API refused a password that the person typed, `refusesTheCode`, which reads whether a refusal is of a setup's code, and `CodeKind`, the type of which code a field takes.
- **What each area holds and sends is its own.** Set up authenticator stands in a panel with `Sign out`, sends the setup as it shows, says a failure by a toast, or, of the setup's start, by a note, and reads the session again once the codes are saved, since the account owed the setup. The page's dialog of a setup has `Cancel`, but over the recovery codes, opens on a setup that its button started, says a failure above its buttons (UI-05), and reads no session. So it is with the fields: Sign in, Create account and Reset password say such a failure by a toast, and the page's two dialogs of a password above their buttons. The specs of the two areas state each, and `security`'s cites `sign_in`'s behaviors for what the parts do.

The other designs:

- **An area of its own, as `file_list` is.** Two areas would then stand on a third, which holds fields and panels and no page, with a spec of what fields do. `file_list` is an area since neither `workspace_files` nor `your_files` could use the other: a product may have the one without the other. No product is without `sign_in`, so none keeps an area for `security`'s sake.
- **`shell` holds the parts.** What `shell` holds of the window is for any screen, and these are of two areas, which speak of the same thing. Its spec is the longest of them all.
- **The window's composition file gives the parts to `security`,** as it gives `sign_in` `profile`'s dialog of the address (ARCH-12). That dialog is one part, which does all of its work itself. These are five, each with properties that the two areas' own code reads, beside two functions, and the composition file would name each and know none.
- **`security` writes its own.** The two guards of a secret would be there twice, and a defect of one would be left in the other.

## Consequences

- A change of a field or of a panel changes both areas, in one place.
- A product that lets nobody change how they sign in deletes `src/security/`, and `sign_in` works as before. Its index file then offers what no area takes, which CODE-13's check names.
- `sign_in` may not use `security`, so the two don't form a circle: the words that send a person to Security (SIGN_IN-084) name the page and open nothing.

## Status

Accepted.
