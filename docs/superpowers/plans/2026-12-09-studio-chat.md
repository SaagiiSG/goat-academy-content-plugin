# Studio Chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put one Claude chat inside the GOAT студи app. The app runs Claude Code itself, so the member sees work
happen. Өнөөдөр's top card always shows one next step.

**Architecture:**
- **Engine:** the installed artifact app spawns the bundled `claude` binary as one long-lived
  `claude -p --input-format stream-json --output-format stream-json` process, through `desktop.childProcess.spawn`.
- **Pure logic:** binary discovery, env cleaning, stream parsing and next-step rules live in plain `.mjs` files that
  `node --test` imports.
- **React:** a `ChatPanel` on the right and a rewritten Өнөөдөр top card render them.
- **Engine side:** `goat-make` and `cards.mjs` gain a progress file and an "only this card" rule.

**Tech Stack:** React 18 + shadcn (base-nova) + lucide + Tailwind 4, built to one HTML file with Vite and
vite-plugin-singlefile. Plain ESM `.mjs` for logic. Tests use `node --test`. The engine CLI is Node 22+.

**Spec:** `docs/superpowers/specs/2026-12-09-studio-chat-design.md`. Read it first: every "5.x" below points into it.

## Global Constraints

- **Branch** `v1-brain`. Commit after each task. **Never push.**
- **Never commit** `app/.dev-real.json` or anything under `.superpowers/`. The repo is public.
- **UI language is Mongolian.** Marketing terms stay English (hook, angle). No emojis: use lucide icons. Use the
  shadcn components already in `app/src/components/ui/`, and never hand-roll a component that exists there. Every
  member-facing string goes in `app/src/copy.ts`.
- **Build size:** `studio.html` ≤ **179200 bytes (175 KB)**, and no line over 2,000 characters. Check with
  `cd app && npm run build && npm run check`.
- **Spawn command:** `<bin> -p --input-format stream-json --output-format stream-json --verbose --permission-mode auto
  --append-system-prompt <APP_NOTE>`, plus `--resume <session_id>` only when `chat.json` `session_date` is today.
- **One stdin line per user message:** `{"type":"user","message":{"role":"user","content":"<text>"}}` followed by
  `\n`.
- **Workspace:** `cwd` is `desktop.os.homedir() + "/.goat-academy"`. Files in `~/.goat-academy`:
  - `chat.json` is app-owned: `{session_id, session_date, greeted, messages[]}`, at most 100 messages;
  - `progress.json` is engine-owned: `{card, n, total, label, paid, at}`.
- **Progress counts as fresh** while a chat turn runs, or when `at` is less than **15 minutes** old.
- **The chat is macOS only** (`os.platform() === "darwin"`). Everything else gets the fallback (spec 5.7).
- **Engine `by`** for CLI writes from skills is `claude`.

## Review Focus

1. **The Claude process dies without a `result`** (a crash, or killed by the OS). The panel must leave "working",
   show «Зогссон», and the next send must respawn with `--resume`. → Task 3 test
   `exit without result goes to stopped, next send resumes`.
2. **Stream lines split across chunks, and non-JSON stdout lines** (hook echoes). They must be buffered or skipped,
   never crash the panel. → Task 2 test `lineSplitter joins split lines and skips non-JSON`.
3. **A missing or corrupt `chat.json`** must start a fresh chat, never a blank or broken panel. → Task 3 test
   `corrupt chat.json starts fresh`.
4. **A double press or a fast second send before the process is up** must start one process only, with both messages
   on its stdin. → Task 3 test `two sends before init spawn once`.
5. **A member's shell profile prints text, or has multi-line values.** The env capture must still parse, or fall back
   with the warning. → Task 2 test `cleanEnv ignores profile noise and keeps multi-line values`.

---

### Task 1: Engine: progress file, only-this-card, spend before render

**Files:**
- Modify: `scripts/cards.mjs` (`opts()` flags; a new `progress` branch in `main()`; the usage line)
- Modify: `skills/goat-make/SKILL.md` (Step 1 table, Step 2, Step 3 "Never pay twice", Step 4 spend line, a new
  "Progress" rule)
- Test: `tests/progress-cli.test.mjs`

**Interfaces:**
- Produces: CLI `cards.mjs progress <id> <n> <total> <label> [--paid]` writes `$GOAT_HOME/progress.json`
  `{card, n:number, total:number, label, paid:boolean, at:ISO}` atomically with `writeJsonAtomic`.
  `cards.mjs progress --clear` removes it; this is a no-op exit 0 if it is missing.

