# GOAT контент студи v1: the Brain

Date: 7 Dec 2026. Written from a brainstorm with Saagii in Claude Code.
Repo: SaagiiSG/goat-academy-content-plugin (public). Plugin id stays `goat-content-machine`.
This builds on v0.5.0. A map of v0.5.0 and the 7 places it gets stuck: https://claude.ai/artifact/ArEvoCp9EJthP9n7Xrpdey

## 1. Why

Saagii wants Content Studio to be easy for GOAT Academy members, who are business owners and not programmers. It
should handle their whole content job: idea → format → edit → render → post.

Today v0.5.0 is hard to use, and it stalls. On his own page, set up on 21 Nov, it made nothing in 16 days. The weekly
run waits on questions only the owner can answer, and the whole week waits with it. Nobody in the community uses it
yet, and the Skool course is still a draft.

**What success looks like (Saagii):** at the end of a member's first sitting, they have **a month planned and one
finished week**.

## 2. Who it's for

GOAT Academy members, the paid Skool community run by Odko, where Saagii is a partner. They run all kinds of
businesses (salons, coaches, shops, services), mostly in Mongolia. They use the Claude desktop app, on Mac or Windows,
often on small laptops. Talk to them in Mongolian; marketing words people say in English (hook, avatar, offer) stay
English.

## 3. The whole studio, and what this doc covers

