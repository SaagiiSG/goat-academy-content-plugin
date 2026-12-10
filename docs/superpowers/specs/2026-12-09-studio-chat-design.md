# GOAT студи: one chat inside the app (design, 9 Dec 2026)

Builds on `2026-12-07-content-studio-brain-design.md` (the card engine in 9.2 and the app in 9.8). Branch `v1-brain`.

## 1. Why

On 9 Dec, Saagii said the app "feels so stale and empty with no clear action to do". He asked whether "the one chat"
could be used for the app.

What makes it feel that way today:
- Every panel only shows waiting states.
- The big button («Дараагийнхыг хийх») drops a request file and opens a new Claude Code window somewhere else, so the
  member never sees work happen inside the app.
- With his real data (12.09), today's post isn't made, yet nothing on screen says "make this now".

## 2. Goals

- **One chat in the app.** A Claude chat sits on the right side of the app window, and it is the engine. The member
  types or presses a button, and Claude does the work (all the GOAT skills) while the app shows it happening.
- **One clear next step.** The top card on Өнөөдөр always shows exactly one next action for right now.
- **It feels alive.** While Claude works, the member sees live progress ("Слайд зурж байна 3 / 7") on the top card and
  a live activity line in the chat.
- **The same chat every time.** Closing and reopening the app comes back to the same Claude conversation.

## 3. Non-goals (this build)

- Windows support for the chat. It falls back to today's «Claude Code-д нээх» button (5.7).
- Rich rendering of Claude's replies (markdown, images in chat). Plain text with line breaks is enough for now.
- Several chats or chat history search.
- Changing how the skills themselves work. The only exceptions are the four small `goat-make` rules in 5.5:
  - a progress file;
  - "only this card";
  - logging spend before a paid render;
  - a `paid` flag.

## 4. Anti-goals (a failure even if it works)

- **Opening the app spends the member's Claude usage.** Opening the app must cost nothing. Claude runs only when the
  member sends something.
- **A member's answer to a waiting question knocks Claude off a job it is in the middle of.** Spike finding: a message
  typed mid-turn is folded into the running turn.
- **Claude stops halfway** because the member closed the window, and nothing tells them.
- **The chat stops while Claude Code works fine.** Members who open Claude Code themselves must keep working as before
  (the request files, the hook and `/goat-make` all stay).

## 5. Design

### 5.1 Approaches considered (Saagii picked A twice)

**How the chat reaches Claude**
- **A (picked): the app runs Claude Code itself.**
  - The installed app has full access, so `desktop.childProcess.spawn` can start the Claude Code that ships inside
    the Claude desktop app.
  - One long-running process takes messages on stdin and streams JSON back.
  - This is the full engine: every skill, rendering and uploads.
- **B: the app sits beside a Claude Code chat** and sends to it with `room.sendToClaudeSession`. Dropped:
  - beside a chat, the app has no file access;
  - the 8 Dec spike got `no_session` from the installed window.
- **C: `sample` (ask Claude from the page).** Dropped:
  - it has no skills, so it can't render or upload;
  - heavy work would still need a second place.

**Where the chat sits** (mockups in `.superpowers/brainstorm/`)
- **A (picked): chat on the right; Өнөөдөр, Сар, Стратеги and Самбар stay.**
- B: the chat is the home screen. Dropped because it loses the dashboards he approved on 8 Dec.
- C: one big button, with the chat sliding up while it works. Dropped because the chat hides most of the time.

### 5.2 Spike facts (9 Dec, run from Saagii's Mac terminal)

Each fact below was proven by running it, not read from docs.

**The binary**
- It is at `~/Library/Application Support/Claude/claude-code/<version>/<hash>/claude.app/Contents/MacOS/claude`
  (2.1.335 on 9 Dec).
- Run with a stripped environment (`HOME`, `USER`, `PATH=/usr/bin:/bin:/usr/sbin:/sbin`), it started signed in to
  Saagii's plan.
  - `claude auth status` printed JSON with `"loggedIn": true`.
  - Its sign-in came from the shared keychain item `Claude Code-credentials`.

