---
name: goat-ideas
description: >
  GOAT Content Machine-ийн санааны хөдөлгүүр. Origins (бүтээгдэхүүн, desire, market
  sophistication, avatar, angle) нь "энэ худалдан авагчид юу хэлэх"-ийг шийднэ; Jun Yuh-ийн
  арга (hook загвар, 3P түүх, 3-1-2-1 зорилго) нь "яаж үзэгдэхүйц болгох"-ыг шийднэ. Санаа бүр
  avatar × desire × angle × батлагдсан формат, 2 hook, 3P, CTA, media төрөлтэй. Гишүүний
  санааны санг (idea bank) дүүргэнэ.
  Use when goat-plan needs ideas, or when the user types /goat-ideas, /санаа, or says
  "санаа өг", "санаа дууссан", "юу пост хийх вэ", "нийтлэх зүйл алга", "hook санаа",
  "контент санаа гарга", "what should I post", "I have nothing to post".
---

# GOAT Ideas: санааны хөдөлгүүр

Read `WORKSPACE.md` (plugin root) for the folder layout and shared rules. Everything the member
sees (chat, lists, questions) is in Mongolian; marketing words (hook, avatar, offer, CTA, angle)
stay in English. Post content (hooks, captions) is Mongolian.

**One idea = avatar × desire × angle × a proven format**, with two hooks, a 3P line, a CTA tied
to the traffic goal, and a media type.
- **Origins** decides *what to say to this buyer*.
- **Jun Yuh** decides *how to make it watchable*.

## Who calls this skill

- `goat-plan`: picks ideas from the bank for the month.
- `goat-viral-format`: seeds ideas (`Source: finder <date>`) when it finishes a report.
- `goat-review`: turns comments into ideas (`Source: comment`).
- The member, directly.

## Inputs

- `~/.goat-academy/profile.md`: required. Needs `## Product`, `## Desires`, `## Market
  sophistication`, `## Avatars`, `## Angles`, `## Content` (traffic goal, face or faceless,
  posts/week). If the file is missing, tell the member in Mongolian to run `goat-setup` first and stop.
- `~/.goat-academy/formats.md` (and `formats.json`): the latest finder report. If missing, say so
  (the finder runs from setup, the plan or the autopilot, not from here) and use the format menu
  in `brain/frameworks.md` (framework 13). Tell the member the formats are not freshly researched.
- `~/.goat-academy/taste.md`, `results.md`, `idea-bank.md`: what the member likes, what
  performed, what is already in the bank (no duplicates).

## Step 1: Origins decides what to say

Read `brain/origins/README.md` first. It gives the read order and the plugin rules: service
businesses use the desire, avatar and angle parts and skip the offer maths; never write
fear-mongering hooks (valence rule, `06-sophistication.md`); adapt "ad" to "organic post".

For each idea, take or build, in this order, from `profile.md`:
1. **Product** (`brain/origins/05-product-desire.md`).
2. **Desire** the buyer wants (`05-product-desire.md`, `pro-avatars-angles/desire.md`, `desire-hunting.md`).
3. **Market sophistication** (`06-sophistication.md`): decides how bold or specific the angle must be.
4. **Avatar**, core or sub (`07-building-avatars.md`, `pro-avatars-angles/avatar-system.md`, `core-and-sub-avatars.md`).
5. **Angle** (`08-ads-strategy.md`, `pro-avatars-angles/ad-definitions-and-angles.md`). Prefer the
   3 angles in `profile.md`; a new angle is allowed when it is tied to a real desire and avatar.

The Origins items in `profile.md` are tagged `grok`, `chat`, `member` or `assumed`.

**Thin profile.** If any of Product, Desires, Market sophistication, Avatars or Angles is empty or
`unknown`, fill the gap with a quick Origins pass using the files above. Write it into `profile.md`
under that heading, tagged `(assumed)`. Never overwrite an item tagged `grok`, `chat` or `member`.
Do not invent facts about the business (numbers, prices, customers, results); a value you cannot
derive stays `unknown`. `goat-review` deepens `assumed` items weekly from real comments; when a
comment shows the real wording, replace the assumed text and retag it.

