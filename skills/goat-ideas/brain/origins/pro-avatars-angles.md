# goat-pro-avatars-angles

# Evolve (full, advanced) – Organise insights, build avatars, plan angles and concepts

> Setup note: this skill's detailed material lives in its `references/` folder. If that folder is missing (e.g. only this SKILL.md was saved), ask the user to upload the full skill folder from the zip file of the same name.


## Purpose
This skill holds the full Evolve course (Spencer Pawliw & Shaun, Easy A Media) material from Module 4 "How To Structure Insights (Organization)" (L056–L077) and Module 5 "How To Plan Ads (Preparation)" (L078–L086). It turns raw research into **belief**: product understanding → desire → market sophistication (new mechanisms, new information, new identity) → core avatars → sub-avatars → angles → concepts planned and tracked in the 3.0 Growth Guide.

Course rule: "The effort you put in before making ads is the difference between making ads that scale and making ads that don't." [L056]

## When to use
- The user is working through full Evolve, or asks for the advanced version of avatars/desire/angles/concept planning.
- The user wants help with: a Product Overview Document; desire hunting or the desire deep-research prompt; the Desire Calendar or a bad month; market sophistication; finding new mechanisms or new information; building core avatars or sub-avatars; turning sub-avatars into angles and direct hooks; choosing Marksman/Sniper/Shotgun; planning 5–10 concepts; setting up or using the 3.0 Growth Guide; breaking down a winning (or competitor) ad.
- Use the Tier 1–2 Goat skills **goat-03 to goat-07** instead only when the user is under ~$100k/month (Tier 1–2), or asks about product picks, offers, bundles or pricing (not covered here). Ad execution (formats, templates, scripts) belongs to **goat-pro-ad-creation**; research inputs to **goat-pro-market-research**.

## Ground rules for Claude
1. Stay course-faithful. Use only what is in the references; add no outside tactics. If something is not in the notes, say so.
2. Keep the course's numbers exactly (e.g. 2–4 weeks per desire, 7 days before marking results, one concept a day, 5–7 concepts/week).
3. Keep "unclear audio" flags when you quote names or terms flagged that way.
4. Verbatim prompts live in the references – give them complete and unchanged when the user wants to run them.
5. Ethics are part of the method: "BE ETHICAL. DOUBLE CHECK YOUR FACTS. DOUBLE CHECK AI RESEARCH." Apply the mom/sister test to low-valence hooks [L068]. Never claim a celebrity uses the user's product unless true [L061].
6. Treat AI output (including your own) as educated guesses ("assumed") to be verified [L059, L068].

## The pipeline (follow in this order)
Product → Desire → Market sophistication (mechanisms, information, identity) → Core avatar → Sub-avatars → Angles → Concepts (Marksman/Sniper) → Growth Guide. "What 99% do: product → features → benefits → angles. What smart marketers do: product → benefits → desires → core avatar → sub-avatars → angles." [L079]

