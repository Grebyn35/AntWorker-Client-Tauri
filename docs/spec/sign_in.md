# Sign in

## Purpose

Signing up and in ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: signing in with an email address and a password, and the two-step code with which an account that has an authenticator app completes the sign-in, by the code of the app or by one of its recovery codes.

## Contract

| Operation | Behaviors |
|---|---|
| `POST /v1/sessions` | SIGN_IN-003 to SIGN_IN-007 |
| `POST /v1/sessions/second-factor` | SIGN_IN-010 to SIGN_IN-013 |

## Boards

| Board | Behaviors |
|---|---|
| `Screen-03-Sign-in.dc.html` | SIGN_IN-001 and SIGN_IN-002: the form of the state "Everything on", without the part that the seventh step builds, below. SIGN_IN-003: "Signing in". SIGN_IN-005: "Wrong email or password". SIGN_IN-006: "Too many tries". SIGN_IN-014: "Signed out from elsewhere", but for the email address that the board draws filled in, which waits for `profile`'s part of the fifth step, which holds the person's email address. The providers' buttons, with the rule and the terms line under them, `Forgot password?`, `New here? Create account`, and the states "Without email", "Fork without providers" and "After a password reset" each draw a part of the seventh step |
| `Screen-05-Two-step-code.dc.html` | SIGN_IN-008: "Waiting for the code". SIGN_IN-009: "Recovery code instead". SIGN_IN-012: "Wrong code" |
| `Flow-02-Sign-in.dc.html` | SIGN_IN-004: a sign-in with a password that the two-step code follows for an account with an authenticator app. SIGN_IN-005, SIGN_IN-011, SIGN_IN-012, SIGN_IN-006 and SIGN_IN-013: its answers `auth.invalid_credentials`, `auth.invalid_challenge`, `auth.invalid_second_factor` and `request.rate_limited`. SIGN_IN-014: "Signed out from elsewhere", Sign in "Opens with one line saying why". The rest of the flow, signing up, a provider's sign-in, a forgotten password, the owed steps, Leave instead and Confirm it's you, is built in later parts of this step and in the seventh |
| `Desk-02-Keyboard.dc.html` | SIGN_IN-001, SIGN_IN-005, SIGN_IN-008, SIGN_IN-009, SIGN_IN-011 and SIGN_IN-012: where focus starts, on Sign in, on the two-step code, and on a form that the API refused. SIGN_IN-002: the tooltip of `Show password` |
| `Dlg-12-Failures-and-answers.dc.html` | SIGN_IN-007 and SIGN_IN-013: the titles of the toasts of a failure with nothing to fix, `Couldn't sign in` and `Couldn't verify the code`, which name what was tried in the words of the button that was pressed |

## Behaviors

