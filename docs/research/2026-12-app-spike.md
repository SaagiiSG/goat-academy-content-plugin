# App spike: what the installed window can do (8 Dec 2026)

Throwaway test page, published privately to Saagii's account (contract 0.2.109), capabilities `desktop` + `room`,
manifest `{"permissions":["full-access","notifications"]}`. Saagii installed it and pressed each button on his Mac.

| # | Question | Result |
|---|---|---|
| 1 | Can Claude publish a page with `desktop` + `room` and the manifest? | Yes. |
| 2 | Does "Install as app" work, with full access on his own artifact? | Yes. Own window and menu bar; `desktop.fs` present; permissions show `"full-access": "granted"`. |
| 3 | `fs.readFile` of `~/.goat-academy/state.json`, `fs.writeFile` into `~/.goat-academy/requests/`, a notification, `shell.openPath` on a PNG | All ok. macOS asked once to allow "GOAT spike" notifications; the PNG opened in Preview. |
| 4 | `room.canSendToClaudeSession()` inside the installed window | `"no_session"` |
| 5 | `room.sendToClaudeSession(..., {deliver:"send"})` from the installed window | Rejected: `claude_unavailable`, "nothing beside this view takes context for Claude". Nothing landed anywhere. |

Where install is offered: in a plain web browser and in the desktop app's Artifacts view, `install.state()` read
`"unavailable"`; the install worked from the artifact's own menu in the desktop app. The studio skill already tells
members to open the link in the desktop app.

## Decision (plan Task 16 rule)

Question 5 did not land in a session, so the app declares **no `room`**. The app writes request files and the
session hook (and the autopilot) pick them up: the queue + hook path the spec describes in §10. The
`sendToClaudeSession` call stays out of `App.tsx` (`handOff` is the one place to add it if a later desktop version
offers a session beside the installed window).

Leftovers: the spike wrote `requests/spike-test.json` and `requests/spike.png` into Saagii's real workspace; they
were moved out (to the session scratchpad) so goat-make never reads them as requests.
