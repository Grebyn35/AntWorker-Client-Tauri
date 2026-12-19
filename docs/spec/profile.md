# Profile

## Purpose

Account: profile ([the plan](../plan.md#the-areas)). This spec covers what is built of the area: the person's own account, which the area reads as the window's frame is drawn, and again where a frame says that it changed, and whose name and email address the frame shows.

## Contract

| Operation | Behaviors |
|---|---|
| `GET /v1/users/me` | PROFILE-001 to PROFILE-003 |

| Frame | Behaviors |
|---|---|
| `user.updated` | PROFILE-002 |

## Boards

| Board | Behaviors |
|---|---|
| `Flow-06-Account.dc.html` | PROFILE-002: `SSE user.updated`, after which Profile "Shows the new address, on every device" |
| `Nav-03-Sidebar.dc.html` | PROFILE-001: the person's name on the account's control at the foot of the sidebar, which `navigation` shows (NAVIGATION-003) |
| `Nav-04-Menus.dc.html` | PROFILE-001: the name and the address at the top of the account menu, which `navigation` shows (NAVIGATION-006) |

## Behaviors

### The account

| ID | Behavior | Rules | Test prefix |
|---|---|---|---|
| PROFILE-001 | As the window's frame is drawn, which waits for this read (STARTUP-032), the area reads the account, `GET /v1/users/me`, and holds the name and the email address of its answer of 200, which the window's composition file gives the frame (NAVIGATION-003, NAVIGATION-006). It holds the read's failure, of any kind that ARCH-05 names, where the read ends with one, and sends it again where `Try again` asks (STARTUP-032) | ARCH-05, ARCH-13 | `profile_001_` |
| PROFILE-002 | Where a frame `user.updated` comes, which the contract sends to its user's streams alone, and where a frame `stream.opened` says that the stream's replay was cut short, as its `truncated` is `true`, while the area holds the account, it reads the account again, `GET /v1/users/me`, and holds its answer of 200 in the account's place, whose name and address the window's frame then shows. While the read is under way, the window shows what it holds. Where the read ends with a failure, of any kind that ARCH-05 names, the area keeps what it holds. A frame `stream.opened` whose `truncated` is `false` has it read nothing | ARCH-05, ARCH-13 | `profile_002_` |
| PROFILE-003 | One read of the account is under way at a time. Where a frame that has the area read the account again (PROFILE-002) comes while one is under way, the first (PROFILE-001) or one again, the area reads the account again once that read has ended with the account, and several such frames during one read make one read again | ARCH-13 | `profile_003_` |

## Design

**What the area holds** is in `src/profile/account.tsx`: `HeldAccount`, which the window's composition file draws around the window's frame, reads the account as it is drawn, and holds it, or the read's failure, for what it draws, while it is drawn (ARCH-13). It reads the account again where a frame says that it changed, one read at a time, as `user.updated` names the user alone, and a name is personal data, which the frame doesn't carry (ARCH-13). It is drawn while the window shows the frame, so a sign-out, a session that ends, and a step that the account comes to owe drop what it holds, and the next frame reads it again. The account's picture isn't shown yet: the account's control shows the initials of the name, as the components' control of the account does without a picture.

## Open design questions

None.