The studio is four projects, built in this order (Saagii's order):

1. **Brain** (this doc): setup, the viral format finder, the idea brain, the month plan, the card engine, the app as
   the face, and the first finished week made with today's tools.
2. **Edit by reference:** `raw/` (their footage), `ref/` (videos whose style they want), `export/` (finished). Every
   reference grows a style library, for both faceless and talking-head videos. A storyboard is shown before every edit
   without anyone asking for it.
3. **Animation upgrade:** keep the animation skill, and add image and video generation models (Higgsfield, kie.ai) with
   ElevenLabs voice. Same automatic storyboards.
4. **Bridge to the Grok bots:** a two-way link through GitHub issues in one private repo per member. A new issue is a
   request addressed `To:` one side. Grok wakes through a webhook, which already works on Saagii's ai-native repo.
   Claude wakes from a desktop scheduled task that checks the repo. Research on 7 Dec found that polling is the only
   way a GitHub event can reach a local Code tab session; Claude can set it to every 15–30 minutes. The Grok bots
   become the strategy team, and the member's phone becomes a second front door for requests, answers and approvals.

Decisions already made for projects 2–4 are recorded here so they are not lost. They are out of scope for this build.

## 4. Goals for the Brain

1. **First sitting:** a member installs the plugin, and in one sitting ends with a month plan on a board and the
   first week made, approved and the first uploads done. The rest go up on the following days because of the
   2-a-day limit.
2. **It never stalls.** Each post moves on its own. A question for the member holds one post, never the week.
3. **It knows the business without a long interview.** It reads what it can find, and asks only for what is missing.
4. **The finder works for free.** It looks worldwide first, Mongolia second, and puts real data behind every format.
5. **Ideas are business marketing, not just personal brand.** Origins thinking drives what each post says.
6. **The app is the face.** It shows the board, footage drop, previews and approvals. Claude Code is the engine.
7. **It runs on Mac and Windows.**

## 5. Non-goals (this build)

- Edit by reference, the style library and storyboards (project 2).
- New image or video models in animation (project 3).
- The automated Grok bridge (project 4). In this build the Grok avatar comes in by paste.
- Paid ads: no ad kit, no campaigns. The studio makes organic posts.
- Researching Facebook. Facebook is a place to post, not a place to research.
- Evolve material. Only 5 of 134 transcripts exist; it plugs in later.
- YouTube posting.

## 6. Anti-goals (a failure even if it works)

- Members have to pay for anything other than **Claude, Grok, Higgsfield, kie.ai, ElevenLabs**. The scraper must be
  free, with no free tiers of paid services.
- A member's account gets flagged or banned. The pace limit is never relaxed.
- Invented numbers, handles, links, customer stories or prices.
- It looks cheap or AI-made. Saagii cuts scope, never quality.
- A member is left without a clear next step, or something stalls silently.
- English-only screens for members.

## 7. Constraints

- Runs in the Claude desktop app's Code tab. The plugin is public on GitHub. Nothing secret goes in the repo, and
  keys stay in `~/.goat-academy/keys.env`, written by the member.
- It has to work on 8 GB machines: one render at a time.
- Claude Code **cannot read a member's claude.ai chat memory**. Checked on 7 Dec: chat memory lives on Anthropic's
  servers, and only scraps sit in the desktop app's private cache. Claude Code can read `CLAUDE.md` files and the Code
  tab's own memory folder.
- The anti-ban pace rules in `WORKSPACE.md` stay as they are: at most 2 uploads a day, publish times at least 4 h
  apart, 2–5 minutes between uploads, 48 h cooldown after any warning, about 25 profiles per research run.
- Artifact desktop apps: **full access** (files and programs) is allowed only on an artifact in the member's own
  organization that nobody outside it has written in. So each member's own Claude publishes the app into the member's
  account. A link Saagii shares would not get full access. Processes end when the app window closes, and the app has no
  timer of its own. The API is new (runtime contract 0.2.105).
- Saagii's UI rules: shadcn (base-nova) and lucide icons, no emojis in the UI, GOAT Academy design tokens
  (`~/Developer/goat-academy-design/DESIGN.md`), Mongolian copy.

## 8. Approaches considered

**Engine.**
- **Chosen: posts as cards on disk.** Every post is a folder with its own status. Small jobs move cards forward,
  whichever are ready.
- Rejected: keeping the one big weekly run and saving progress. A missing answer would still hold the run.

**Where it lives.**
- **A (chosen by Saagii): rebuild inside the current plugin** as 1.0.0. Same repo, same install commands, same Skool
  course link. The old skills are replaced.
- **B:** a new plugin, `goat-content-studio`. Cleaner names, but new install commands, and Saagii's `brand/` install
  would have to move.
- **C (dropped): split into separate plugins** for the finder, the brain and the app. Members would install and update
  three things.

**Face.**
- **Chosen by Saagii: app as face, Claude Code as engine.**
- Rejected: app only. Claude inside an artifact has no memory and no skills, each call sees only what the page sends,
  and multi-step calls take 30–90 s and spend usage on every round.
- Rejected: chat only. It is what v0.5.0 does today.

## 9. Design

### 9.1 The first sitting

1. The member types the two install commands. The session hook starts setup in Mongolian.
2. **Learn the business.**
   - Read any `CLAUDE.md` and the Code tab memory folder for business facts.
   - Ask the member to paste two things. From the Chat tab: «Миний тухай болон бизнесийн минь талаар санаж байгаа бүх
     зүйлээ хэлээд өг». From their Grok bot: its Product Overview, desires, avatars and angles. Give them the exact
     message to send the bot.
   - Save both raw pastes to `sources/`.
   - Ask only for what is still missing, at most about 5 short questions: what they sell, platforms, posts a week,
     face or no face, AI budget, where their footage lives.
3. **Logins** in Claude's built-in browser: Instagram, TikTok, Meta Business Suite. This step already exists. Push
   Business Suite harder than today, because without it Instagram can't be scheduled.
4. **Install the app.** Claude publishes the studio app into the member's account, the member clicks Install as app,
   then grants full access.
5. **Finder** (9.4). While it runs, the studio asks where footage is and offers a filming card.
6. **Month plan** (9.6): the cards land on the board.
7. **Make week 1** (9.7). The member approves in the app or in chat. Upload today's 2.
8. **Turn on autopilot** (the existing skill), and say which days will need the computer on.

Target: one sitting. Measure the real time in testing; installs and renders are most of it.

### 9.2 The card engine (state on disk)

Everything lives in `~/.goat-academy/`. The app and Claude Code both read and write it.

```
profile.md            business, offer, avatar(s), desires, angles, pillars, platforms, posts/week,
                      face or faceless, footage sources, AI budget, language, brand colours/font
sources/              raw pastes: chat-memory.md, grok-avatar.md (kept so nothing is re-asked)
formats.md / .json    latest finder report (dated); .json is for the app
idea-bank.md          pool of ideas (status new / used / rejected)
plan/<YYYY-MM>.json   month goal, avatar summary, 3 angles, mix (the board's top strip)
posts/<id>/card.json  one card per post
posts/<id>/           script.md, caption.md, slides/, raw/, the finished media, proof screenshot
requests/             jobs the app asks Claude to do (9.8)
taste.md, results.md, state.json (upload_log, cooldown_until, ...)  as in v0.5.0
```

`card.json` holds:
- `id`, `month`, `date` and `time`, `platforms` (`instagram`, `facebook`, `tiktok`)
- `media`: `carousel`, `video-member` or `video-ai`
- `format`: name, example links, outlier evidence
- `avatar`, `desire`, `angle`, `mission`, `hook_a`, `hook_b`
- `status`: `idea`, `draft`, `waiting`, `approved`, `scheduled`, `posted`, `skipped` or `failed`
- `waiting_on`: the question for the member, set only when the status is `waiting`
- `history`: one line per change, with who made it

The old `weeks/<YYYY-Www>/post-NN/` layout goes away. There is nothing to migrate: Saagii's `weeks/` is empty.

### 9.3 Jobs (skills)

| Command | Job |
|---|---|
| `/goat-setup` | The first sitting (9.1). Re-run it to change the profile, logins or the app. |
| `/goat-viral-format` | The finder (9.4). Writes `formats.md` and `.json`, and **seeds the idea bank**. Today the chat-mode ideas are thrown away. |
| `/goat-ideas` | The brain (9.5) fills the idea bank. |
| `/goat-plan` (new) | Builds next month's cards from the idea bank and `formats`. |
| `/goat-make` (new) | Takes the next due cards from `idea` to `draft`, or to `waiting` with a question. |
| `/goat-schedule` | Uploads today's quota of `approved` cards. Adds Facebook (9.9). |
| `/goat-review` | As today: results, `taste.md`, ideas from comments. |
| `/goat-audit` | As today. |
| `/goat-autopilot` | The daily run becomes "do whatever jobs are due": plan if next month is near, make due cards, schedule, review, audit. |
| `/goat-week` | Kept so members can say "do this week": make and schedule this week's cards. |
| `/goat-studio` (new) | Install, open or update the app. |

The session hook decides it's set up when `profile.md` exists, not only when `setup_done` is set (map item 1). It
nudges when there are cards in `waiting`, when a month is due, or when the autopilot report is unread.

### 9.4 Finder

**Where it looks (Saagii):**
- First, worldwide formats that transfer to this business: the member's own niche worldwide, plus 2–3 niches whose
  posts do the same job for the same kind of person. Claude picks those niches from the profile and shows them before
  scraping. In autonomous mode it just goes.
- Then the same niche in Mongolia, for local proof and how people talk. If Mongolia is thin, the report says so.

**Data (free only, researched 7 Dec):**
- **TikTok, YouTube Shorts and all video downloads: yt-dlp with its `curl-cffi` extra.** Without the extra, TikTok
  profiles fail ("Unable to extract secondary user ID"), which is a bug in today's install line. Add the ~10 lines that
  keep the follower count yt-dlp drops. yt-dlp has no pinned flag, but it returns posts newest-first.
- **Instagram: our own reader.** It reads the Reels tab logged out. Verified 7 Dec: exact followers, plays, likes,
  comments, a pinned field, 12 reels per request, and paging works. The starting code is in
  `docs/research/scraper-probes-2026-12-07/` (`ig_reels_parse.py`, `ig_page2.py`). Expect Instagram to change and
  break it; keep it small and easy to patch.
- **Finding accounts:** Claude's web search, limited to the tiktok.com and instagram.com domains, returned real handles.
  A plain `site:` query did not. No free tool can search hashtags logged out.
- **Backup:** Claude's built-in browser on the member's own session, reading the same page data. A TikTok puzzle may
  appear there; the member solves it once.
- **Drop Instaloader.** It needs the member's login, which risks their account, and it is breaking.
- Install Python and its libraries through `uv`, one command per OS.

**Scoring:**
- `score.js` stays. Change it so pinned posts are left out of both the usual-views median and the winners, because
  pinned posts are a best-of and skewed the 21 Nov run. Young posts (under 7 days) stay out, as now.
- A small account is 100K followers or fewer; an outlier is 3x the account's median or more.

**Output:** the top 5–8 formats, each with real example links, its outlier evidence, and "how this works for your
business". At least 10 ideas go into the idea bank.

**Verify before shipping:** small and Mongolian accounts, Mongolian keywords, how many logged-out Instagram reads are
allowed per run, and Windows.

### 9.5 The idea brain

**Origins is the main brain (Saagii).** Its 5-step chain decides *what to say to this buyer*:
Product → Desires → Market sophistication → Avatars → Angle (goat-05 to goat-08, plus goat-pro-avatars-angles).
- The member's Grok bot already holds this work, so it comes in through the paste (9.1).
- If the paste is thin, the brain fills the gaps with a quick version, marks it "assumed", and deepens it weekly from
  real comments.
- Origins is built for e-commerce. For service businesses, use the desire, avatar and angle parts and skip the offer
  maths (ROAS, bundles).

**Jun Yuh stays, smaller.** He decides *how to make it watchable*: hooks, the 3P story, the attract/nurture/position/
convert mix, and posts with the owner's face and story. His brain files are already in `skills/goat-ideas/brain/`.

**One idea = avatar × desire × angle × a proven format,** with two hooks, a 3P line, a CTA tied to the traffic goal,
and a media type.

**Rules carried over:**
- Never invent the member's stories. Story ideas get the `waiting` status with a question.
- Never write fear-mongering hooks (the goat-06 valence rule).

**Organic posts only,** but written with ad thinking about what makes the buyer want it.

**Where Origins comes from:** bundled in this repo (Saagii, 11.1).

### 9.6 Month plan and the board

- **The month:** posts per week from the profile (default 4, so 16 a month). The mix follows the existing 3-1-2-1
  rule. Days and times avoid going over 2 uploads a day.
- **The board (Saagii picked layout C):** columns Idea → Draft → Waiting on you → Approved → Scheduled → Posted.
  - A strip on top shows the month goal, the avatar, the 3 angles, and the waiting-on-you count.
  - Each card shows the day and time, platform, media type and hook. Tapping a card shows its format and links, the
    angle, and the script or slides.
  - The mockup is in the 7 Dec brainstorm.
- The board is the app's home screen. In chat, the same state is a short text summary.

### 9.7 Making the first week

**Footage from anywhere (Saagii).** For each video card, try in this order:
1. Clips it can find: `raw/`, a folder the member points to, or a Google Drive folder (the Drive connector, or a
   Google Drive for desktop folder).
2. A 5-minute filming card, if the member is up for it.
3. Faceless (`video-ai`) with their kie.ai and ElevenLabs keys, within their AI budget.
4. A carousel, if there's no budget either.

Week 1 always finishes.

**Making the media:** today's tools. Carousels are rendered from HTML (`references/carousel.md`). Videos use the GOAT
video looks for member footage and the animation engine for faceless posts (`references/video-production.md`). A
member's own editor skill can be named in the profile and used instead (map item 4; Saagii's own page uses Mino Lee's
reel editor).

