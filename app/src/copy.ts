// Every word the member sees. Marketing terms stay English: hook, avatar, angle, CTA.
export const t = {
  app: "GOAT студи",
  goal: "Сарын зорилго",
  noGoal: "Зорилго хараахан алга",
  avatar: "Avatar",
  angle: "Angle",
  makeNext: "Дараагийнхыг хийх",
  queued: "Дараалалд",
  queuedToast: "Дараалалд орлоо. Claude-аа нээгээрэй, шууд эхэлнэ.",
  openedCode: "Claude Code нээгдлээ. /goat-make бичигдсэн байгаа: Enter дарахад эхэлнэ.",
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
  permDenied: "Татгалзсан байна. «Эрхийн тохиргоо»-г дараад Full access-ийг асаана уу, эсвэл апп-аа хаагаад дахин нээж «Эрх өгөх»-ийг дарна уу.",
  permAgain: "Эрх хараахан нээгдээгүй. Дахин дарна уу, эсвэл «Эрхийн тохиргоо»-г ашиглана уу.",
  permUnavailable: "Энэ цонхонд эрх нээгдэхгүй байна. Claude апп дээр энэ апп-ыг суулгасан account-аа сонгоод, апп-аа хаагаад дахин нээнэ үү.",
  permFail: "Эрх асууж чадсангүй. Апп-аа хаагаад дахин нээж «Эрх өгөх»-ийг дарна уу.",
  // 8 Dec: there is no Permissions item in the macOS menu bar; closing and reopening the app is what worked.
  permMenu: "Эрхийн цонх нээгдсэнгүй. Апп-аа хаагаад дахин нээж «Эрх өгөх»-ийг дарна уу. Болохгүй бол Claude апп дээр энэ апп-ыг суулгасан account-аа сонгосон эсэхээ шалгаарай.",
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

  views: { today: "Өнөөдөр", month: "Сар", strategy: "Стратеги", board: "Самбар", stats: "Үр дүн" } as Record<string, string>,
  settings: "Тохиргоо",
  startView: "Нээх хуудас",
  startHelp: "Апп нээгдэхэд аль хуудас эхэлж харагдахыг сонгоорой.",
  viewHelp: {
    today: "Claude танаас юу хүлээж байгаа, дараагийн пост, өнөөдрийн хурд.",
    month: "4 долоо хоногийн бүх пост нэг календарьт, angle-ийн өнгөөр.",
    strategy: "Зорилго, avatar, хүсэл, angle, формат, mission нэг зурагт.",
    board: "Пост бүр ямар шатанд явааг багануудаар.",
    stats: "Долоо хоног бүрийн үзэлт, like, коммент.",
  } as Record<string, string>,
  // Words for each home view, one object per view file.
  cToday: {
    none: "Таныг юу ч хүлээгээгүй",
    prev: "Өмнөх",
    next: "Дараах",
    nextPost: "Дараагийн пост",
    u: [" хоног", "ц", "м"],
    noCool: "Cooldown алга",
    read: "уншилт",
    until: "хүртэл",
    month: "Сарын явц",
  },
  cMonth: {
    perWeek: "долоо хоногт",
    mixHead: "төлөвлөсөн / карт",
    publish: "Нийтлэх",
    open: "Бүтнээр нээх",
  },
  cStrategy: {
    cols: ["Зорилго", "Avatar", "Хүсэл", "Angle", "Формат", "Mission"],
    sub: (n: number) => `${n} дэд avatar`,
    hook: "hook = нэг пост",
    proof: "вирал нотолгоо",
    noProof: "нотолгоо алга",
    vsPlan: "карт / төлөвлөгөө",
    feed: "Фийд",
    next: "дараагийн 6",
    ask: "Claude-ийн асуулт",
    askOf: (n: number, d: string) => `1 / ${n} · ${d}-ны пост`,
  },
  today: "Өнөөдөр",
  posts: "пост",
  noPlan: "Төлөвлөгөө хараахан алга. Claude Code дээр /goat-plan гэж бичээрэй.",
  otherAngle: "Бусад angle",
  planned: "Төлөвлөсөн",
  posted: "Нийтлэгдсэн",
  views48: "Үзэлт 48 цаг",
  views7: "Үзэлт 7 хоног",
  likes: "Like",
  comments: "Коммент",
  saves: "Хадгалсан",
  noResults: "Үзэлтийн тоо хараахан алга. Пост нийтлэгдээд 48 цаг болоход /goat-review тоог энд бичнэ.",
  viewsChart: "7 хоногийн үзэлт, долоо хоног бүрээр",
  noStats: "Харуулах пост хараахан алга.",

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
