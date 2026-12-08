# 🐐 GOAT контент студи (Claude Code plugin)

<p align="center"><img src="assets/poster.png" alt="GOAT контент студи"></p>

GOAT Academy-ийн гишүүдэд зориулсан контент студи. Нэг суултаар та
**4 долоо хоногийн төлөвлөгөө** болон **бүтэн хийгдсэн эхний долоо хоногоо** авна. Дараа нь
студи өдөр бүр өөрөө ажиллана.

1. **Үнэгүй вирал формат ологч.** Таны niche-д жижиг аккаунтууд дээр ажиллаж буй форматыг
   бодит датагаар олно.
2. **Origins-ээр удирддаг санааны хөдөлгүүр.** Бүтээгдэхүүн, desire, avatar, angle нь
   "худалдан авагчид юу хэлэх"-ийг шийднэ; Jun Yuh-ийн арга нь "яаж үзэгдэхүйц болгох"-ыг шийднэ.
3. **Карт ба самбар.** Пост бүр нэг карт. 4 долоо хоногийн төлөвлөгөө самбар дээр харагдана.
4. **Видео, carousel бүтээнэ.** Скрипт, caption бичиж, монгол дуу хоолойтой AI видео болон
   carousel хийнэ.
5. **Товлоно.** Instagram, Facebook (Meta Business Suite) болон TikTok (TikTok Studio)-д
   байршуулж, төлөвлөсөн цагт нь нийтлэгдэхээр тавина.
6. **Суралцана.** Үр дүнг уншиж, ажилласныг дараагийн төлөвлөгөөнд тусгана.

Эхний 8 пост бүрийг танд үзүүлж таны амтыг сурна. Дараа нь зөвшөөрвөл бүрэн өөрөө ажиллана.

## Суулгах

Шаардлага:

