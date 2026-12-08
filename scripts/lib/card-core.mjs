export const SETUP_STEPS = ["business", "logins", "tools", "app", "finder", "plan", "week1", "autopilot"];
export const STATUSES = ["idea","draft","waiting","approved","scheduled","posted","skipped","failed"];
export const TRANSITIONS = {
  idea: ["draft","waiting","skipped"],
  waiting: ["idea","draft","skipped"],
  draft: ["approved","idea","waiting","skipped"],
  approved: ["scheduled","idea","failed","skipped"],
  scheduled: ["posted","failed"],
  failed: ["approved","skipped"],
  posted: [],
  skipped: ["idea"],
};
export const COLUMNS = [
  {key:"idea", label:"Санаа", statuses:["idea"]},
  {key:"draft", label:"Ноорог", statuses:["draft"]},
  {key:"waiting", label:"Таныг хүлээж", statuses:["waiting","failed"]},
  {key:"approved", label:"Батлагдсан", statuses:["approved"]},
  {key:"scheduled", label:"Товлосон", statuses:["scheduled"]},
  {key:"posted", label:"Нийтлэгдсэн", statuses:["posted"]},
];

export function eventsFor(platforms) {
  const out = [];
  if (platforms.some(p => p === "instagram" || p === "facebook")) out.push("meta");
  if (platforms.includes("tiktok")) out.push("tiktok");
  return out;
}

const p2 = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`; // local date
export function historyLine(now, by, from, to, note) {
  return `${ymd(now)} ${p2(now.getHours())}:${p2(now.getMinutes())} · ${by} · ${from} → ${to}` + (note ? ` · ${note}` : "");
}

export function cleanPlatforms(platforms) {
  const out = [].concat(platforms ?? []).map(p => String(p).trim()).filter(Boolean);
  const bad = out.find(p => !["instagram", "facebook", "tiktok"].includes(p));
  if (bad) throw new Error(`unknown platform ${bad}`);
  if (!out.length) throw new Error("needs at least one platform");
  return out;
}
const keepEvents = (o, events) => Object.fromEntries(events.filter(e => e in (o ?? {})).map(e => [e, o[e]]));

export function newCard(fields, {id, by, now}) {
  const platforms = cleanPlatforms(fields.platforms), events = eventsFor(platforms);
  const uploaded = Object.fromEntries(events.map(e => [e, null]));
  return {...fields, platforms, times: keepEvents(fields.times, events), id, status: "idea", waiting_on: null, uploaded, history: [historyLine(now, by, "new", "idea")]};
}

export function applyStatus(card, to, {by, now, note, waitingOn, expectedFrom}) {
  if (expectedFrom && card.status !== expectedFrom) throw new Error(`stale: card is ${card.status}, expected ${expectedFrom}`);
  if (!(TRANSITIONS[card.status] ?? []).includes(to)) throw new Error(`bad transition ${card.status}→${to}`);
  if (to === "waiting" && !waitingOn) throw new Error("waiting needs waitingOn");
  return {
    ...card, status: to, waiting_on: to === "waiting" ? waitingOn : null,
    history: [...card.history, historyLine(now, by, card.status, to, note)],
  };
}

export function changeMedia(card, media, platforms, {by, now, note}) {
  if (!["idea", "draft", "waiting"].includes(card.status)) throw new Error("media change needs idea, draft or waiting");
  if (!["carousel", "video-member", "video-ai"].includes(media)) throw new Error(`unknown media ${media}`);
  platforms = cleanPlatforms(platforms);
  const events = eventsFor(platforms);
  for (const e of events) if (!(e in card.uploaded)) throw new Error(`cannot add event ${e}`);
  return {
    ...card, media, platforms, times: keepEvents(card.times, events), uploaded: keepEvents(card.uploaded, events),
    history: [...card.history, historyLine(now, by, card.status, card.status, `media: ${card.media} → ${media}; platforms: ${platforms.join(",")}` + (note ? ` · ${note}` : ""))],
  };
}

export function markUploaded(card, event, publishAt, {by, now}) {
  if (!(event in card.uploaded)) throw new Error(`unknown event ${event}`);
  if (card.uploaded[event]) throw new Error(`${event} is already uploaded`);
  if (!publishAt) throw new Error("publishAt needed");
  if (card.status !== "approved") throw new Error("uploaded needs an approved card");
  const c = {...card, uploaded: {...card.uploaded, [event]: publishAt}, history: [...card.history, historyLine(now, by, card.status, card.status, `uploaded ${event} ${publishAt}`)]};
  return Object.values(c.uploaded).every(Boolean) ? applyStatus(c, "scheduled", {by, now}) : c;
}

// Drops one event that was never uploaded (its time passed); the card is scheduled once the rest is up.
export function dropEvent(card, event, {by, now, note}) {
  if (card.status !== "approved") throw new Error("drop-event needs an approved card");
  if (!(event in (card.uploaded ?? {}))) throw new Error(`unknown event ${event}`);
  if (card.uploaded[event]) throw new Error(`${event} is already uploaded`);
  const platforms = card.platforms.filter(p => !eventsFor([p]).includes(event)), events = eventsFor(platforms);
  if (!events.length) throw new Error("drop-event needs another event left on the card");
  const c = {
    ...card, platforms, times: keepEvents(card.times, events), uploaded: keepEvents(card.uploaded, events),
    history: [...card.history, historyLine(now, by, card.status, card.status, `dropped ${event}` + (note ? ` · ${note}` : ""))],
  };
  return Object.values(c.uploaded).every(Boolean) ? applyStatus(c, "scheduled", {by, now}) : c;
}

// scheduled → failed with every upload reset, so a Retry (failed → approved) uploads everything again.
export function clearUploads(card, {by, now, note, expectedFrom}) {
  if (card.status !== "scheduled") throw new Error("--clear-uploads needs a scheduled card");
  const c = applyStatus(card, "failed", {by, now, note: [note, "uploads cleared"].filter(Boolean).join(" · "), expectedFrom});
  return {...c, uploaded: Object.fromEntries(Object.keys(card.uploaded ?? {}).map(e => [e, null]))};
}

export function moveCard(card, date, {by, now}) {
  const [y, m, d] = String(date).split("-").map(Number);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10) !== date) throw new Error(`bad date ${date}`);
  if (date <= ymd(now)) throw new Error("move needs a future date");
  if (!["idea","draft","waiting","approved","failed"].includes(card.status) || Object.values(card.uploaded ?? {}).some(Boolean))
    throw new Error("move needs a card with nothing uploaded yet");
  return {...card, date, history: [...card.history, historyLine(now, by, card.status, card.status, `moved: ${card.date} → ${date}`)]};
}

export function columnOf(card) {
  return COLUMNS.find(c => c.statuses.includes(card.status))?.key ?? null;
}

export function boardSummary(cards) {
  const counts = COLUMNS.map(col => `${col.label} ${cards.filter(c => columnOf(c) === col.key).length}`).join(" · ");
  const waiting = cards.filter(c => c.status === "waiting").map(c => `${c.id} · ${c.date ?? "-"} · ${c.waiting_on}`);
  return [counts, ...waiting].join("\n");
}