**The command**
```
claude -p --input-format stream-json --output-format stream-json --verbose --permission-mode auto
```
- One process ran several turns. Each user message is one stdin line:
  `{"type":"user","message":{"role":"user","content":"..."}}`.
- Each turn ends with a `result` line. The process stays up until stdin closes.
- `--resume <session_id>` in a new process continued the same chat with its memory.
  - The `session_id` comes from the first `system`/`init` line, and it stayed the same after resume.
- The `init` line showed:
  - `permissionMode: "auto"`;
  - all `goat-content-machine:*` skills, so the plugin loads at user scope.
- Turns took 1–2 s for short replies.
- The plugin's SessionStart hook only fires on `startup` (`hooks.json`), so a `--resume` spawn doesn't run it.

**What a headless run does not get**
- **No built-in browser:** the 25 tools in `init` include no `Claude_Browser` tools. That browser is supplied by the
  Claude app to its own Code-tab sessions.
- **MCP servers connect after `init`** (status `pending`).
- **The helper browser (`goat-browser`, started with `npx`) failed in the stripped env:** there was no Node on that
  `PATH`. So the environment must come from the member's shell (5.3).

**Mid-turn messages**
- A message sent while a tool was running was folded into the running turn: Claude read it after the tool finished,
  and only one `result` came back.

**Progress**
- No todo or task tools exist in `-p` mode: `TodoWrite` and `TaskCreate` were not found. Progress can't come from
  them.
- Bash `tool_use` blocks carry a human `description` ("Waiting twenty seconds"). `system`/`task_started` and
  `task_notification` lines also carry it.

**From the docs (context7)**
- Auto mode is on every plan. When it is unavailable, the session starts in Manual, and `init.permissionMode` then
  isn't `"auto"`.
- In `-p`, permission prompts can only be answered by an MCP `--permission-prompt-tool` or an SDK host. There is no
  documented raw stdio form, so this design doesn't use one.

### 5.3 The engine (new `app/src/chat.mjs`)

**Finding the binary** (pure function, tested). Use the first that exists:
1. The newest version folder under `~/Library/Application Support/Claude/claude-code/`, compared as numbers per dot
   part, then any `<hash>/claude.app/Contents/MacOS/claude` inside it.
2. `~/.local/bin/claude`.
3. `/opt/homebrew/bin/claude`.
4. `/usr/local/bin/claude`.

If none exists, or `os.platform()` isn't `darwin`, the chat is unavailable (5.7).

**Sign-in check**
- On first open of the chat panel, run `<bin> auth status` with `exec` and parse the JSON.
- If `loggedIn` is false, the panel shows «Claude-д нэвтрэх». It runs `<bin> auth login` (this should open the
  browser); after it exits, check again.
- *Verify in T23* (a fresh macOS user who only has the desktop app). If `auth login` needs a terminal, run it in
  `desktop.pty` instead.

**Process**
- **Environment.** Once per app load, capture the member's real shell environment:
  - run `exec('$SHELL -ilc env')` with a 10 s timeout, falling back to `/bin/zsh`. An interactive login shell loads
    the profile line that sources `keys.env` (`KIE_API_KEY`, `ELEVENLABS_API_KEY`) and an nvm or Homebrew Node.
  - Remove every `ANTHROPIC_*` and `CLAUDE_CODE_USE_*` variable (an API key, a gateway `ANTHROPIC_BASE_URL`, a cloud
    provider), so the chat always runs on the member's Claude plan, like the desktop app. `CLAUDE_CODE_OAUTH_TOKEN`
    stays.
  - Append `~/.local/bin` (for `uv` and the finder), `/opt/homebrew/bin` and `/usr/local/bin` to `PATH` if they are
    missing.
  - If the capture fails, use `HOME`, `USER` and that fixed `PATH`, and say in the panel that AI video keys may be
    missing.
