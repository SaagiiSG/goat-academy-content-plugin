---
name: goat-schedule
description: >
  GOAT Content Machine-ийн нийтлэх хэсэг. Батлагдсан (approved) картуудын видео, carousel,
  caption-ийг Claude-ийн browser-оор Meta Business Suite (Instagram + Facebook хамт) болон
  TikTok Studio-д байршуулж, картын төлөвлөсөн цагт нь товлож тавина. Платформын өөрийн
  товлогчийг ашигладаг тул компьютер унтарсан ч цагтаа нийтлэгдэнэ. Use when the daily run
  reaches the scheduling step, or when the user types /goat-schedule, /товлох, or says
  "постуудаа товло", "нийтэл", "schedule my posts", "энэ видеог TikTok-д тавь",
  "Instagram-д товлоод тавь".
---

# GOAT Schedule — товлож нийтлэх

Read `WORKSPACE.md` (plugin root): the card shape, pace limits, browser rules. In this file
`cards` means `node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs"`.

## Input

```
cards list --status approved --json
```

Take the `approved` cards in `date` order. For each card the work is its **events** (`meta`,
`tiktok`) that are in `times` but still `null` in `uploaded`. A carousel may have no `tiktok`
event; do nothing for an event the card does not have.

Upload only what the member approved: media from `~/.goat-academy/posts/<id>/` (the finished
video or `slides/`, plus `caption.md`), only to the member's own accounts (`state.json`
handles). Never upload anything from elsewhere.

## Pace (anti-ban rule, never relax it)

**Before any upload in this run**, check the publish events per day:

```
cards check-pace
```

It prints one line per problem, each starting with the date (`YYYY-MM-DD: ...`), and exits 1 when
there is any. For every date it flags, upload **nothing** for the cards on that date in this run, and
tell the member in Mongolian which date breaks the limit (more than 2 publish events, or less than 4 h
apart) and that goat-plan or a `move` must fix it first. Cards on other dates go ahead.

Before **every** upload run:

```
cards can-upload <event>
```

It prints `left <n>` and, when refused, the reason; it exits 1 when not ok. Not ok means 2
uploads are already done today, or the platform is in its 48 h cooldown. Then **stop for
today**: say so in Mongolian (why, and that the rest goes up tomorrow), never work around it,
never ask the member to override, even if they say "do them all". Explain once that it
protects their account.

- At most 2 uploads a day. `meta` (Instagram + Facebook together) is one upload; `tiktok` is another.
- Wait 2-5 minutes between two uploads; type captions at a human pace.
- A card's `meta` and `tiktok` times are already at least 4 h apart (`check-pace`). Never change a time to fit.

## Why native schedulers

TikTok Studio schedules up to ~10 days ahead; Meta Business Suite schedules Instagram and
Facebook posts well ahead. Once scheduled, posts go out on time even when Claude and the
computer are off.

## Which browser

Read `upload_browser` in `state.json` (WORKSPACE.md → The browsers):
- `"builtin"`: do everything in Claude's built-in browser, on the member's own logged-in session.
- `"helper"` or missing: open the upload pages in the helper browser (`goat-browser`, Playwright),
  which keeps its own logged-in profile and can attach local files by absolute path
  (`browser_file_upload`). The member logged in there during setup.
- An OS-job (terminal) autopilot run always uses the helper browser. A desktop scheduled task
  follows `upload_browser` like any other run.

If the chosen browser shows a login page, ask the member to log in, then continue. **When
running unattended (autopilot) never ask:** skip that platform for today and put it in the
report (`autopilot/last-run.md`) instead. Always look at what will be posted (snapshot) before
pressing the final Schedule button.

## Time check first

For each card, **before attaching anything and before `can-upload`**, compare its publish
times (`<date>T<times[event]>`) with now:
- Nothing uploaded yet and an event time has passed: try
  `cards move <id> <date> --by claude` with tomorrow, then each following day, up to 14
  tries, until one succeeds (it refuses a day that would break the pace rules). Then schedule
  it normally under today's quota. Tell the member in Mongolian which date it moved to.
- Partly uploaded (e.g. `meta` done) and the remaining event's time has passed: drop that event,
  so the card keeps what is already scheduled:
  `cards drop-event <id> <event> --by claude --note "цаг өнгөрсөн: <event>"`.
  When the rest is already uploaded, the card becomes `scheduled` in the same step. Say it in
  Mongolian in the report (which card, which platform was dropped, why).
- TikTok time more than 10 days out: leave that event for a later run.

## General method (both events)