The quality check before review is the same as in v0.5.0: hook in the first second, readable on mute, aspect ratio,
sizes, caption limits.

### 9.8 The app (face)

- **One HTML artifact app**, built from React + shadcn (base-nova) + lucide into a single file. It ships inside the
  plugin.
- `/goat-setup` publishes it into the member's own account, and `/goat-studio` republishes it after plugin updates.
  Save the URL in `state.json` as `app_url`.
- **Capabilities:** `desktop`, with `full-access` (read and write `~/.goat-academy`, copy footage) and `notifications`
  in the manifest. Give it its own icon.
- **What it does in v1:**
  - shows the board
  - card details
  - Approve / Change / Skip, plus a one-line "what you liked or didn't" note that goes to `taste.md`
  - answers to waiting questions
  - dropping footage into a card or `raw/`
  - previews: images inline; videos open in the system player, or inline if small
  - a "make next" button
- **Handing work to the engine:** the app writes a request file to `requests/`. Where the platform allows it, it also
  calls `room.sendToClaudeSession` with `deliver: "send"`, so a Claude session starts on the member's click. Otherwise
  the autopilot or the next session picks up `requests/`. *Verify:* whether `sendToClaudeSession` works from the
  installed app window, and the 15–30 min timer task.
- If full access is denied or unavailable, the app shows the board read-only from the last export and says how to
  turn it on.