- **Spawn** on the member's first send, not on open:
  - cwd is `desktop.os.homedir() + "/.goat-academy"`;
  - args are the command in 5.2, plus `--append-system-prompt <APP_NOTE>`, plus `--resume <id>` when `chat.json` has
    today's session.
- **APP_NOTE** (English; Claude answers the member in Mongolian anyway):
  - "You are running inside the GOAT студи app chat, not the Claude Code window."
  - "The app shows waiting questions (cards with `waiting_on`) and approvals itself. Never ask those in chat, and
    never move a card to approved unless autonomy is on in state.json (then follow goat-make)."
  - "Ignore session-start notes that tell you to ask about waiting posts; the app shows those."
  - "Ask in chat only what the step in front of you needs right now (for example the filming yes or no), one short
    question at a time."
  - "Claude's built-in browser isn't available here. If a step needs it (logging in, research reads, audits, uploads
    when `upload_browser` is `builtin`) or is updating the GOAT студи app (goat-studio), stop that step and reply with
    exactly `NEEDS_CLAUDE_CODE: <skill>`."
  - "Keep replies short and in Mongolian."
  - (R16, 10 Dec: the autonomy clause, the session-start line and `goat-studio` were added after the final review.
    `tests/app-chat.test.mjs` checks that this quote matches `APP_NOTE` in `app/src/chat.mjs`.)
- **One session per day (my call).** `chat.json` stores `session_date`. On the first send of a new day, start a new
  session (no `--resume`), so each turn doesn't carry weeks of history. A process still alive from yesterday is ended
  first when idle (stdin end, then kill), and the day's greeting is added.
  - The panel still shows the old messages, with a thin «Шинэ өдөр» divider.
  - Claude's memory of the business lives in files (cards, `taste.md`, `profile.md`), not in the chat.
- Keep the process running between turns, and reuse it for every send.
- Read stdout line by line. Lines can split across chunks, so buffer up to `\n`.
- On `init`:
  - save `session_id` to `~/.goat-academy/chat.json`;
  - if `permissionMode !== "auto"`, stop the process and show the fallback (5.7) with the line "Claude энд автоматаар
    ажиллах боломжгүй байна".
- On exit:
  - mark the chat idle;
  - the next send respawns with `--resume`;
  - an exit before `init` (a bad `--resume` id, a refused flag) drops `session_id` and shows the Claude Code button
    (5.7), so the same failing resume doesn't repeat all day.
- On a `result` with `is_error`, show the error line. If its text matches `/login|logged in|auth|token/i`, also end the
  process and show the sign-in check.
