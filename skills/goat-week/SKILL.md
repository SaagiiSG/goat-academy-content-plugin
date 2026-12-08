---
name: goat-week
description: >
  GOAT Content Machine-ийн товчлол. Төлөвлөгөө, бүтээх, товлох гурван ажлыг дараалан ажиллуулж,
  дараагийн 7 хоногийн контентыг эхнээс нь дуустал хийнэ: самбар шинэчлэх → санаа сонгох →
  скрипт, caption бичих → видео (AI дуу хоолой, анимэйшн) ба carousel бүтээх → гишүүнд үзүүлж
  батлуулах (эхний 8 пост) → TikTok Studio, Meta Business Suite-д товлож тавих → тайлан. Use
  when the user types /goat-week, /долоо-хоног, /контент-машин, or says "энэ долоо хоногийн
  контентоо хий", "машинаа ажиллуул", "дараагийн долоо хоногийн пост", "контент бэлд", "run my
  content machine", or when the GOAT session hook says a new week is due.
---

# GOAT Week: долоо хоногийн товчлол

Read `WORKSPACE.md` (plugin root) first: card shape, modes, pace limits.

This skill makes no content itself. It runs three job skills in order. Everything said to the
member is in Mongolian, in plain spoken words; marketing words (hook, CTA, caption, carousel)
stay in English. Never invent a number, handle, link or story. Call the card tool as
`node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs" <cmd> ...`; never edit a `card.json` by hand.

Tell the member in one Mongolian line what you are about to do and roughly how long it takes.

## 1. Check

If `~/.goat-academy/profile.md` is missing, run `goat-setup` instead and stop.

## 2. Plan (goat-plan), only when due

A plan is due when there is no plan, or the latest plan's `end` is within 7 days, measured from
today's local date. The plans are `~/.goat-academy/plan/*.json`. When it is due, run `goat-plan`.
When it is not due, go straight on.

## 3. Make (goat-make)

Run `goat-make`: it handles the member's requests first, then every `idea` card dated in the
next 7 days. One question stops one post, never the whole week.

## 4. Review in chat (learning mode only)

Learning mode is on when `mode` is `learning` or missing; it ends after 8 approved posts
(cards that are `approved`, `scheduled` or `posted`). In learning mode drafts wait for the
member. List them:

```
node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs" list --status draft --json
```

Show each `draft` one by one: the hook, a preview (send the file if a file-sending tool exists,
else give the path under `~/.goat-academy/posts/<id>/`), the caption. Ask:
1. "Нийтлэх үү?" (yes / change / skip)
2. "Юу нь таалагдсан, юу нь таалагдаагүй вэ?" Keep it to one quick question.

Apply the answer with `goat-make` step 7's moves, always with `--expect draft` so a change made in
the app meanwhile is not overwritten:
`set <id> approved --by claude --expect draft --note "гишүүн чатад баталсан"`,
`set <id> skipped --by claude --expect draft --note "гишүүн чатад алгассан"`, or a change made in
place. Write the answer to `taste.md` as one line in the WORKSPACE.md shape, the same one the app
and goat-make use: `- YYYY-MM-DD · <card id> · <approved|change|skipped> · "<what they said>"`.
After 2-3 similar lines add a firm rule at the top (`RULE: ...`) and stop asking about it.

In autonomous mode skip this step: goat-make already moved good drafts to `approved`.

## 5. Schedule (goat-schedule)

Run `goat-schedule`. It uploads today's quota only (at most 2 uploads a day, pace limits in
WORKSPACE.md, never relaxed). The rest goes up on the following days: goat-autopilot does that
daily; without autopilot the session hook reminds the member to open Claude.

## 6. Report

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/cards.mjs" board` and show its output as is. Add a short
Mongolian summary:
- What was scheduled (day, time, platform, hook), and what failed and why.
- Which cards wait for the member (the `waiting_on` question for each) or for review.
- Next run: when the next plan or the next uploads are due.