## Step 2: Jun Yuh decides how to make it watchable

This is a simulation of his methods built from public videos, not Jun Yuh. Never say the ideas
come from him personally, never invent quotes; when you cite a method, give its source id
(e.g. "3P, S004") in internal notes only, never in the member's post.

Read, in this order:
1. `brain/_hot.md`: always.
2. `brain/idea-engine.md`: always (idea sources, fill-in-the-blank prompts, hook templates, the
   "nothing to post today" checklist).
3. At most two more when needed: `brain/frameworks.md` (3P story, four missions 3-1-2-1, hook
   mechanics, repurposing ladder, format menu), `brain/principles.md`, `brain/positions.md` (his
   newer view wins when they conflict), `brain/voice.md`, `brain/stories.md`.

## How an idea is made

1. **Mine**: use what the member gave this week (moments, customer questions, DMs); use questions
   and comments `goat-review` read. Otherwise start from the avatar's pains and desires in `profile.md`.
2. **Pick avatar × desire × angle** (Step 1). Spread the bank across the avatars and angles.
3. **Fit a proven format** from `formats.md` (prefer formats with small-account outliers; copy the
   format, never the substance) or from the `brain/frameworks.md` format menu. Note the example link
   from `formats.md`; if there is none, write `(example: unknown)`.
4. **Assign a mission**: attract, nurture, position or convert (framework 18). The mix follows
   3-1-2-1 (attract, nurture, position, convert), at most 1 convert a week.
5. **Write the 3P**: Problem, Pursuit, Payoff, one line each (framework 3).
6. **Write two hooks** from `brain/origins/hook-templates.md` (the final line of the idea) and the
   hook mechanics (framework 20). Check each: does the first second make sense on mute? No
   fear-mongering.
7. **Media**: `video-ai`, `video-member` (member films; needs a clip in `raw/`) or `carousel`.
   Default is 2 video + 2 carousel a week. Respect face or faceless in `profile.md` and `taste.md`.
8. **CTA** tied to the traffic goal in `## Content` (followers, bio link, DM, or all). Never invent
   a link, handle or price: use what is in `profile.md`, or `unknown`.
9. **Story check**: never invent the member's story or life events, and never invent a customer
   story. If the idea needs a true personal story or a real customer story, write the prompt as one
   question (for example "Таны бизнесийн хамгийн хэцүү өдөр юу байсан бэ?") and set
   `Story needed: yes: "<question>"`. `goat-plan` turns such an idea into a `waiting` card.

## Idea bank format

Append to `~/.goat-academy/idea-bank.md` (create with a header line if missing). Exactly this block:

```markdown
## I-0042 · new · media: carousel · mission: attract
- Avatar: ... · Desire: ... · Angle: ...
- Hook A: "..."  Hook B: "..."
- Format: [name] (example: URL)
- 3P: Problem: ... / Pursuit: ... / Payoff: ...
- CTA: ... (tied to the traffic goal)
- Story needed: no | yes: "<one question for the member>"
- Source: finder 2026-12-07 | brain | comment
```

Rules:
- Numbering continues after the highest `I-####` already in `idea-bank.md`. Start at `I-0001` if empty.
- New ideas are `new`. Source is `brain` for ideas made here; `finder <date>` and `comment` come
  from `goat-viral-format` and `goat-review`.
- Never edit or delete old ideas, except to change their status word. Statuses: `new`, `used`,
  `rejected`. The old statuses `planned` and `posted` read as `used`.
- Keep at least 15 `new` ideas in the bank. Count them first; add only the shortfall, plus more
  if the member asked for a number.
- Skip an idea that repeats an existing avatar + desire + angle + format.

## When the member calls it directly

After writing, show the top 5 new ideas in chat, in Mongolian: hook A, media, mission, and whether
a story is needed. Offer to turn one into a post now (that is `goat-make`'s job via a card in `goat-plan`).
