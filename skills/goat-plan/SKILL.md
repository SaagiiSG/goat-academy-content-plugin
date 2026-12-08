---
name: goat-plan
description: >
  GOAT Content Machine-ийн 4 долоо хоногийн төлөвлөгөө. Гишүүний санааны сангаас (idea bank)
  4 долоо хоногийн постын картуудыг үүсгэж, огноо, цаг, media, зорилгын хольц (3-1-2-1)
  оноож, самбар (board) харуулна. Use when the user types /goat-plan, /төлөвлөгөө, or says
  "сарын төлөвлөгөө", "plan my month", "дараагийн 4 долоо хоногийн пост төлөвлө", or when the
  hook or goat-autopilot says a plan is due (no plan, or the latest plan ends within 7 days).
---

# GOAT Plan: 4 долоо хоногийн самбар

Read `WORKSPACE.md` (plugin root) first: card shape, plan file, idea-bank format, pace limits.
Everything said to the member is in Mongolian, in plain spoken words; marketing words (hook,
avatar, angle, CTA) stay in English.

Call the card tool as `node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs" <cmd> ...`. Every status
change goes through `set`; never edit a `card.json` by hand.

## Inputs

- `~/.goat-academy/profile.md`: required (`## Content`: platforms, posts/week, face or faceless,
  AI budget/month, traffic goal; `## Avatars`; `## Angles`). If it is missing, tell the member to
  run `goat-setup` first and stop.
- `~/.goat-academy/idea-bank.md`, `formats.json`, `taste.md`, `results.md`, `state.json`.
- `~/.goat-academy/plan/*.json`: earlier plans.

## Step 1: Start date

Today's local date and tomorrow:

```
node -e "const d=new Date();d.setDate(d.getDate()+1);const p=n=>String(n).padStart(2,'0');console.log(d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate()))"
```

- **Unfinished plan first (resume).** The plan file is written last (Step 7). Run
  `cards.mjs list --json` and look at each card's `plan`. If any card has a `plan` id with no
  matching `plan/<id>.json`, that plan was started and interrupted (for example by a usage limit).
  **Resume it: `start` = that id** (the first such id if several), and skip the rest of this step's
  start-date rules. Never begin a second plan while one is unfinished.