- [ ] **Step 1: Write the failing tests** in `tests/progress-cli.test.mjs`, using the `run(tmp, args)` helper
  pattern from `tests/cards-cli.test.mjs`:
  - `progress writes the file`: `run(tmp, ["progress","p0001","3","7","Слайд зурж байна"])` gives status 0. The JSON
    has `card:"p0001", n:3, total:7, label:"Слайд зурж байна", paid:false`, and `at` parses as a date.
  - `--paid sets paid`: the same call with `--paid` gives `paid:true`.
  - `--clear removes it`: after a write, `run(tmp,["progress","--clear"])` gives status 0 and the file is gone. A
    second `--clear` also gives 0.
  - `bad args exit 1`: `["progress","p0001","x","7","L"]`, `["progress","p0001","8","7","L"]` (n > total) and
    `["progress"]` each give status 1, with stderr matching `/usage: progress/`.
- [ ] **Step 2: Run** `node --test tests/progress-cli.test.mjs`. Expected: FAIL, because the usage error lists no
  `progress`.
- [ ] **Step 3: Implement.**
  - In `opts()`, add boolean flags `--paid` → `o.paid` and `--clear` → `o.clear`.
  - Add a `progress` branch:
    - validate that `n` and `total` are integers and `1 ≤ n ≤ total`;
    - write with `writeJsonAtomic(join(home,"progress.json"), …)`;
    - on `--clear`, `unlink` and ignore `ENOENT`.
  - Add `progress` to the final usage string.
- [ ] **Step 4: Run** `node --test tests/*.test.mjs`. Expected: all pass (93 + 4).
- [ ] **Step 5: Edit `skills/goat-make/SKILL.md`.** Keep the existing voice: English rules, Mongolian member text.
  - **Step 1 table:** add a row ``| `make-card` | Make `card` only (steps 3-7), even if it is not due yet |``.
  - **New paragraph at the top of Step 2:**
    > "**Only this card.** When the message that started you names a card id (`/goat-make p0007`, or `goat-make` with
    > an id from the GOAT студи chat), do step 1 only for requests about that card, then make that one card (steps
    > 3-7), then stop. Don't list or make other due cards. Plain `/goat-make` works as below."
  - **Step 3, "Never pay twice":** add
    > "Write the `spend.md` row right **before** you start a paid render, not after, so a stopped or crashed render
    > still counts as paid."
  - **Step 4:** change "is logged to `spend.md` right after" to "was logged to `spend.md` right before it started
    (step 3)".
  - **New `## Progress` section, before Step 3:**
    > "While you make a card, keep the GOAT студи app's progress bar honest. Run
    > `node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs" progress <id> <n> <total> "<Mongolian label>"` at each real
    > step (read the idea, hook, script, each slide or clip, render, saved for approval; about 4-8 steps). Add
    > `--paid` while a paid AI render or an upload runs. Run `progress --clear` when the card is done, when you stop,
    > or when it goes to `waiting`."
- [ ] **Step 6: Run** `claude plugin validate .` from the repo root. Expected: passes.
- [ ] **Step 7: Commit:**
  `git add scripts/cards.mjs skills/goat-make/SKILL.md tests/progress-cli.test.mjs && git commit -m "feat(engine): progress file, only-this-card, spend before paid render"`,
  with the attribution trailer.

### Task 2: Chat logic (pure)

**Files:**
- Create: `app/src/chat.mjs`
- Test: `tests/app-chat.test.mjs`

