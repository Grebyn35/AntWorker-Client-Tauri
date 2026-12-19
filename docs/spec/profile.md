# Profile

## Purpose

Account: profile ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: the person's own account, which the area reads as the window's frame is drawn, and whose name and email address the frame shows.

## Contract

| Operation | Behaviors |
|---|---|
| `GET /v1/users/me` | PROFILE-001 |

## Boards

| Board | Behaviors |
|---|---|
| `Nav-03-Sidebar.dc.html` | PROFILE-001: the person's name on the account's control at the foot of the sidebar, which `navigation` shows (NAVIGATION-003) |
| `Nav-04-Menus.dc.html` | PROFILE-001: the name and the address at the top of the account menu, which `navigation` shows (NAVIGATION-006) |

## Behaviors

### The account

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| PROFILE-001 | As the window's frame is drawn, which waits for this read (STARTUP-032), the area reads the account, `GET /v1/users/me`, and holds the name and the email address of its answer of 200, which the window's composition file gives the frame (NAVIGATION-003, NAVIGATION-006). It holds the read's failure, of any kind that ARCH-05 names, where the read ends with one, and sends it again where `Try again` asks (STARTUP-032) | ARCH-05, ARCH-13 | `profile_001_` |

## Design

**What the area holds** is in `src/profile/account.tsx`: `HeldAccount`, which the window's composition file draws around the window's frame, reads the account as it is drawn, and holds it, or the read's failure, for what it draws, while it is drawn (ARCH-13). It is drawn while the window shows the frame, so a sign-out, a session that ends, and a step that the account comes to owe drop what it holds, and the next frame reads it again. The account's picture isn't shown yet: the account's control shows the initials of the name, as the components' control of the account does without a picture.

## Open design questions

None.