- No file in `plan/`: `start` = tomorrow (member's local date).
- Otherwise: `start` = the day after the latest plan's `end`. If that is already in the past, use
  tomorrow instead.
- `end` = `start` + 27 days. The plan `id` = `start`.

If the latest plan's `end` is more than 7 days away and the member did not ask for a new one, say so in Mongolian and stop. A plan ending within 7 days (or already ended) is due: go on. The start date above already avoids overlap.

## Step 2: Slots

From `profile.md` `## Content`: posts per week (default 4, at most 7). Events from the platforms:
Instagram and/or Facebook give `meta`; TikTok gives `tiktok`. Pass both as `meta,tiktok`.

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs" plan-slots --start <start> --per-week <N> --events <meta,tiktok>
```

It prints JSON `[{date, times}]`, one entry per post (16 for 4 a week). Each entry becomes one card.
Never change the pace limits: at most 2 uploads and 2 publish events a day, at least 4 h apart.

## Step 3: Pick ideas

Count `new` ideas in `idea-bank.md`. You need one per slot. If fewer, run the `goat-ideas` skill
first (it keeps at least 15 `new`), then continue. Then choose:

- **Mission mix 3-1-2-1** (attract, nurture, position, convert), at most 1 `convert` a week.
  Work out the counts for the plan and keep them for the plan file. For 16 posts:
  `{attract: 7, nurture: 2, position: 5, convert: 2}`. The four counts sum to posts/week x 4.
- **80% proven formats, 20% experiments.** Proven = a format from `formats.json` with evidence
  (examples with outliers) or one that `results.md` shows worked. An experiment is a format that
  has no results yet; say which cards are experiments.
- **A different angle each day of a week**; spread the 3 angles from `profile.md` and the avatars.
- **Nothing `taste.md` rules out** (rejected formats, tones, face or faceless).
- Skip `rejected` ideas. Never take a `used` idea.

## Step 4: Media

From face or faceless and the AI budget in `profile.md`: default 2 video + 2 carousel a week.

- `video-member`: the member films it (needs a clip in `raw/`); only when they are on camera.
- `video-ai`: only with a kie.ai key AND an AI budget in `profile.md`. Check the key exists without
  printing it: search `~/.goat-academy/keys.env` with the Grep tool for `^KIE_API_KEY=.+` in
  `files_with_matches` mode. No match or no budget: use `video-member`, or `carousel`.
  Never open or print `keys.env`.
- `carousel`: goes to Instagram + Facebook only, so the card's `platforms` has no `tiktok` and its
  `times` has only `meta`. Exception: `profile.md` `## Content` has exactly the line
  `- TikTok photo posts: yes` (written by goat-setup); then keep TikTok. If the member posts on
  TikTok only and that line is not there, make that slot a video.

## Step 5: Create the cards

**Resuming:** first list the cards of this plan (`cards.mjs list --plan <id>`). Create only the
slots whose `date` has no card from this plan yet; never a second card for a date that already has
one. The `idea` ids on this plan's existing cards count as used, even when `idea-bank.md` still says
`new` for them (the stop may have come before that edit): never pick them again, and change them to
`used` now. The plan file is still written last (Step 7).

For each slot write a temp JSON file and run `new`:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs" new <file.json>
```

Fields (and only these; `new` sets `status`, `waiting_on`, `uploaded`, `history` itself):
`plan` (the plan id), `date`, `times` (from the slot), `platforms` (`instagram`, `facebook`,
`tiktok` the member uses), `media`, `format` `{name, examples, evidence}` (from the idea's Format
line and `formats.json`; no example means `[]` and evidence `unknown`), `avatar`, `desire`, `angle`,
`mission`, `hook_a`, `hook_b`, `idea` (the `I-####` id). Never invent numbers, handles, links,
customer stories or prices; use what the idea has, or `unknown`.

`new` prints the card id (`p0007`). Then:

- **Story ideas** (`Story needed: yes: "<question>"`): put the card into waiting with the question.
  ```
  node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs" set <id> waiting --by claude --waiting-on "<question>"
  ```
- Other cards stay `idea`.
- Mark the idea used: in `idea-bank.md` change only the status word in that idea's heading line
  (`## I-0042 · new · ...` to `## I-0042 · used · ...`). Touch nothing else.

## Step 6: Pace check

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs" check-pace
```

It must print nothing. If it prints problems (a day with more than 2 events, a gap under 4 h, a
bad time), the cause is a slot you created or an older card. Move the time later or to another
day: `set` the bad new card to `skipped` with `--by claude`, create a replacement card with the
corrected `date`/`times` (same idea), then re-check until it is silent. Never relax the limits.

## Step 7: Plan file

Write `~/.goat-academy/plan/<start>.json` (create the folder if missing):

```json
{"id": "<start>", "start": "<start>", "end": "<start+27>", "posts_per_week": 4,
 "goal": "<traffic goal from profile.md>", "avatar": "<one-line avatar summary>",
 "angles": ["...", "...", "..."], "mix": {"attract": 7, "nurture": 2, "position": 5, "convert": 2}}
```

`mix` is the real count of cards per mission; it sums to `posts_per_week` x 4. If `state.json`
`setup_steps.plan` has no value yet, record it with the card tool (never by hand):
`node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs" step plan`.

## Step 8: Show the board

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs" board
```

Show its output as is. Add two lines in Mongolian: how many posts, and which cards wait for an
answer (the question for each `waiting` card).

- `state.json` `mode` is `learning` or missing: ask «зөв үү?» once, then adjust. An adjustment is a
  swap of an idea (create a new card from another idea, `set` the old one to `skipped` with
  `--by claude`, and mark the ideas' statuses back/forward), a media change, or a new date (`move`).
  **After any adjustment, run Step 6 (`check-pace`) again** and fix what it prints before you finish.
  Unattended (goat-autopilot): don't ask; note it in the report.
- `autonomous`: just report; do not ask.

Next step: `goat-make` turns each `idea` card into a draft.