**Interfaces:**
- Produces, all exported from `app/src/chat.mjs`:
  - `APP_NOTE: string`: the five sentences of spec 5.3 "APP_NOTE", verbatim, joined with spaces.
  - `ENV_CMD: string`: the shell text `"${SHELL:-/bin/zsh}" -ilc 'printf "__GOAT_ENV__\0"; env -0'`. That is an
    interactive login shell printing a marker, then the NUL-separated `env`. Escape it correctly in the JS string, and
    don't let JS interpolate `${SHELL...}`.
  - `cleanEnv(raw: string, home: string): Record<string,string> | null`:
    - returns `null` if the `__GOAT_ENV__\0` marker is missing;
    - parses only what follows the marker, splitting on `\0` and at the first `=`;
    - drops `ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN`;
    - appends any of `${home}/.local/bin`, `/opt/homebrew/bin`, `/usr/local/bin` that are missing from `PATH`.
  - `FALLBACK_ENV(home: string, user: string): Record<string,string>`: `HOME`, `USER`, and
    `PATH=/usr/bin:/bin:/usr/sbin:/sbin:${home}/.local/bin:/opt/homebrew/bin:/usr/local/bin`.
  - `findClaudeBinary(fs, home: string, platform: string): Promise<string|null>`. `fs` has the `exists` and
    `readdir` shape of `desktop.fs`. It returns:
    - `null` unless `platform === "darwin"`;
    - otherwise the first path that exists, in this order:
      1. the newest version folder under `${home}/Library/Application Support/Claude/claude-code/`, compared as
         numbers per dot part, then the first `<hash>/claude.app/Contents/MacOS/claude` in it;
      2. `${home}/.local/bin/claude`;
      3. `/opt/homebrew/bin/claude`;
      4. `/usr/local/bin/claude`.
  - `lineSplitter(): (chunk: string) => object[]`: buffers up to `\n` and returns the parsed objects. A line that
    isn't JSON is skipped.
  - `toUpdate(ev: object): Update | null`, where `Update` is one of:
    - `{type:"init", sessionId:string, auto:boolean}`;
    - `{type:"text", text:string}`, from the joined text blocks of an `assistant` event;
    - `{type:"activity", text:string}`, from a `tool_use` block: `input.description` if set, else the tool `name`;
    - `{type:"result", error:boolean, text:string}`, where `error` is `is_error === true || subtype !== "success"`.
    Everything else gives `null`.
  - `needsClaudeCode(text: string): string | null`: the skill from a `NEEDS_CLAUDE_CODE: <skill>` line, else `null`.
  - `spawnArgs(chat: {session_id?:string, session_date?:string}, today: string): string[]`: the global spawn
    command's args, without the binary.

- [ ] **Step 1: Write the failing tests** in `tests/app-chat.test.mjs`:
  - `findClaudeBinary picks the newest version`:
    - a fake fs with folders `2.1.99/aa/…/claude` and `2.1.335/bb/…/claude` returns the `2.1.335/bb` path;
    - with no Application Support folder and `/opt/homebrew/bin/claude` present, it returns `/opt/homebrew/bin/claude`;
    - with `platform "win32"` it returns `null`.
  - `cleanEnv ignores profile noise and keeps multi-line values`: the raw input is
    `"Welcome!\n__GOAT_ENV__\0PATH=/usr/bin\0KIE_API_KEY=k\0ANTHROPIC_API_KEY=x\0NOTE=a\nb\0"`. Expect:
    - `KIE_API_KEY === "k"`;
    - `NOTE === "a\nb"`;
    - no `ANTHROPIC_API_KEY`;
    - `PATH === "/usr/bin:/h/.local/bin:/opt/homebrew/bin:/usr/local/bin"` for home `/h`;
    - `cleanEnv("no marker", "/h") === null`.
  - `lineSplitter joins split lines and skips non-JSON`: feeding `'{"a":'`, then `'1}\nhook says hi\n{"b"'`, then
    `':2}\n'` gives `[]`, then `[{a:1}]`, then `[{b:2}]`.
  - `toUpdate maps init, text, tool, result`:
    - init with `permissionMode:"auto"` → `auto:true`, and `"default"` → `auto:false`;
    - an assistant message with two text blocks → their joined text;
    - a Bash `tool_use` with `description:"Waiting"` → `{type:"activity",text:"Waiting"}`;
    - `result` with `is_error:true` → `error:true`;
    - a `rate_limit_event` → `null`.
  - `needsClaudeCode`: `"x\nNEEDS_CLAUDE_CODE: goat-schedule"` → `"goat-schedule"`, and `"hi"` → `null`.
  - `spawnArgs resumes only today`: today's session includes `["--resume","S"]`; yesterday's session and an empty
    `{}` do not. Every case includes `"--permission-mode","auto"` and `"--append-system-prompt", APP_NOTE`.
- [ ] **Step 2: Run** `node --test tests/app-chat.test.mjs`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `app/src/chat.mjs` to these signatures. Plain JS with JSDoc types, like `data.mjs`.
- [ ] **Step 4: Run** `node --test tests/*.test.mjs`. Expected: all pass.
- [ ] **Step 5: Commit:** `feat(app): chat logic (binary, env, stream parsing)`.

### Task 3: Chat runtime over the desktop API