- Mongolian UI, GOAT design tokens, light and dark themes, no emojis.

### 9.9 Posting

- **TikTok:** TikTok Studio, as today.
- **Instagram + Facebook Page (Saagii: Facebook as a place to post):** Meta Business Suite posts to both in one step.
  That step counts as **one upload** toward the 2-a-day limit (my call: the limit is about browser actions).
- Without Business Suite, Instagram and Facebook go out only while Claude runs, or by hand. Setup pushes the
  Business Suite link harder, because members need it.
- Every scheduled post gets an AI label on `video-ai` media, as today.

### 9.10 Learning, then autonomy

- **Learning mode lasts until 8 posts have been approved** (my call: 2 weeks at the default pace), counted in cards,
  not days (map item 5). Then the studio shows what it learned and asks once whether it may run on its own.
- Approvals happen in the app or in chat. After 2–3 similar notes, a lesson becomes a firm rule in `taste.md`.
- The "stop and ask" list from v0.5.0 stays: a new platform, a real person, a sale or price, a health or money
  promise, a failed upload.

## 10. My calls (check these)

- Pinned posts left out of both the median and the winners.
- Instagram + Facebook in one Business Suite step counts as one upload.
- Learning mode ends after 8 approved posts.
- Default of 16 posts a month (4 a week).
- New commands `/goat-plan`, `/goat-make`, `/goat-studio`; `/goat-week` kept as a shortcut.
- The app is built with Vite single-file from React + shadcn.
- At most about 5 questions in setup after reading memory and the pastes.
- **Instagram + Facebook in one Business Suite step is also one publish time.** Both go live together as one event,
  which is Meta's own feature. TikTok gets its own time. The 4-hour gap applies between these events. So a day holds at
  most 2 events, and a card has one time per event, not one per platform.