- **Claude desktop апп** ([татах](https://claude.com/download)), **Code** таб дээр ажиллуулна.
- **Өөрийн хувийн Claude Pro эсвэл Max account.**
- **Node.js.** Үлдсэнийг (Google Chrome, ffmpeg, whisper-cpp, GOAT видео plugin-ууд) тохиргооны
  үеэр Claude өөрөө суулгана.

Claude апп-ын **Code** таб дээр дараах хоёр командыг бичнэ:

```
/plugin marketplace add SaagiiSG/goat-academy-content-plugin
```

```
/plugin install goat-content-machine@goat-content-machine
```

Апп-аа дахин нээгээрэй. Эхний чатад Claude өөрөө `/goat-setup` суултыг санал болгоно.
Суулт нь алхам алхмаар явна: бизнесийн профайл, нэвтрэлт (Instagram, TikTok, Meta Business
Suite), хэрэгсэл, самбар апп, вирал формат судалгаа, 4 долоо хоногийн төлөвлөгөө, эхний долоо
хоногийг хийж батлуулах, autopilot. Usage limit-д хүрээд зогссон ч дараагийн удаа зогссон
алхмаасаа үргэлжилнэ.

## Командууд

| Команд | Юу хийх |
|---|---|
| `/goat-setup` | Эхний суулт (үргэлжлүүлж болно) |
| `/goat-viral-format` | Үнэгүй вирал формат олох |
| `/goat-ideas` | Origins-ээр удирдуулсан санааны сан дүүргэх |
| `/goat-plan` | 4 долоо хоногийн төлөвлөгөө, самбар |
| `/goat-make` | Карт бүрийг дууссан carousel эсвэл видео болгох |
| `/goat-schedule` | Батлагдсан постуудыг Instagram, Facebook, TikTok-д товлох |
| `/goat-week` | Төлөвлөх, бүтээх, товлохыг дараалан ажиллуулах товчлол |
| `/goat-review` | Үр дүн уншиж суралцах |
| `/goat-audit` | Профайлын аудит (Jun Yuh-ийн аргачлалаар) |
| `/goat-autopilot` | Өдөр бүр өөрөө ажилладаг болгох / унтраах |
| `/goat-studio` | Самбар апп суулгах, нээх, шинэчлэх |

## Самбар апп (GOAT студи)

Самбар апп таны 4 долоо хоногийн постыг картаар харуулна. Үүнийг **Claude desktop апп**-аас
суулгана (browser-оос биш): `/goat-studio` гэж бичвэл Claude таны өөрийн claude.ai account-д
нийтэлж, апп болгон суулгах заавар өгнө. Апп-д нэмэлт төлбөр байхгүй, зөвхөн таны Claude
багцыг ашиглана. Апп-аас өгсөн хүсэлтийг Claude хүлээн авч гүйцэтгэнэ.

## Аюулгүй байдлын дүрэм

Claude-ийн browser-оос **өдөрт хамгийн ихдээ 2 upload, 2 нийтлэх цаг**, хооронд нь 4+ цаг.
Instagram + Facebook (Meta Business Suite) нь нэг гэж тооцогдоно; TikTok тусдаа. Тиймээс
төлөвлөгөөг өдөр өдрөөр байршуулна. Платформ сэжиглэх шинж (captcha, анхааруулга) гарвал тэр
платформд 48 цаг юу ч хийхгүй. Энэ нь bot гэж тэмдэглүүлэхээс хамгаална.

## Вирал формат гэж юу вэ

**Жижиг аккаунт (≤100K дагагч) өөрийн бусад тогтсон постуудынхаа медианаас 3 дахин буюу
түүнээс их үзэлт авсан бичлэг.** Тооцохдоо:

- 7 хоногоос шинэ постыг оруулахгүй (үзэлт нь тогтоогүй байна).
- Pin хийсэн пост, зарыг оруулахгүй.
- Аккаунтад тогтсон пост дор хаяж 8 байх ёстой.

Том аккаунт дагагчдынхаа хүчээр үзэлт авдаг. Жижиг аккаунтын огцом өсөлт бол *формат*
ажилласны баталгаа, үүнийг та давтаж чадна.

## Видео

Видеог GOAT-ийн видео plugin-ууд хийнэ. Тохиргооны үеэр Claude таны бизнест тохирохыг нь
суулгана:

| Plugin | Юунд |
|---|---|
| [Doodle Notes](https://github.com/SaagiiSG/goat-doodle-notes), [Word Behind](https://github.com/SaagiiSG/goat-word-behind), [Grid Explainer](https://github.com/SaagiiSG/goat-grid-explainer), [Scrapbook](https://github.com/SaagiiSG/goat-scrapbook), [Product Void](https://github.com/SaagiiSG/goat-product-void), [Proof Frame](https://github.com/SaagiiSG/goat-proof-frame) | Таны өөрийн бичлэг, зургийг эдитлэнэ |
| [Animation Engine, Avatar Maker](https://github.com/SaagiiSG/goat-academy-plugins) | Нүүр харуулахгүй AI анимэйшн, монгол дуу хоолойтой; таны cartoon аватар |

## Төлбөртэй үйлчилгээ

Та зөвхөн эдгээрийг төлнө: **Claude, Grok, Higgsfield, kie.ai, ElevenLabs.** Өөр төлбөртэй
үйлчилгээ шаардахгүй. Plugin, самбар апп, вирал формат ологч, carousel, товлолт үнэгүй.

Үнэ, багц нь үйлчилгээ бүрийн өөрийн сайтад байна; сарын төсвөө тохиргооны үеэр хэлнэ,
Claude түүнээс хэтрүүлэхгүй.

## Нууцлал

- Зөвхөн нийтэд нээлттэй бичлэгийн тоон үзүүлэлт (views, likes, comments) ба caption-ийг
  уншина. Дагагчдын жагсаалт, хувь хүний мэдээлэл цуглуулахгүй.
- Бүх тохиргоо, профайл, контент зөвхөн таны компьютерт (`~/.goat-academy/`) хадгалагдана.
- Claude нууц үг хэзээ ч бичихгүй: та browser цонхонд өөрөө нэвтэрнэ. ElevenLabs түлхүүрээ
  `~/.goat-academy/keys.env` файлд өөрөө бичнэ.
- Зөвхөн таны өөрийн аккаунтад, таны долоо хоногийн хавтас дахь файлыг нийтэлнэ.
- Нууц үг, token-оо хэзээ ч чатад бүү бич.

## Бүтэц

```
.claude-plugin/        plugin.json, marketplace.json
.mcp.json              Туслах browser (Playwright): carousel зурах, файл upload хийх
WORKSPACE.md           ~/.goat-academy/ хавтасны бүтэц, карт, горимууд, browser-ийн дүрэм
scripts/               cards.mjs: картын хэрэгсэл (самбар, хуваарь, хурдны дүрэм)
hooks/                 Суултын болон шинэчлэлийн сануулга (Node)
skills/
  goat-setup/          Эхний суулт
  goat-viral-format/   Вирал формат ологч (+ score.js, free_fetch.py)
  goat-ideas/          Санааны хөдөлгүүр (brain/: Origins ба Jun Yuh)
  goat-plan/           4 долоо хоногийн төлөвлөгөө
  goat-make/           Видео, carousel бүтээх
  goat-schedule/       Meta Business Suite, TikTok Studio-д товлох
  goat-review/         Үр дүнгээс суралцах
  goat-audit/          Профайл аудит
  goat-autopilot/      Өдөр бүрийн автомат ажиллагаа
  goat-studio/         Самбар апп
  goat-week/           Товчлол
```

---

**English:** GOAT Content Studio, a Claude Code plugin for GOAT Academy members (Mongolian-first). A free viral-format finder (small accounts, 3x the median of their other settled posts), an Origins-led idea brain, cards and a board app, and scheduling to Instagram, Facebook and TikTok. One sitting gives a 4-week plan and a finished first week. Members pay only for Claude, Grok, Higgsfield, kie.ai and ElevenLabs.

License: MIT
