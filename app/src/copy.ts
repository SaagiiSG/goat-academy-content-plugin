// Every word the member sees. Marketing terms stay English: hook, avatar, angle, CTA.
export const t = {
  app: "GOAT студи",
  goal: "Сарын зорилго",
  noGoal: "Зорилго хараахан алга",
  avatar: "Avatar",
  angle: "Angle",
  waitingYou: "Таныг хүлээж",
  makeNext: "Дараагийнхыг хийх",
  queued: "Дараалалд",
  queuedToast: "Дараалалд орлоо. Claude-аа нээгээрэй, шууд эхэлнэ.",
  queuedAnyway: "Хүсэлтийг хүлээж авлаа. Пост энэ хооронд өөрчлөгдсөн ч Claude үүнийг шалгаад хийнэ.",
  empty: "Хоосон",
  noHook: "Hook хараахан алга",
  hookB: "Hook B",
  busy: "Хадгалж байна",
  close: "Хаах",

  install: "Апп болгон суулгах",
  openApp: "Апп-аа нээх",
  readOnly: "Зөвхөн харах горим. Файлд хандах эрхийг асаавал бүрэн ажиллана.",
  steps: [
    "Энэ хуудсыг апп болгон суулгаад, аппаа нээнэ.",
    "Файлд хандах эрх асуухад зөвшөөрнө.",
    "Өмнө нь татгалзсан бол «Эрхийн тохиргоо»-г дарж асаана.",
  ],
  allow: "Эрх өгөх",
  manage: "Эрхийн тохиргоо",
  missing: "Студи хараахан тохируулаагүй байна. Claude Code дээр /goat-setup гэж бичээрэй.",
  loadFail: "Самбарыг уншиж чадсангүй.",

  format: "Формат",
  desire: "Хүсэл",
  script: "Скрипт",
  caption: "Тайлбар бичвэр",
  slides: "Слайд",
  video: "Видео",
  play: "Тоглуулах",
  history: "Түүх",
  question: "Таны хариу хэрэгтэй",
  answerPh: "Хариугаа энд бичнэ үү",
  answer: "Хариулах",
  drop: "Бичлэгээ энд чирж оруулна уу",
  pick: "Файл сонгох",
  failedWhy: "Яагаад бүтэлгүйтсэн бэ",
  noReason: "Шалтгаан бичигдээгүй.",
  notePh: "Юу нь таалагдсан, юу нь үгүй вэ?",

  approve: "Батлах",
  change: "Өөрчлөх",
  skip: "Алгасах",
  retry: "Дахин оролдох",
  restore: "Сэргээх",
  approved: "Батлагдлаа.",
  skippedToast: "Алгаслаа.",
  restored: "Санаа руу буцлаа.",
  retried: "Батлагдсан руу буцлаа. Дараагийн товлолоор орно.",

  notifyDraft: "Шинэ ноорог бэлэн: ",
  notifyWaiting: "Таны хариу хэрэгтэй: ",

  status: {
    new: "Шинэ", idea: "Санаа", draft: "Ноорог", waiting: "Таныг хүлээж", approved: "Батлагдсан",
    scheduled: "Товлосон", posted: "Нийтлэгдсэн", skipped: "Алгассан", failed: "Бүтэлгүйтсэн",
  } as Record<string, string>,
  media: { carousel: "Карусель", "video-member": "Видео", "video-ai": "AI видео" } as Record<string, string>,
  platform: { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" } as Record<string, string>,
  days: ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"],

  errStale: "Энэ пост өөр газар өөрчлөгдсөн байна. Самбарыг шинэчиллээ.",
  errMove: "Энэ пост одоо өөр төлөвт байгаа тул энэ алхмыг хийх боломжгүй. Самбарыг шинэчиллээ.",
  errPerm: "Файлд хандах эрх алга. Эрхийн тохиргооноос асаана уу.",
  errMissing: "Файл олдсонгүй.",
  errBusy: "Өөр үйлдэл явж байна. Хэдэн секундын дараа дахин дарна уу.",
  errGeneric: "Алдаа гарлаа. Дахин оролдоно уу.",
}

/** English errors from card-core and the desktop API, said in Mongolian. Data-layer messages are already Mongolian. */
export function errText(e: unknown): string {
  const m = String((e as Error)?.message ?? e)
  if (m.startsWith("stale")) return t.errStale
  if (m.startsWith("bad transition")) return t.errMove
  if (m.startsWith("EPERM")) return t.errPerm
  if (m.startsWith("ENOENT")) return t.errMissing
  if (m.startsWith("EBUSY")) return t.errBusy
  if (/[Ѐ-ӿ]/.test(m)) return m
  return t.errGeneric
}