The upload pages change their layout often. Don't rely on remembered button positions:
1. Navigate, then snapshot the page.
2. Find the file input / upload area and attach the file(s) by absolute path (helper browser:
   `browser_file_upload`; built-in browser: its file-attach action). For carousels, attach all
   slide PNGs in order.
3. Wait for processing to finish (snapshot until the progress indicator is gone).
4. Paste the caption from `caption.md` into the caption field.
5. Switch on "Schedule" and set the date and time (check the time zone the page shows).
   The **publish time** is `<card.date>T<card.times[event]>` in the member's local time,
   e.g. `2026-12-12T12:30`. Past or too-far times are handled in "Time check first"; never
   edit a time to make it fit.
6. Before the final click, snapshot and verify: right account, right file, caption, date,
   time. Then click Schedule.
7. Confirm success (a success message or the post listed under scheduled). **Right away**, before
   anything else, record it with the same publish time you set:
   ```
   cards uploaded <id> <event> <publish_at> --by claude
   ```
   This logs the upload in `upload_log` first, then sets `uploaded[event]`. When every event of the
   card is set, the card moves `approved` → `scheduled` by itself. Do not edit `card.json`
   or `state.json` upload_log by hand. If it exits 1 with `logged; card not updated: ...`, run the
   same `uploaded` line again; **never upload again**.
8. Then save a proof screenshot to `~/.goat-academy/posts/<id>/proof-<event>.png`.
9. Wait 2-5 minutes before the next upload, then run `can-upload` again.

**Resuming after a stop** (a usage limit, a crash): an event that has a `proof-<event>.png` but is
still `null` in `uploaded`, or any event you are unsure about, may already be scheduled. Open the
scheduler's list first (Business Suite → Planner / scheduled posts; TikTok Studio → Posts →
Scheduled) and look for that card's post. Found: run `uploaded` with the time it shows, and do not
upload. Not found: upload it normally. **Never upload blind.**

If a login page or security check appears: stop, ask the member to handle it in the browser
window, then continue (unattended: skip that platform for today and report it in `last-run.md`). If an upload fails **twice** on one event, run
`cards set <id> failed --by claude --note "<шалтгаан, монголоор>"` and move on. The card then shows under
«Таныг хүлээж» and the member can retry it from the app. Tell the member in Mongolian.

**Warning, captcha or "unusual activity"**: stop all work on that platform. Record
`cooldown_until.<platform>` = now + 48 h (ISO) in `~/.goat-academy/state.json`
(read the file, change only that key, write it back, keep all other keys). Platform is `meta`
for Business Suite, `tiktok` for TikTok. Tell the member in Mongolian. Skip that platform's events
until the cooldown is over; `can-upload` enforces it.

## The `meta` event: Instagram + Facebook in one step

Requires `instagram_scheduler: business_suite` in `state.json`.
- URL: `https://business.facebook.com/latest/home` → "Create post" (feed / carousel) or
  "Create reel" (video).
- Placement: when the card's `platforms` include both `instagram` and `facebook`, select the
  Instagram account **and** the Facebook Page in the same post. One post, one upload, one
  publish time. If only one of them is in `platforms`, select only that one.
- Upload media, paste caption, then "Schedule" → set date/time → Schedule.
- Reels: leave "Also share to feed" on.
- `video-ai`: turn on the AI label on both Instagram and Facebook if the form offers it.

If `instagram_scheduler` is `none`: the `meta` event can't be scheduled. Options, in order:
1. If Claude is running at the planned time, post directly on `https://www.instagram.com/`
   (Create → Post/Reel) at that time, still obeying `can-upload`, then run `uploaded` with
   the time actually used.
2. Otherwise leave the event alone, tell the member the files and caption are in
   `posts/<id>/`, and offer again to connect Business Suite (`goat-setup` step 2.3).

## The `tiktok` event

- URL: `https://www.tiktok.com/tiktokstudio/upload` (or "Upload" from tiktok.com).
- Video: upload the finished video. Photo carousel: if the upload area only accepts video,
  do not force it; stop that event, tell the member in Mongolian, and leave it for them.
- Settings when present: who can watch = Everyone; comments on; "AI-generated content" ON for
  `video-ai` (TikTok requires labelling realistic AI content); for a paid promotion / brand
  post, switch on the content disclosure toggle.
- Scheduling: "When to post" → Schedule → date/time (TikTok allows roughly 15 minutes to
  10 days ahead).

## After scheduling

Report to the daily run (or to the member when called directly), in Mongolian: how many events
were scheduled, which cards became `scheduled`, failures with reasons, cards moved to a new date or
an event dropped because its time was already past, dates `check-pace` flagged, what was left for
tomorrow because of the pace limit or a cooldown, and anything the member must do.