**Files:**
- Create: `app/src/chat-run.mjs`
- Modify: `app/src/data.mjs`: `loadBoard` also returns `progress` (the parsed `progress.json`, or `null`)
- Test: `tests/app-chat-run.test.mjs`; add one case to `tests/app-data.test.mjs`

**Interfaces:**
- Consumes: everything Task 2 produces; `HOME` from `data.mjs`.
- Produces, from `app/src/chat-run.mjs`, `createChat(desktop, onChange: (s: ChatState) => void, now = () => new Date()): Chat`:
  - `Chat` = `{ state(): ChatState, check(): Promise<void>, send(text: string): Promise<void>, stop(): Promise<void>, signIn(): Promise<void>, greet(): void }`
  - `ChatState` = `{ status: "checking"|"idle"|"working"|"stopped"|"signedOut"|"unavailable", reason: ""|"noBinary"|"notMac"|"noAuto"|"spawnFail", envWarn: boolean, messages: Msg[], activity: string, needsCode: string|null }`
  - `Msg` = `{ role: "me"|"claude"|"app", text: string, at: string, kind?: "next" }`
- Produces, from `data.mjs`: `Board.progress: {card,n,total,label,paid,at} | null`.

**Behaviour** (spec 5.3 and 5.4):

**`check()`**
- Reads `chat.json`. A missing or bad file means a fresh `{messages:[]}`.
- Finds the binary. If there is none, sets `unavailable` with `noBinary` or `notMac`.
- Runs `exec(\`"${bin}" auth status\`)` and parses the JSON. `loggedIn:false` → `signedOut`, otherwise `idle`.
- Runs `ENV_CMD` once (timeout 10000) → `cleanEnv`. On `null`, it uses `FALLBACK_ENV` and sets `envWarn:true`.

**`send(text)`**
- Appends `{role:"me"}`.
- If no process is up, spawns one. Only one spawn at a time: a pending spawn promise is reused.
- Writes the stdin line and sets `working`.

**Events**
- `init` saves `session_id` and today's `session_date` into `chat.json`.
- `init` with `auto:false` kills the process and sets `unavailable/noAuto`.
- `text` appends `{role:"claude"}`, and sets `needsCode` when `needsClaudeCode` matches.
- `activity` sets `activity`.
- `result` sets `idle` and clears `activity`. If `error` and nothing was said, it appends the result text as
  `claude`.

**Process exit**
- With no result while working → `stopped`. The next `send` respawns, and `spawnArgs` adds `--resume` for today's
  session.
- Spawn `error` → `unavailable/spawnFail`.

**`stop()`**
- `kill("SIGINT")`, then `kill("SIGKILL")` after 3000 ms if it is still alive. Status becomes `stopped`.
- `stop()` does not confirm; the panel asks first.

**`signIn()`**
- `exec(\`"${bin}" auth login\`, {timeout: 300000})`, then `check()`.

**`greet()`**
- If `greeted !== today`, appends `{role:"app", kind:"next", text:""}` and sets `greeted`.

**Saving `chat.json`**
- Written after every message change: keep the last 100 messages, write to `chat.json.tmp`, then `fs.rename`.

- [ ] **Step 1: Write the failing tests** in `tests/app-chat-run.test.mjs`.
  - **Fake desktop:** an in-memory `fs` (like `tests/app-data.test.mjs` uses) and `os.homedir()→"/h"`,
    `os.platform()→"darwin"`.
  - **Fake `childProcess.exec`:**
    - `auth status` returns `{"loggedIn":true}`;
    - `ENV_CMD` returns a marker env.
  - **Fake `childProcess.spawn`:** returns an object whose `stdout.on("data")` the test drives. It records the args
    and stdin writes.
  - Tests:
    - `two sends before init spawn once`: `send("a"); send("b")` before any stdout → `spawn` called once, and stdin
      got two lines whose `message.content` is `"a"` then `"b"`.
    - `init saves the session, text and result update state`: drive the init, assistant-text and result lines.
      `chat.json` gets `session_id` and today's `session_date`, the messages end with `{role:"claude"}`, and the
      status is `idle`.
    - `exit without result goes to stopped, next send resumes`: after init, fire `exit` with no result → `stopped`.
      Then `send("x")` → the second spawn's args contain `--resume` and the saved id.
    - `noAuto stops the process`: init with `permissionMode:"default"` → `kill` called, and the state is
      `unavailable/noAuto`.
    - `corrupt chat.json starts fresh`: `chat.json` holds `"{oops"` → `check()` resolves, `messages` is `[]`, and the
      status is `idle`.
    - `signed out`: auth status `{"loggedIn":false}` → `signedOut`.
    - `greet once a day`: `greet(); greet()` → one `kind:"next"` message. With `now` advanced a day,
      `greet()` → two.
    - `100-message cap`: 105 sends → `chat.json` messages length 100.
  - In `tests/app-data.test.mjs`, add `loadBoard returns progress`: a fixture `progress.json` gives that object, and
    a missing file gives `null`.