- **The ~25-profile research cap is for the logged-in browser,** where the member's account is at risk. Logged-out
  reads (yt-dlp, our Instagram reader) risk only a temporary IP block, so they get their own limit: up to 25 accounts
  per platform per run, slowly, and the run stops at the first block. That still leaves enough accounts per niche for a
  real median.
- **App clicks when the installed window can't start Claude:** the request waits in `requests/`, the card shows
  "Queued", and the app tells the member: "open Claude, it starts right away" (the session hook picks up waiting
  requests first). Otherwise the daily autopilot picks it up. No extra 15–30 minute timer in v1: that polling costs
  usage all day, and it comes with the bridge (project 4).
- **App size:** load React and ReactDOM from cdnjs (allowed), and ship only shadcn components and app code in the file.
  Keep the published file small (aim under 150 KB), because a member's Claude must read the whole file before it
  publishes it.
- **The README is in scope.** The Skool setup lessons are rewritten after v1 is tested, as their own task, since
  Saagii records their video.

## 11. Decided by Saagii after the builder check (7 Dec)

1. **Origins is bundled into this public repo, for now.** Saagii: "no one is crazy enough to search for this repo."
   The Origins method files (goat-05 to goat-08, goat-pro-avatars-angles, hook templates) go into
   `skills/goat-ideas/brain/origins/`, next to the Jun Yuh brain. The source copies are in
   `Saagii21/goatagency/goat academy/grokbotoffice/goat-growth-team/skills/` and `.../origins-handoff/.claude/skills/`.
2. **Members have personal Claude Pro accounts.** Two consequences:
   - Each member's Claude publishes their own copy of the app (9.8).
   - The first sitting must survive Pro's usage limit. Every step saves its result, so a member who hits the limit
     picks up where they stopped next time. Cards and `state.json` already give most of this. Setup records which
     setup step is done. Long work (scraping, rendering) runs as scripts, not as Claude reading data back and forth.
3. **v1 is tested on Saagii's Mac.** Windows is not tested before release. Saagii: Claude Code runs everywhere. Known
   risk: paths, `uv`, ffmpeg and the browser upload steps on Windows. The first Windows member's run is the real test,
   so watch it closely.

## 12. Left to the builder

File formats in detail; the exact prompts; app components and layout inside the board decision; script structure;
tests. At minimum: `score.js` cases for pinned and young posts, the Instagram reader against saved pages, a card state
machine test, and a dry run of the first sitting on Saagii's Mac. Use a fresh macOS user account (free, built into
macOS) so the installs and the empty `~/.goat-academy/` are tested for real; his own account already has every tool.

## 13. Research behind this doc (7 Dec 2026)

- **Paid scrapers:** rejected by Saagii; Apify was the pick of that round.
- **Free scrapers:** the yt-dlp + own Instagram reader hybrid. Probes are in `docs/research/scraper-probes-2026-12-07/`.
- **Claude Code memory:** it can't read claude.ai chat memory. Docs: https://code.claude.com/docs/en/memory
- **Waking Claude from GitHub:** only polling from a desktop scheduled task works on a member's computer. Docs:
  https://code.claude.com/docs/en/desktop-scheduled-tasks
- **Artifact desktop apps:** `desktop`, `sample` and `room` from the capability types, runtime contract 0.2.105.