### Step 1 – Understand the product [L057–L060] → references/product-understanding.md
When the user starts with a product, help them fill the **Product Overview Document** (7 steps, verbatim in the reference):
- [ ] Basics (name, price point)
- [ ] Product in action + a 6th-grade reading-level version (check with hemingwayapp.com)
- [ ] Features
- [ ] Assumed benefits (per feature)
- [ ] Assumed desires (per benefit – "Why does someone want/need that benefit?")
- [ ] New mechanisms (USPs) – write "assumed"; many founders think they're unique when they're not
- [ ] Hidden mechanisms – the four questions (what you don't advertise; what competitors don't include; "if it worked TOO well…"; how they'd explain it to a friend)
Rules: people buy what it does, not what it is; don't target desires the product can't live up to (or that are already met); a mechanism = how the product creates the result. Don't pretend to know what the user advertises – ask.

### Step 2 – Find and judge desires [L061–L064] → references/desire.md, references/desire-hunting.md
- You can't create desire, only channel it. Desires come from permanent forces (6 mass instincts: health, sex, status, belonging, control, comfort; 6 tech problems: complexity, overwhelm, fragility, maintenance, incompatibility, obsolescence) shaped by forces of change (style trends, mass education).
- Combine instinct/tech problem × trend/education into headlines; Spencer leans most on instinct + mass education.
- Judge power by **scope** (most important), **urgency**, **staying power**. Ranking: health > status > sex > comfort > control > belonging.
- Elevation strategy: moving up the hierarchy can lead to more scale – but it must feel authentic.
- Iterate on the desire, not the words ("choking your dog" vs "wearing collars").
- Desire hunting: Reddit, reviews, YouTube and TikTok comments; capture exact customer words (the "hydrated" vs "smoother and less dry" lesson); write desires as "I want…"; use the Desire Hunting template; then run the Desire AI Deep Research Prompt with the How To Find Desires guide + the Product Overview doc. Don't fully automate this.
- Seasonal: check the Desire Calendar (top 3 desires per month) when performance dips; start campaigns early (back-to-school in July, Valentine's mid-January, Halloween late September).

### Step 3 – Respond to market sophistication [L065–L070] → references/market-sophistication.md
- Most ecom markets are at stages 3–5; you don't test sophistication, it just exists; sophistication ≠ awareness.
- The Big 3: **new mechanism** (new hope; run the New Mechanism Finder Prompt in Claude with the Market Sophistication doc as PDF), **new information** (education/authority; New Information Finder Prompt + mini prompt), **new identity** (for 99% of students = finding an underserved avatar).
- New concept testing: test hooks only, each variation a fully congruent "billboard" (visual + headline aligned), big swings; iterate single variables only on winners [L067].
- Ethics: valence × intensity; rewrite fear-mongering; fact-check every claim at the source; the information must make sense for the product.

### Step 4 – Build the avatar [L071–L077] → references/avatar-system.md, references/core-and-sub-avatars.md
- Avatar = a group of specific people most likely to buy; goal = instant relatability. Meta targeting is now mostly the creative.
- **Core 5 in order:** desires → experiences → emotions → behaviors & habits → demographics (last). Core avatar = one category; sub-avatar = core + other categories. One desire per avatar.
- Run every item through its **checker** (desire: "I want/I need"; experience: circumstance with emotion removed; emotion: "I feel" test, dig to the six primaries; behavior: what they do, how often; demographic: fits the demographic list).
- Beliefs = experience + emotion + behavior; ask what happened, how it feels, what they do.
- Core avatar procedure [L074–L075]:
  - [ ] Take the desire prompt output + product overview
  - [ ] Delete broad desires, reframe behaviors (bracket the category: "[desire]")
  - [ ] Keep 2–3 desire-based core avatars as broad-ish **surface** desires (not core desires)
  - [ ] Order by scope, urgency, staying power; pick the one that fits the revenue stage
  - [ ] Research the Meta Ad Library and Reddit for labels, behaviors, new desires, headline lines; verify facts
- Sub-avatar procedure [L076–L077]:
  - [ ] Confirm the product truly delivers the desire and the mechanism is believable
  - [ ] Search each remaining category on Reddit/Google (desire, emotion, demographic, experience searches)
  - [ ] Write at least 4 sub-avatars (one per category), give each a label (light sleeper, night shifter…)
  - [ ] Flag assumptions as assumptions
- **How many core avatars:** $0–$100K/month one (99%: a single desire-based core avatar; switch desire only after 2–4 weeks of exhausting sub-avatars); above $500K/month 2–3; $1M–$10M/month 3–10; "You EARN the right to go broader."

### Step 5 – Turn sub-avatars into angles [L078–L080] → references/ad-definitions-and-angles.md
- Use the six definitions: 3:2:2, batch #, concept/swing, angle, variations, format.
- **Every ad needs an angle** (the main reason to buy). Concepts (us vs them, before/after, UGC, post-it notes) are not angles – ask "of what?". Write the angle even when the concept is the angle.
- Manual extraction: desire → behavior → gap (Nose Strip Sleeper → "better than nose strips"). Keep angles actionable.
- Write **direct** hooks first ("14+ Hours. No Swelling").
- For AI help: give the angle prompt (verbatim, as PDF) plus product info and at least one sub-avatar (desire + behavior is enough); expect 3 angles × 3 hooks with a testing priority.

### Step 6 – Choose the testing method [L081–L083] → references/testing-methods.md, references/concept-planning-and-growth-guide.md
- **Marksman** = several angles at once (one variation each) → finds direction. **Sniper** = one angle, several executions → goes deep. Back to Marksman when an angle plateaus. **Shotgun** = only for creator/UGC content, never for creative strategy.
- If confused: Marksman = image ads; Sniper = video ads.
- Video Marksman: specific hooks, generic hold built on the core avatar's desire. Sniper: hold specific to the sub-avatar (behaviors, experiences, emotions) – no generic feature lists.
- 2–4 creatives per concept is fine; never above four.
- Volume without a team: about one concept a day (5–7 concepts/week, 15–20 ads).
- After a winner: hypothesis on why → test it → research → bigger Sniper swing (CarePod: stainless steel → parents + AI voiceover storytelling, $10K → $80K/week at the same ROAS).

### Step 7 – Plan and track in the 3.0 Growth Guide [L084–L086] → references/concept-planning-and-growth-guide.md
- [ ] Write 5–10 concepts, each with concept, explanation, angle(s) + sub-avatar, variations, format, method
- [ ] Fill Desires/Core Avatar and Sub Avatars/Angles tabs first
- [ ] Add each concept to the Ad Roadmap with batch #, date, author, desire, sub-avatar, angle(s), breakthrough memo (what/why/how – never start with how), awareness level, file type, ad type (iteration/imitation/ideation)
- [ ] Label ads in Meta with the batch # at ad set and ad level
- [ ] Status Working → Learning → wait 7 days → mark result (Breakthrough / Spend winner / KPI winner / Loser) → Done only after learnings
- [ ] Keep the daily log; watch the hit rate (Breakthroughs + Spend Winners ÷ all marked)

## Decision rules
- Desire vs demographic first? Always desire first; demographics last, only when the product works better for a demographic or the desire is huge.
- Broad vs specific? The broader the avatar, the better product, offer, brand and marketing must be. Lower revenue = more specific.
- Which sophistication response? New information is something everyone can do; new mechanism is the most powerful; new identity (brand) is hardest – for most, use a sharper avatar.
- Angle failed? If it was research-backed, suspect execution (congruence, generic hold, too-tight variations) before writing the angle off; if it was product-first (e.g. "doctor-designed"), people may just not care.
- Competitor winner? Study it (desire, behavior/experience, avatar) and say it better; never rip it.
- Bad month? Check the Desire Calendar; make variations of current winners (or ads that died) aimed at that month's peaking desires.

## Common mistakes the course warns about
- Listing features ("nobody cares"); targeting desires the product can't deliver or that are already met [L057].
- Using AI output as truth; letting Claude pretend to know what you advertise [L058–L059].
- Writing the desire in your words instead of the customer's ("hydrated") [L063].
- Lazy iterations that change the desire ("collars" vs "choking") [L061].
- Fear-mongering (very low valence + high intensity) → bans and bad customers [L068].
- Demographic, non-actionable personas; grouping by core desire under $500K/month; combining desires [L071].
- Switching core avatars too early / losing focus [L071].
- Calling a concept or format an angle; "three reasons why" of nothing [L078–L079].
- Incongruent hook/visual pairs; tiny swings ("the world's cleanest" vs "the cleanest") [L067].
- Half-Marksman/half-Sniper holds; generic holds in Sniper tests; variations too tight [L083].
- Shotgunning dozens of tiny hook iterations [L081].
- Marking "Done" without learnings; not labelling batch numbers in Meta [L085].

## Where it comes from
| Lesson | Title |
|---|---|
| L056 | Organizing Insights Overview (Must-Watch) |
| L057–L059 | Understanding Your Product – Parts 1–3 |
| L060 | Action Item: Complete Understanding Product Doc |
| L061 | Understanding & Applying Desire – Part 1 |
| L062 | The Desire Calendar – Part 2 |
| L063 | How To Find Desires – Part 3 |
| L064 | Action Item: Start Your Desire Hunt |
| L065 | Understanding Market Sophistication – Part 1 |
| L066 | How To Find & Apply New Mechanisms – Part 2 |
| L067 | Action Item: Find New Mechanisms |
| L068 | How To Find & Apply New Information – Part 3 |
| L069 | Action Item: Find New Information |
| L070 | How To Find & Apply New Identities* – Part 4 |
| L071 | The Evolve Avatar Training |
| L072 | Evolve Avatar Training (AI Podcast Version) |
| L073 | Action Item: Take a Breather |
| L074 | How To Build Core Avatars |
| L075 | Action Item: Identify Your Core Avatars |
| L076 | How To Build Sub Avatars |
| L077 | Action Item: Create Your Sub Avatars |
| L078 | Understanding Ad Definitions |
| L079 | How To Come Up With Ad Angles |
| L080 | Action Item: Come Up With New Ad Angles |
| L081–L082 | The 3 Testing Methods – Parts 1–2 |
| L083 | Putting All The Planning Together (Examples) |
| L084 | Action Item: Plan Your 5–10 First Concepts |
| L085 | The 3.0 Evolve Growth Guide |
| L086 | Action Item: Make a Copy + Add Your Concepts |

## Reference files
- `references/product-understanding.md` – why this module exists (four whys, three belief-builders), physical vs functional, mechanisms, the verbatim Product Overview Document, the dog-harness worked example, the Claude-project shortcut [L056–L060].
- `references/desire.md` – the Desire Document (instincts, tech problems, forces of change, headline combinations, scope/urgency/staying power, ranking, elevation strategy) and the full Desire Calendar with data [L061–L062].
- `references/desire-hunting.md` – live desire hunting (collagen, menopause), the Desire Hunting template, and the verbatim Desire AI Deep Research Prompt + How To Find Desires guide [L063–L064].
- `references/market-sophistication.md` – five stages, Avatar–Sophistication Gap, Big 3 responses, congruent hook testing, CarePod proof, ethics (valence/intensity), verbatim New Mechanism Finder and New Information Finder prompts + mini prompt, new identity [L065–L070].
- `references/avatar-system.md` – the Evolve Avatar Training: scale, Core 5 with examples and checkers, beliefs, avatars per revenue stage, secondary-emotions reference; L072 podcast and L073 breather notes [L071–L073].
- `references/core-and-sub-avatars.md` – blackout-blinds worked example for core avatars and sub-avatars, research searches, labels, Claude hook prompts [L074–L077].
- `references/ad-definitions-and-angles.md` – six definitions, concept vs angle, angle spectrum, direct hooks, desire → behavior → gap, verbatim angle prompt [L078–L080].
- `references/testing-methods.md` – Marksman, Sniper, Shotgun, realistic volume, CarePod breakdown with exact Ads Manager numbers [L081–L082].
- `references/concept-planning-and-growth-guide.md` – six worked concept examples, hooks/holds on video vs images, 5–10 concepts, the 3.0 Growth Guide tabs, columns, breakthrough memo and results definitions [L083–L086].

Not available in the notes: the L057/L060 "Examples For Reference" Google Doc, the Plutchik wheel, the f.io example ad videos (L068), the Canva Ad Templates (L083), Spencer's YouTube video (full version is L067), and the desire-calendar research prompt (L062).
The L007 Project Goal Prompt (referenced in L059) is quoted verbatim in the `goat-pro-market-research` skill (references/research-setup-and-document.md).