- `chat.json` keeps `turn_at` (a turn's send) and `ended_at` (a result, our stop, or an exit). A turn still open when
  the app loads (`turn_at > ended_at`) reads as «Зогссон».

**Stop button**
- Shown only while Claude is working.
- It always asks first: "Зогсоох уу? Одоогийн алхам тасарна."
- If `progress.json` has `paid: true` (5.5), the question also says that a paid AI render or upload is running, and
  that stopping can waste it.
- On yes, it kills the process (SIGINT, then SIGKILL after 3 s). The session stays saved, and the next send resumes it.

**Only one run at a time**
- If `progress.json` was written after this app's last turn ended (`ended_at`), is under 15 minutes old, and no turn
  is running in this app, another Claude is working (the autopilot or the member's own Claude Code).
- Then «Хийх» and the other next-step buttons are disabled, with "Өөр Claude ажиллаж байна". Typed messages still go.

**`NEEDS_CLAUDE_CODE: <skill>`** in a reply makes the panel show «Claude Code-д нээх» with `/<skill>` typed in
(`openClaudeCode`).

**`chat.json`** (app-owned; the engine never writes it):
`{ "session_id": "...", "session_date": "YYYY-MM-DD", "messages": [ {role: "me"|"claude"|"app", text, at} ] }`, keeping
the last 100 messages so the panel can redraw them on reopen.

### 5.4 The chat panel (right side, 370 px, as in mockup A)

**Header:** Claude, and a status of «Чөлөөтэй» (idle), «Ажиллаж байна» (working) or «Зогссон» (stopped).

**Messages**
- **Me:** right-aligned bubbles.
- **Claude:** plain text from `assistant` text blocks.
- **App lines:** the next-step offer and the waiting questions. These are generated locally and cost nothing. They are
  drawn as small cards with buttons, not as Claude's words, so it stays honest about who said what.

**Live activity**
- While working, one faint line under the last message shows the latest Bash `description`, or the tool name for other
  tools.
- It is replaced on each new tool call and cleared on `result`.

**Waiting questions** (cards with `status: waiting`)
- The app shows one at a time as an app card: "Асуулт 1 / 5", the post's hook and date, and `waiting_on`.
- The member's reply in the composer, while a question card is the active one, is saved with the existing
  `queueRequest({kind: "answer", card, text})`, the same path as today's answer box. It is **not** sent to Claude,
  per anti-goal 2.
- The chat then shows "Хадгаллаа", with a check icon, and the next question.
- A «Алгасах» link on the card makes the next message go to Claude instead.
- R18 (10 Dec): the composer also leaves question mode on Засах's prefill, a «Файл» line, or any message to or from
  Claude after question mode began. Only «Хариулах» or a «Хариулах» press on Өнөөдөр bring it back.

**Composer**
- A text box, a «Файл» button and a send button. The send button becomes a stop button while working.
- **File:** uses the existing `saveFootage` for the card in focus (the top card's post). Then add a line to the next
  message, for example "(p0001-д 2 файл нэмсэн)".
- **Typed mid-turn:** sent at once, and Claude reads it after its current step (spike fact). The input hint says so
  while working: "Claude одоогийн алхмаа дуусгаад уншина".

**Greeting**
- When the panel opens with no running process, the app adds one app card with the next step (5.6) and its button.
- At most one greeting per day. No Claude call happens.

### 5.5 Engine changes (`goat-make` + `cards.mjs`)

**Only this card**
- `goat-make` learns one rule: when the request or the message names a card id (`/goat-make p0001`, or a
  `make-card` request with `card` set), do only step 1 for that card's own requests, then make that one card, then
  stop.
- Plain `/goat-make` keeps making everything due in the next 7 days, as now. Saagii decided on 9 Dec that one press
  of «Хийх» makes one post.

**Log spend before a paid render**
- `goat-make` writes the `spend.md` row right **before** starting a paid `video-ai` render, not after.
- Then a stop or crash mid-render leaves the row, and resume takes the existing "paid, finish from `output/`" path
  instead of paying twice.

**Progress file**
- **New CLI:** `node scripts/cards.mjs progress <id> <n> <total> "<label>" [--paid]` writes
  `~/.goat-academy/progress.json` `{card, n, total, label, paid, at}`. `cards.mjs progress --clear` removes it.
- `--paid` is set for the steps of a paid AI render and for uploads.
- **`goat-make` SKILL.md** gets a rule:
  - write progress at each real step, with Mongolian labels, about 4–8 steps per post (read idea, hook, script, each
    slide or clip, render, save for approval);
  - clear it at the end, or on stopping.
- **The app** reads `progress.json` in its existing 5 s poll.
  - While a chat turn runs, it counts only a file written at or after that turn's send (`turn_at`). Otherwise it
    counts only a file written after the last turn ended (`ended_at`) and under 15 minutes old, so neither a stale
    file from a crashed run nor this app's own stopped run shows as "another Claude".
- This also works when the member runs `/goat-make` in Claude Code instead of the app.

### 5.6 The top card on Өнөөдөр: one next step (extends `today.mjs`, tested)

The rules are checked in order, and the first that matches wins:

1. **Working.**
   - When: a chat turn is running, or `progress.json` is fresh.
   - Shows: «Одоо хийгдэж байна», the card's hook (largest text), date, time, media and angle chip, a progress bar
     `n / total` with `label`, and the line "Дуусмагц энд гарч ирнэ, та батлах эсвэл засна."
   - With no progress file, it shows the bar empty and the live activity text instead.
2. **Draft ready.**
   - When: the oldest card in `draft`.
   - Shows: the preview (existing `readPreview`), «Батлах» (existing `setStatus` → approved), and «Засах», which
     focuses the composer with "p00NN-ийг засъя: " typed in.
3. **Approved, waiting to upload** (an existing nudge case).
   - Shows: «Байршуулах».
   - When `state.json` `upload_browser` is `"helper"`, it sends "p00NN-ийг байршуул (goat-schedule)" to Claude.
   - When it is `"builtin"`, it opens Claude Code with `/goat-schedule` (`openClaudeCode`), because the chat has no
     built-in browser.
3b. **Failed.**
   - When: a card due today or earlier in `failed`.
   - Shows: the failure note and «Дахин оролдох», which moves the card back to `approved` with the app's own free
     move (R17, 10 Dec; nothing goes to Claude). The next step then becomes «Байршуулах» by itself.
3c. **Waiting.**
   - When: today's card in `waiting`.
   - Shows: its question line and «Хариулах», which scrolls the chat to that question's card.
4. **Not made.**
   - When: the earliest `idea` card dated today or earlier. Otherwise the next `idea` card within 3 days.
   - Shows: "Өнөөдрийн пост хийгдээгүй байна" (or the date), the hook, and «Хийх», which sends `/goat-make <id>` to
     Claude.
5. **Day done.**
   - When: today's card is posted or scheduled, or there is none.
   - Shows: the countdown to the next post (as in today's «Дараагийн пост» card), with «Маргаашийнхыг хийх», which
     sends `/goat-make <next idea id>`.

**Other screen changes**
- Next to the top card: the existing «Дараагийн пост» and «Сарын явц» cards, then the week strip. The week strip marks
  today's card "Хийгдэж байна" while rule 1 holds, and marks days with waiting cards «Асуулт».
- The answer box leaves Өнөөдөр, because questions live in the chat now.
- The top bar's «Дараагийнхыг хийх» button is removed, since the top card and the chat replace it.

### 5.7 When the chat can't run

If any of these hold, the panel shows one line saying why, plus today's «Claude Code-д нээх» button
(`openClaudeCode`, which opens `claude://code/new?q=/goat-make`):
- no binary was found;
- not macOS;
- full access is not granted;
- auto mode is unavailable;
- spawn fails.

Request files and the hook keep working, so nothing is lost.

### 5.8 Keep Claude running when the window closes

- Add `"menu-bar"` to the manifest permissions in `app/studio.html`.
- On load, `desktop.tray.set`:
  - icon: the goat as a template PNG;
  - title while working: `n/total`, or «…» with no progress file;
  - menu: «Нээх» (`window.show()`) and «Зогсоох» (only while working).
- With a tray item on macOS, closing the window only hides it, so the process lives on.
- **If menu-bar is denied:** the window close runs as before. While a turn runs, the panel shows "Цонхыг хаавал Claude
  зогсоно" under the composer.

### 5.9 Size and install

- **Ruling R18:** the app size cap goes from 160 KB to **175 KB** (`app/scripts/check-size.mjs`, and step 2 of the
  goat-studio SKILL). R18b (10 Dec): **180 KB** after the final-review fixes.
  - Why: the chat adds roughly 8–14 KB; removing the answer box and the top button gives a little back.
  - The cap only limits how much the member's Claude reads while publishing the app.
- **goat-studio SKILL:**
  - the install and update steps mention the new menu-bar permission;
  - "every update asks for access again" stays.
- **Publishing:** publish once at the end, because every publish resets his full-access grant.

### 5.10 Tests (node, alongside the 93 existing)

- `findClaudeBinary(listing)`: newest version wins; numeric compare (2.1.335 > 2.1.99); fallbacks; non-darwin gives
  null.
- `parseStream(chunks)`: split lines, the init id and permission mode, assistant text, tool descriptions, result
  (including `is_error`).
- `nextStep(board, progress, running, now)`: each rule in 5.6, and the order between them.
- `cards.mjs progress`: write, clear, bad arguments.
- Answer routing: while a question card is active, sends go to `queueRequest`, not to stdin.
- `cleanEnv(raw)`: drops the Anthropic keys, adds the missing PATH dirs, and parses `env` output with `=` inside
  values.
- Session per day: same day → `--resume`; new day → no `--resume`.
- `NEEDS_CLAUDE_CODE: <skill>` detection in a reply.
- The one-run lock: fresh `progress.json` with no local turn → buttons disabled.

**Manual, on Saagii's Mac after one publish:**
- the panel spawns Claude from the installed app;
- one full `/goat-make` from «Хийх» shows live progress;
- stop and resume both work;
- closing the window keeps the tray and the work going.

## 6. My calls (check these)

1. **The greeting and next step are made by the app, not by Claude.** Opening the app costs nothing.
2. **Answers to waiting questions are saved as request files, not sent to Claude.** They can't derail a running job,
   and they use the same path as today.
3. **App-made lines are drawn as cards, not as Claude's words.**
4. **Progress comes from a small file the skill writes**, not from the chat stream. It also works from Claude Code, and
   there is no todo tool in `-p`.
5. **No permission-prompt handling.** We rely on auto mode, and fall back to Claude Code when it is off.
6. **Stop = kill the process and resume next time.** There is no undocumented control protocol.
7. **Menu-bar item, so closing the window doesn't kill Claude.**
8. **Size cap 175 KB (R18).**
9. **Plain-text Claude replies.**
10. **`chat.json` keeps the last 100 messages for redraw.**
11. **The chat is Mac only for now.** Windows gets the fallback.
12. **The chat runs with the member's real shell environment**, minus any Anthropic API key, so the AI video keys,
    Node and `uv` work, and usage always bills the member's plan.
13. **Claude is told it's inside the app** (APP_NOTE). It leaves waiting questions and approvals to the app, and hands
    built-in-browser steps to Claude Code.
14. **One Claude session per day.** The panel history stays continuous.
15. **Stop always asks first**, with a stronger warning during paid work. The spend row is written before a paid render.
16. **One run at a time:** while another Claude is working, the next-step buttons are disabled.
17. **Uploads go through the chat only for `upload_browser: "helper"` members.** `"builtin"` members get «Claude
    Code-д нээх».

(Builder check, 9 Dec: questions 1 and 3–7 were settled as calls 12–17 above.)

**Decided by Saagii (9 Dec):**
- approach A (the app runs Claude Code itself);
- layout A (chat on the right);
- «Хийх» = just that one post;
- the design is approved.

## 7. Left to the builder

- The exact JSON line shapes beyond those in 5.2. Capture one real run, and don't guess.
- Whether a slash command like `/goat-make p0001` works as stdin content in `-p` stream-json. If not, send plain text
  that names the skill: "goat-make-ийг p0001 дээр ажиллуул".
- The tray icon PNG (from the existing terracotta goat, drawn as a black template).
- Component split, styling details and Mongolian microcopy, in the style of the existing views (shadcn, lucide, no
  emojis).

## 8. Risks

- **Spawn from inside the installed app is untested.** The API is documented, but there is no live proof yet. It is
  the first manual check.
- **Members who never signed in to Claude Code in a terminal** may find the bundled binary signed out. The sign-in
  button handles it only if `auth login` works outside a terminal (T23).
- **Usage:** each chat turn spends the member's plan, the same as Claude Code.
- **Every republish reloads the page, and that kills a running chat turn.** Publish once, and only when no job runs.
- **The shell env capture can hang or print junk** if a member's profile is unusual. It has a 10 s timeout and the
  fixed-env fallback.
- **Path drift:** the bundled path layout may change with desktop updates. Discovery reads the folders instead of
  hard-coding a version.