### Signing in with a password

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| SIGN_IN-001 | Sign in shows the heading `Sign in`, the field `Email`, whose placeholder is `you@example.com`, the field `Password`, which hides what it holds, with the button `Show password`, and the button `Sign in`. Focus starts on the first empty field: the email address where it is empty, and otherwise the password | UI-03, UI-10 | `sign_in_001_` |
| SIGN_IN-002 | A press of `Show password` shows the password, and the next hides it again, and the button says to a screen reader whether it is pressed. It carries a tooltip of its name, which shows at once when keyboard focus reaches it. The field of the password gives no copy and no cut of what it holds, whether or not it shows it | UI-10, UI-03 | `sign_in_002_` |
| SIGN_IN-003 | A press of `Sign in`, and Enter in a field, sends `POST /v1/sessions` with the email address and the password as they were typed, of which the screen checks nothing first. While the request is under way, the button is working, as `Signing in` (COMPONENTS-032), the two fields and `Show password` wait, and a further press or Enter sends nothing | UI-05 | `sign_in_003_` |
| SIGN_IN-004 | Where the API answers 201, the session that it answered is the session that the window holds (STARTUP-024), and Sign in goes (STARTUP-025). Where it answers 200 with a `challenge`, the screen shows the two-step code of that challenge (SIGN_IN-008). An answer of 200 that holds no `challenge` shows as SHELL-059 shows an answer that the copy of the contract doesn't document, with the title `Couldn't sign in`, and the form takes a press again | ARCH-13, UI-05 | `sign_in_004_` |
| SIGN_IN-005 | Where the API refuses with `auth.invalid_credentials`, both fields are marked invalid, the line `Wrong email or password. Check both and try again.` stands under the password as an alert, the password is emptied, and focus goes to the email address. Where it refuses with `request.invalid_fields` whose field errors name `/email` or `/password`, each field so named is marked invalid, with `Enter a valid email address.` or `Enter your password.` under it as an alert, the password is emptied, and focus goes to the first field so named. The next sign-in takes the marks and the lines away | UI-05, UI-06, UI-10 | `sign_in_005_` |
| SIGN_IN-006 | Where the shell gives back `request.rate_limited` with a `Retry-After` (UI-06), the line `Too many tries. Try again in 12 minutes.` stands under the button as a status, where `in 12 minutes` is how far off the end of the `Retry-After` is, as `formatDate` writes it (COMPONENTS-005), the password is emptied, and the button waits, and sends nothing at a press or at Enter, until then. Once that time has come, the line goes, and the button takes a press again | UI-05, UI-06, UI-12 | `sign_in_006_` |
| SIGN_IN-007 | Any other failure of the sign-in, such as a refusal of another code, `request.rate_limited` with no `Retry-After`, `request.invalid_fields` whose field errors name neither field, and no answer, shows as SHELL-059 and SHELL-060 say, with the title `Couldn't sign in`. The form then takes a press again, with what was typed in it | UI-05, UI-06 | `sign_in_007_` |
| SIGN_IN-014 | Where the window holds a session that ended (STARTUP-009), the line `You were signed out on this device. Sign in again to carry on.` stands under the heading, until a sign-in gives the window a session. Where the two-step code goes back to Sign in since its challenge ran out (SIGN_IN-011), the line `The code took too long. Sign in again to carry on.` stands there in its place | UI-06, UI-03 | `sign_in_014_` |

### The two-step code

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| SIGN_IN-008 | The two-step code shows the heading `Two-step verification`, the line `Enter the 6-digit code from your authenticator app.`, six code boxes, which that line names, the button `Verify`, and the links `Use a recovery code` and `Back to sign in`. Focus starts on the code boxes | UI-03, UI-10 | `sign_in_008_` |
| SIGN_IN-009 | A press of `Use a recovery code` shows, in the boxes' place, the line `Enter one of the recovery codes you saved when you set up two-step verification. Each works once.` and the field `Recovery code`, whose placeholder is `XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`, with the link `Use the authenticator app` in the place of the first link, whose press shows the boxes again. Focus goes to the field of the code that shows | UI-03, UI-10 | `sign_in_009_` |
| SIGN_IN-010 | A press of `Verify`, and Enter in the code's field, sends `POST /v1/sessions/second-factor` with the challenge that the sign-in answered, and the code that was typed, as `code`, or, in the field of a recovery code, as `recovery_code`. While the request is under way, the button is working (COMPONENTS-032), the code's field waits, and a further press or Enter sends nothing. Where the API answers 201, the session that it answered is the session that the window holds (STARTUP-024) | UI-05, ARCH-13 | `sign_in_010_` |
| SIGN_IN-011 | Where the API refuses with `auth.invalid_challenge`, as once the challenge's five minutes have passed, Sign in shows again, with the line of SIGN_IN-014, the email address that was typed, and an empty password, which has focus. A press of `Back to sign in` shows Sign in again in the same way, with no such line | UI-06, UI-10 | `sign_in_011_` |
| SIGN_IN-012 | Where the API refuses with `auth.invalid_second_factor`, or with `request.invalid_fields` whose field errors name the field of the code that shows, `/code` or `/recovery_code`, the field is emptied and marked invalid, focus goes to it, and the line `That code is not right. Enter the one your app shows now.` stands under the boxes, or `That code is not right, or it was used before. Enter another of your recovery codes.` under the field of a recovery code, as an alert. The next code goes with the same challenge | UI-05, UI-06, UI-10 | `sign_in_012_` |
| SIGN_IN-013 | Where the shell gives back `request.rate_limited` with a `Retry-After`, `Verify` waits, with its line under it, as SIGN_IN-006 says of `Sign in`. Any other failure shows as SHELL-059 and SHELL-060 say, with the title `Couldn't verify the code`, and the code's field keeps what was typed in it | UI-05, UI-06 | `sign_in_013_` |

## Design

