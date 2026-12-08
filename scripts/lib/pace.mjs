// Pace rules keep members' accounts from being flagged. Never relax them.
export const MAX_EVENTS_PER_DAY = 2, MIN_GAP_HOURS = 4, MAX_UPLOADS_PER_DAY = 2;

const OFFSETS = {1:[0], 2:[0,3], 3:[0,2,4], 4:[0,2,4,6], 5:[0,1,3,4,6], 6:[0,1,2,4,5,6], 7:[0,1,2,3,4,5,6]};
const p2 = n => String(n).padStart(2, "0");

// UTC date maths on the string, so DST never shifts a day.
export function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export function localToday(now = new Date()) {
  return `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())}`;
}
export function planSlots({start, weeks = 4, perWeek = 4, events}) {
  if (perWeek > 7) throw new Error("at most 7 posts a week");
  const offs = OFFSETS[perWeek];
  if (!offs) throw new Error(`bad perWeek ${perWeek}`);
  const times = events.length > 1 ? {meta: "12:30", tiktok: "20:00"} : {[events[0]]: "20:00"};
  const out = [];
  for (let w = 0; w < weeks; w++) for (const o of offs) out.push({date: addDays(start, w * 7 + o), times: {...times}});
  return out;
}
const validTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const mins = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export function checkPace(slots) {
  const byDate = {};
  for (const s of slots) (byDate[s.date] ??= []).push(...Object.entries(s.times ?? {}));
  const problems = [];
  for (const [date, evs] of Object.entries(byDate).sort()) {
    if (evs.length > MAX_EVENTS_PER_DAY) problems.push(`${date}: нэг өдөр ${evs.length} нийтлэл байна, хамгийн ихдээ ${MAX_EVENTS_PER_DAY}`);
    const bad = evs.filter(([, v]) => !validTime(v));
    if (bad.length) { problems.push(`${date}: цаг буруу байна (${bad.map(([e, v]) => `${e} "${v}"`).join(", ")}), HH:MM хэлбэртэй байх ёстой`); continue; }
    const t = evs.map(([, v]) => mins(v)).sort((a, b) => a - b);
    for (let i = 1; i < t.length; i++)
      if (t[i] - t[i - 1] < MIN_GAP_HOURS * 60) problems.push(`${date}: нийтлэлийн завсар ${MIN_GAP_HOURS} цагаас бага байна`);
  }
  return problems;
}
export function canUpload(state, event, now = new Date()) {
  const left = Math.max(0, MAX_UPLOADS_PER_DAY - (state.upload_log?.[localToday(now)]?.length ?? 0));
  const cd = state.cooldown_until ?? {};
  const keys = event === "meta" ? ["meta", "instagram", "facebook"] : [event];
  const bad = keys.find(k => cd[k] && isNaN(new Date(cd[k])));
  if (bad) return {ok: false, left, reason: `${bad} хүлээлтийн цагийг уншиж чадсангүй (${cd[bad]})`};
  const blocked = keys.find(k => cd[k] && new Date(cd[k]) > now);
  if (blocked) return {ok: false, left, reason: `${blocked} 48 цагийн хүлээлтэд байна (${cd[blocked]} хүртэл)`};
  if (left <= 0) return {ok: false, left: 0, reason: `өнөөдөр ${MAX_UPLOADS_PER_DAY} upload хийсэн`};
  return {ok: true, left};
}
export function logUpload(state, {card, event, publish_at}, now = new Date()) {
  const day = localToday(now);
  if ((state.upload_log?.[day] ?? []).some(x => x.card === card && x.event === event)) return state; // a repeat after a refused card write
  return {...state, upload_log: {...state.upload_log, [day]: [...(state.upload_log?.[day] ?? []), {card, event, publish_at}]}};
}