- [ ] **Step 2: Run** `node --test tests/app-chat-run.test.mjs tests/app-data.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** `createChat` in `app/src/chat-run.mjs`, and the `progress` read in `loadBoard` (`try`,
  `null` on any error).
- [ ] **Step 4: Run** `node --test tests/*.test.mjs`. Expected: all pass.
- [ ] **Step 5: Commit:** `feat(app): chat runtime (one Claude process, resume, stop, sign-in)`.

### Task 4: Next-step rules

**Files:**
- Modify: `app/src/today.mjs` (add `freshProgress` and `nextStep`; `heroCards` stays for now and is removed in
  Task 6)
- Test: `tests/app-today.test.mjs`

**Interfaces:**
- Produces:
  - `freshProgress(progress, running: boolean, now: Date): Progress | null`: returns `progress` when `running`, or
    when `now - at < 15 min`. Otherwise `null`.
  - `nextStep(cards, { progress, running, state, now }): Step`, where `Step` =
    `{ kind: "working"|"draft"|"upload"|"failed"|"waiting"|"make"|"done", card: Post|null, progress: Progress|null, locked: boolean, send: string, code: string }`:
    - `send` is the stdin text for the primary button, or `""`;
    - `code` is the prompt for `openClaudeCode`, or `""`;
    - `locked` = `kind === "working" && !running`.

**The rules, in spec 5.6 order** (cards arrive date-sorted; "today" = the local `ymd(now)`):
1. **working**: when `freshProgress` is not null, or `running`. `card` = the card named in `progress.card`, if found.
2. **draft**: the oldest `draft`.
3. **upload**: the oldest `approved` card that the session hook would nudge. That is the same filter as
   `hooks/session_start.mjs` lines 88-90: `date <= today+10` and some `uploaded` event that is `null` with
   `canUpload(state, e, now).ok`.
   - `state.upload_browser === "helper"` → `send = \`${id}-ийг байршуул (goat-schedule)\``.
   - Otherwise → `code = "/goat-schedule"`.
4. **failed**: the oldest `failed` card dated on or before today. `send = \`${id}-ийг дахин оролд\``.
5. **waiting**: today's `waiting` card. No `send` (the panel scrolls to its question).
6. **make**: the earliest `idea` card dated on or before today; otherwise the first `idea` card within 3 days.
   `send = \`/goat-make ${id}\``.
7. **done**: `card` = the next `idea` card after today (or `null`). `send = card ? \`/goat-make ${id}\` : ""`.

- [ ] **Step 1: Write the failing tests** in `tests/app-today.test.mjs`. There is one test per rule, plus these:
  - `working beats draft`;
  - `stale progress is ignored`: `at` 16 minutes old and `running:false` → not working;
  - `locked only when another Claude works`: fresh progress and `running:false` → `locked:true`; `running:true` →
    `locked:false`;
  - `upload builtin opens Claude Code`: `code === "/goat-schedule"` and `send === ""`;
  - `make picks today's idea, then within 3 days, else done`;
  - `send text`: the make step for `p0007` has `send === "/goat-make p0007"`.
- [ ] **Step 2: Run** `node --test tests/app-today.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** both functions in `today.mjs`.
- [ ] **Step 4: Run** `node --test tests/*.test.mjs`. Expected: all pass.
- [ ] **Step 5: Commit:** `feat(app): one next step for Өнөөдөр`.

### Task 5: Chat panel UI and layout

**Files:**
- Create: `app/src/components/ChatPanel.tsx`
- Modify:
  - `app/src/App.tsx`: owns the `createChat` instance; two-column layout (views on the left, panel on the right at
    `w-[370px]`, border-l, full height under the drag strip);
  - `app/src/copy.ts`: a new `t.chat` block, listed below;
  - `app/src/components/types.ts`: `ViewProps` gains `chat: ChatHooks`;
  - `app/src/dev-mock.ts`: a fake `childProcess.exec`/`spawn` and `os` (see Step 3).

**Interfaces:**
- Consumes: `createChat` and `ChatState` (Task 3), `nextStep` (Task 4), and the existing `onAct(c,"answer",text)` and
  `onAct(c,"footage","",files)` from `App.tsx`.
- Produces: `ChatHooks` = `{ running: boolean, activity: string, progress: Progress|null, send(text: string): void, prefill(text: string): void, openCode(prompt: string): void, focusQuestion(id: string): void }`.
  App builds it from the chat state, `board.progress`, `openClaudeCode` and panel refs. Task 6's TodayView uses it.

**The panel** (spec 5.4; mockup A):

**Header**
- The «Claude» title, the status word, and a small colour dot: muted when idle, `--ok` green when working, primary
  when stopped.

**Messages**
- The list scrolls and sticks to the bottom.
- `me`: a right-aligned bubble (`bg-accent`).
- `claude`: plain text with `whitespace-pre-wrap`.
- `app` with `kind:"next"`: renders the live `nextStep` as a small Card with its primary button. That button uses the
  same action as the top card in Task 6, and it is disabled when `locked`.

**Questions**
- Waiting cards (`status==="waiting"`, date order) show one at a time after the messages, as a Card: "Асуулт {i} / {n}",
  the date and hook, `waiting_on` in bold with a left border in `--angle-3`, and «Алгасах».
- While a question is active, a send calls `onAct(card,"answer",text)`, never `chat.send`. Then it appends the local
  line "Хадгаллаа" with a lucide `Check` icon (not saved to `chat.json`) and moves to the next question.
- «Алгасах» makes the next send go to Claude.
- `focusQuestion(id)` makes that card's question the active one and scrolls to it.

**Activity**
- While `working`: one muted line under the messages, showing `activity`.

**Composer**
- A shadcn `Textarea`.
- **«Файл»** is a hidden `input[type=file]`. It calls `onAct(topCard,"footage","",files)` for the card in
  `nextStep(...).card`; if there is none, it is disabled. It prefixes the next message with
  `(${id}-д ${files.length} файл нэмсэн) `.
- **The send button** (lucide `ArrowUp`) becomes **«Зогсоох»** (lucide `Square`) while `working`.
- **Stop** asks with the shadcn `AlertDialog`, using the text in `t.chat.stopAsk`, plus `t.chat.stopPaid` when
  `progress?.paid`.
- The placeholder is `t.chat.ph`, or `t.chat.phBusy` while working.

**Fallback and notices** (spec 5.7, 5.8)
- `unavailable`: the reason line, plus «Claude Code-д нээх» → `openClaudeCode(desktop,"/goat-make")`.
- `signedOut`: «Claude-д нэвтрэх» → `chat.signIn()`.
- `needsCode`: the same «Claude Code-д нээх» with `/<skill>`.
- `envWarn`: `t.chat.envWarn` once at the top.

**When the panel calls `greet()`:** on mount, after `check()` resolves with `idle`.

**`t.chat` strings** (exact):

| key | text |
|---|---|
| `title` | `Claude` |
| `idle` | `Чөлөөтэй` |
| `working` | `Ажиллаж байна` |
| `stopped` | `Зогссон` |
| `ph` | `Claude-д бичих…` |
| `phBusy` | `Claude одоогийн алхмаа дуусгаад уншина` |
| `file` | `Файл` |
| `send` | `Илгээх` |
| `stop` | `Зогсоох` |
| `stopAsk` | `Зогсоох уу? Одоогийн алхам тасарна.` |
| `stopPaid` | `Төлбөртэй AI бичлэг эсвэл байршуулалт явж байна. Зогсоовол дэмий үрэгдэж магадгүй.` |
| `q` | `Асуулт` |
| `skip` | `Алгасах` |
| `saved` | `Хадгаллаа` |
| `newDay` | `Шинэ өдөр` |
| `signIn` | `Claude-д нэвтрэх` |
| `signedOut` | `Claude Code-д нэвтрээгүй байна.` |
| `openCode` | `Claude Code-д нээх` |
| `noBinary` | `Энэ компьютер дээр Claude Code олдсонгүй.` |
| `notMac` | `Чат одоогоор зөвхөн Mac дээр ажиллана.` |
| `noAuto` | `Claude энд автоматаар ажиллах боломжгүй байна.` |
| `spawnFail` | `Claude-г эхлүүлж чадсангүй.` |
| `envWarn` | `AI бичлэгийн түлхүүр олдохгүй байж магадгүй.` |
| `locked` | `Өөр Claude ажиллаж байна` |
| `closeWarn` | `Цонхыг хаавал Claude зогсоно` |

**The «Шинэ өдөр» divider** goes between messages whose `at` dates differ.

- [ ] **Step 1: Run** `npx shadcn@latest add alert-dialog` in `app/` only if `components/ui/alert-dialog.tsx` is
  missing. Use the CLI; never hand-write it.
- [ ] **Step 2: Build ChatPanel and the App wiring.** The answer routing lives in a tiny pure helper:
  `routeSend(activeQuestion: Post|null, skipped: boolean): "answer"|"claude"`, exported from `app/src/chat.mjs`.
  Add the test `routeSend: active question answers, skip goes to Claude` to `tests/app-chat.test.mjs`.
- [ ] **Step 3: Extend the dev mock** (`dev-mock.ts`) with these fakes:
  - `os.homedir()→"/Users/dev"` and `os.platform()→"darwin"`;
  - `exec` answering `auth status` with `{"loggedIn":true}` and `ENV_CMD` with a marker env;
  - `spawn` returning a fake process that replies to each stdin line with an `init` line (once), two Bash
    `tool_use` lines 1 s apart, then an assistant text and a `result`.
  - `?chat=off` makes `exec` fail, to show the fallback.
- [ ] **Step 4: Run** `node --test tests/*.test.mjs`, then `cd app && npx vite build --outDir <scratch dir> && ls -l <scratch dir>/studio.html`.
  Expected: tests pass, and the size is noted for Task 7.
- [ ] **Step 5: Screenshot** on a spare port (never 4321): `npx vite --port 5188 --strictPort`, headless Chrome at
  1100×720 on `/studio.html?real#today`. Check:
  - the dark and light screenshots both show the panel on the right with no overflow;
  - a send in dev shows the activity line, then the reply.
- [ ] **Step 6: Commit:** `feat(app): chat panel on the right`.

### Task 6: Өнөөдөр top card from `nextStep`

**Files:**
- Modify:
  - `app/src/components/TodayView.tsx`: the top card renders `nextStep`; the answer box and the ‹ › stepper go;
  - `app/src/components/TopStrip.tsx`: remove the «Дараагийнхыг хийх» button and its props;
  - `app/src/App.tsx`: drop `onMakeNext`/`STUDIO` from the strip, and keep `request(null,"make-next")` only if
    something still calls it (else delete it);
  - `app/src/components/types.ts`: drop `onMakeNext` from `ViewProps` if nothing uses it;
  - `app/src/today.mjs`: delete `heroCards` and its test, since nothing uses them now;
  - `app/src/copy.ts`: a new `t.next` block, listed below.

**Interfaces:**
- Consumes: `nextStep`/`freshProgress` (Task 4) and `ChatHooks` (Task 5).

**Top card per `kind`** (spec 5.6; the hook is the largest text, 30px, as today):

- **`working`:**
  - Shows `t.next.working`, the hook, date · time · media, and the angle chip.
  - The progress bar (shadcn `Progress` if present, else a 6px div) is at `n/total`, with `label` on the right.
  - Below it: `t.next.workingNote`.
  - With no progress: an empty bar, and `chat.activity` as the label.
  - `locked` → `t.chat.locked` in place of the note, and every button on the card disabled.
- **`draft`:**
  - The first slide thumbnail (`readPreview` on the first file in `posts/<id>/slides/`), or a lucide `Film` tile for
    video. Clicking it opens the sheet (`onOpen`).
  - «Батлах» → `onAct(c,"approve")`.
  - «Засах» → `chat.prefill(\`${id}-ийг засъя: \`)`.
- **`upload`:** «Байршуулах» → `send ? chat.send(send) : chat.openCode(code)`.
- **`failed`:** the `lastNote` reason, and «Дахин оролдох» → `chat.send(send)`.
- **`waiting`:** the question text, and «Хариулах» → `chat.focusQuestion(c.id)`.
- **`make`:** `t.next.notMadeToday`, or `t.next.notMadeOn` with the date, then the hook, and «Хийх» →
  `chat.send(send)`.
- **`done`:**
  - the countdown, built from today's `nextPost` + `left` code;
  - «Маргаашийнхыг хийх» → `chat.send(send)`, hidden when `send === ""`.

**Week strip:** marks today's cell «Хийгдэж байна» while `kind==="working"`, and marks cells with waiting cards
«Асуулт» in `--angle-3` text.

**`t.next` strings** (exact):

| key | text |
|---|---|
| `working` | `Одоо хийгдэж байна` |
| `workingNote` | `Дуусмагц энд гарч ирнэ, та батлах эсвэл засна.` |
| `notMadeToday` | `Өнөөдрийн пост хийгдээгүй байна` |
| `notMadeOn` | `-ны пост хийгдээгүй байна` (after the date label) |
| `make` | `Хийх` |
| `approve` | `Батлах` |
| `edit` | `Засах` |
| `upload` | `Байршуулах` |
| `retry` | `Дахин оролдох` |
| `answer` | `Хариулах` |
| `tomorrow` | `Маргаашийнхыг хийх` |
| `making` | `Хийгдэж байна` |
| `question` | `Асуулт` |

- [ ] **Step 1: Delete `heroCards`** and its test. Run `node --test tests/*.test.mjs`. Expected: pass.
- [ ] **Step 2: Rewrite the top card and the strip** as above.
- [ ] **Step 3: Run the build to a scratch dir and take screenshots** (as in Task 5, Step 5), with `?real`:
  - `#today` with no progress shows `make` for 12.09;
  - inject `progress.json` into the dev mock under `?progress` to show `working` at 3/7.
- [ ] **Step 4: Commit:** `feat(app): Өнөөдөр leads with one next step`.

### Task 7: Menu bar, size cap, studio skill, final build

**Files:**
- Modify:
  - `app/studio.html`: manifest `{"permissions":["full-access","notifications","menu-bar"]}`;
  - `app/src/icon.ts`: add `drawTrayIcon(): string`, a 36×36 PNG data URL of the goat head in black on transparent
    (template), drawn the same way as `drawIcon`;
  - `app/src/App.tsx`: the tray (below);
  - `app/scripts/check-size.mjs`: `179200`, with the comment updated to "175 KB (R18, 9 Dec): the chat panel";
  - `skills/goat-studio/SKILL.md`: "about 160 KB" → "about 175 KB"; step 2 "at most 160 KB" → "at most 175 KB"; the
    install and update steps say the app also asks for the menu-bar permission, which keeps Claude working when the
    window is closed;
  - `skills/goat-studio/assets/studio.html`: the built file.

**Tray** (in `App.tsx`)
- On load, and whenever the chat status or progress changes, call `desktop.tray?.set(...)`:
  - `icon: drawTrayIcon()`;
  - `title`: `n/total` while working with progress, `…` while working without, and empty otherwise;
  - `toolTip: t.app`;
  - `menu`: «Нээх» → `desktop.window.show()`, plus «Зогсоох» → the same stop confirmation as the panel, only while
    working.
- When `tray.set` rejects, or menu-bar is denied: show `t.chat.closeWarn` under the composer while working.

- [ ] **Step 1: Make the changes above.**
- [ ] **Step 2: Run** `cd app && npm run build && npm run check`. Expected: `studio.html … ≤ 175 KB … ok`.
  - If it is over: trim in this order (no feature cuts): unused imports, unused copy keys, duplicate class strings.
  - If it is still over, stop and report the size. Don't raise the cap again.
- [ ] **Step 3: Run** `node --test tests/*.test.mjs` and `claude plugin validate .`. Expected: all pass.
- [ ] **Step 4: Commit:** `feat(app): menu bar keeps Claude working; size cap 175 KB (R18)`, including the built
  `studio.html`.

### Task 8: Live check on Saagii's Mac (needs Saagii)

**Before publishing:** only after Tasks 1–7 are reviewed, and when no Claude job is running, because a publish
reloads the app.

- [ ] **Step 1: Publish** `skills/goat-studio/assets/studio.html` to `https://claude.ai/artifact/RLAKk9zZ9YKq5gs7SFQNR3`
  (the Artifact tool, `url` set; leave out `capabilities` so they carry forward).
- [ ] **Step 2: Saagii presses «Эрх өгөх»** and allows the menu bar.
- [ ] **Step 3: Saagii checks** each item. Record every result in `.superpowers/sdd/…/progress.md`.
  - The panel shows «Чөлөөтэй», with no error.
  - "hi" gets a Claude reply in the panel. This is the first proof that spawn works from the installed app.
  - «Хийх» on the 12.09 card makes one post, and the top card shows live progress.
  - Stop asks first, and the next message resumes.
  - Closing the window keeps the menu bar item and the work going.
- [ ] **Step 4: The four old make-next test requests** in his `~/.goat-academy/requests/`: ask him before touching
  them (the handoff rule).