**The area in the window** is `src/sign_in/`. `SignIn`, in `sign_in.tsx`, is what the window's composition file shows while the window holds no session or one that ended (STARTUP-025): `Screen-03-Sign-in.dc.html`'s form, `PasswordForm` in `password.tsx`, and once a sign-in answers with a challenge, `Screen-05-Two-step-code.dc.html`'s code, `SecondFactor` in `second_factor.tsx`. It keeps the email address that was typed from one to the other. `panel.tsx` holds the panel that both stand in, a screen before the app as UI-02 gives it, and the wait of a button after `request.rate_limited`. The area reads the session that `startup` holds for the line of a session that ended, and gives the session that an answer of 201 gave to `startup`'s `useHoldSession` (STARTUP-024), which the window holds from then on (ARCH-13): a `SessionResponse` holds each field of a `Session`, and the window's answer holds no token (SHELL-027).

**What the shell adds.** The window's request holds the email address and the password alone, of `POST /v1/sessions`, and the challenge with the code, of `POST /v1/sessions/second-factor`. The shell adds the installation's ID, the device's name and the device token of the email address (SHELL-033, SHELL-034, SHELL-041), keeps the session's tokens and the device token that a 201 brings (SHELL-027, SHELL-039), and keeps the hash of the email address beside the challenge (SHELL-040).

**A sign-in that new tokens follow.** Sign in shows while the window holds no session or one that ended (STARTUP-025). Where the shell answered no session, the sender kept no session's tokens (STARTUP-008), and where the session ended under STARTUP-007, the sender keeps none from then on. A sign-in after either follows a time in which the sender kept no tokens, which the stream's loop reads as STARTUP-013 says, and closes the stream that it held before then.

**The challenge** is in the window's memory while the two-step code shows, and the app keeps it nowhere on the device (SEC-19). The window counts none of its five minutes: the API's `auth.invalid_challenge` says that they have passed. A 200 whose `ChallengeResponse` holds no `challenge` is one whose challenge went in a cookie, as the copy says, which this client never sends back, since the sender's `reqwest` is built without its feature `cookies`, so the screen can't complete it.

**The password** is held in the form's memory while the form shows, and goes into the request alone. The field gives no copy and no cut of it, which keeps it off the system's clipboard, also while `Show password` shows it (V3.4.3 of [the map of the security bar](../operations/security-bar.md)). `Show password` is a button that is pressed or not, as `aria-pressed` says, and keeps its name, its tooltip and the kit's icon `Eye` whether or not it is pressed: no board draws it pressed, and the password that the field then shows says it to the eye.

**The fields wait** while a request is under way: they are disabled, as `Screen-03-Sign-in.dc.html` draws them in the state "Signing in", where a button that had focus keeps it, as COMPONENTS-032 says. A field takes focus again once a refusal names it. The screen checks nothing that the person typed before it sends it (UI-05): the form takes no check of the system's own, which a field of the type `email` would otherwise make, and React Aria's marks of an invalid field are drawn from the refusal alone, as `validationBehavior` of `aria` has them.

**The wait after `request.rate_limited`** counts from the device's clock when the refusal came, with the seconds of its `Retry-After`, which the shell gives once its own tries have ended (SHELL-036, SHELL-037). The screen draws itself again each second while the button waits, so that the line says how far off the time is as it nears. A refusal with no `Retry-After` gives no time to wait for, so it shows as a failure with nothing to fix (SIGN_IN-007).

**The code boxes** are the components' `InputOTP`, which takes the code in one input. HeroUI marks the boxes invalid for the eye alone, so the screen marks that input invalid itself, and points it to the line that says why, with `aria-describedby`. The line is a plain element, with the role `alert`, as the board draws it, since the boxes are no field of React Aria's, whose error `FieldError` draws.

**The owner's words.** No board gives words for four lines, which the owner gave on #5 (issuecomment-7706530773, issuecomment-7706931949), as ADR-0007 asks: the line after `auth.invalid_challenge` (SIGN_IN-014), the line of a wrong recovery code (SIGN_IN-012), and the lines of a field error of `/email` and of `/password` (SIGN_IN-005), whatever the field error's code. A field error of `/code` says the boxes' line of a code that is not right, the board's, and one of `/recovery_code` the owner's line of a wrong recovery code.

## Open design questions

None.
