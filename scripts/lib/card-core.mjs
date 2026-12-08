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
export function historyLine(now, by, from, to, note) {
  const t = `${now.getFullYear()}-${p2(now.getMonth()+1)}-${p2(now.getDate())} ${p2(now.getHours())}:${p2(now.getMinutes())}`;
  return `${t} · ${by} · ${from} → ${to}` + (note ? ` · ${note}` : "");
}

export function newCard(fields, {id, by, now}) {
  const uploaded = Object.fromEntries(eventsFor(fields.platforms ?? []).map(e => [e, null]));
  return {...fields, id, status: "idea", waiting_on: null, uploaded, history: [historyLine(now, by, "new", "idea")]};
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
  const events = eventsFor(platforms);
  for (const e of events) if (!(e in card.uploaded)) throw new Error(`cannot add event ${e}`);
  const keep = o => Object.fromEntries(events.filter(e => e in (o ?? {})).map(e => [e, o[e]]));
  return {
    ...card, media, platforms, times: keep(card.times), uploaded: keep(card.uploaded),
    history: [...card.history, historyLine(now, by, card.status, card.status, `media: ${card.media} → ${media}; platforms: ${platforms.join(",")}` + (note ? ` · ${note}` : ""))],
  };
}

export function markUploaded(card, event, publishAt, {by, now}) {
  if (!(event in card.uploaded)) throw new Error(`unknown event ${event}`);
  if (!publishAt) throw new Error("publishAt needed");
  const c = {...card, uploaded: {...card.uploaded, [event]: publishAt}, history: [...card.history, historyLine(now, by, card.status, card.status, `uploaded ${event} ${publishAt}`)]};
  return card.status === "approved" && Object.values(c.uploaded).every(Boolean)
    ? applyStatus(c, "scheduled", {by, now}) : c;
}

export function moveCard(card, date, {by, now}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(new Date(date))) throw new Error(`bad date ${date}`);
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
