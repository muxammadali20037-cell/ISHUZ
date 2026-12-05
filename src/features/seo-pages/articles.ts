/**
 * "Maslahatlar" — ish qidiruvchilar uchun maqolalar (/maslahatlar/[slug]). Google'da "rezyume qanday yoziladi",
 * "tajribasiz ish", "Toshkentda ish topish" kabi so'rovlar bo'yicha chiqish uchun. Matn faqat o'zbekcha (lotin);
 * kirillcha versiya avtomatik (toLocaleUz). Uydirma statistika yo'q: faqat amaliy maslahat va saytdagi haqiqiy imkoniyatlar.
 */
import type { LandingId } from "./landings";

export type ArticleBlock = { h2: string } | { p: string } | { ul: string[] };

/** maqola oxiridagi "Foydali sahifalar" — ommabop qidiruv sahifalari yoki boshqa bo'limlar */
export type ArticleLink = LandingId | "students" | "post-worker";

export type ArticleText = { title: string; description: string; h1: string; lead: string; blocks: ArticleBlock[] };

export type Article = ArticleText & { slug: string; published: string; related: ArticleLink[] };

export const ARTICLES: Article[] = [
  {
    slug: "toshkentda-ish-topish",
    published: "2026-12-05",
    title: "Toshkentda ish topish: tez va xavfsiz yo'l",
    description: "Toshkentda ish qidiryapsizmi? Qaysi tumandan qidirish, o'zingiz haqingizda e'lon berish va ish beruvchiga qo'ng'iroq qilish bo'yicha amaliy maslahatlar.",
    h1: "Toshkentda qanday qilib tez ish topish mumkin",
    lead: "Poytaxtda ish ko'p, lekin ish qidiruvchi ham ko'p. Ko'pincha ishni eng tajribali odam emas, birinchi bo'lib to'g'ri murojaat qilgan odam oladi. Quyida qidiruvni tezlashtiradigan oddiy qadamlar.",
    blocks: [
      { h2: "Nima qidirayotganingizni aniqlang" },
      {
        p: "Avval o'zingizga uchta savol bering: qaysi sohada ishlay olaman, haftasiga necha soat bo'shman va eng kamida qancha maosh kerak. Javob aniq bo'lsa, e'lonlarni saralash ham, ish beruvchiga o'zingizni tanishtirish ham osonlashadi.",
      },
      { h2: "Uyga yaqin joydan boshlang" },
      {
        p: "Toshkentda ishga borib-kelishga kuniga bir-ikki soat ketishi oddiy hol. Yo'l haqi va vaqt ham maoshdan ketadi. Shuning uchun qidiruvni tumandan boshlang: qidiruvda shahar va tumanni tanlasangiz, yaqin atrofdagi e'lonlar chiqadi.",
      },
      { h2: "O'zingiz haqingizda e'lon bering" },
      {
        p: "Faqat vakansiya qidirib qolmang — ish beruvchilar ham xodim qidiradi. Ish topdimda ish qidiruvchi sifatida e'lon berish bepul: kasbingiz, tajribangiz va tumaningizni yozasiz, mos ish beruvchi o'zi bog'lanadi.",
      },
      { h2: "Tez javob bering" },
      {
        p: "Yangi e'longa birinchi kunlarda eng ko'p odam murojaat qiladi. Mos e'lon ko'rsangiz, kechiktirmay qo'ng'iroq qiling yoki ariza yuboring. Qo'ng'iroqda o'zingizni qisqa tanishtiring:",
      },
      { ul: ["ismingiz va qaysi e'lon bo'yicha qo'ng'iroq qilayotganingiz;", "shu sohadagi tajribangiz (yo'q bo'lsa — o'rganishga tayyorligingiz);", "qachondan ishga chiqa olishingiz."] },
      { h2: "Har kuni bir nechta murojaat qiling" },
      {
        p: "Bitta e'longa javob kutib o'tirmang. Har kuni bir nechta mos e'longa murojaat qiling va qayerga yozganingizni eslab qoling. Ish topdim orqali yuborgan arizalaringizni sayt yoki ilovada bir joyda ko'rib borasiz.",
      },
      { h2: "Ehtiyot bo'ling" },
      {
        p: "Ishga olish uchun oldindan pul so'rashsa — bu xavfli belgi. Halol ish beruvchi ishga qabul qilish, \"hujjat rasmiylashtirish\" yoki \"o'qitish\" uchun sizdan pul olmaydi. Batafsil — firibgar e'lonlarni ajratish haqidagi maqolada.",
      },
    ],
    related: ["kunlik-ish", "tajribasiz-ish", "yarim-kunlik-ish"],
  },
  {
    slug: "tajribasiz-birinchi-ish",
    published: "2026-12-05",
    title: "Tajribasiz ish qanday topiladi: birinchi ish uchun maslahatlar",
    description: "Tajribangiz yo'qmi? Birinchi ishni topish, rezyumeda tajriba o'rniga nimani yozish va qaysi ishlardan boshlash haqida amaliy maslahatlar.",
    h1: "Tajribasiz birinchi ishni qanday topish mumkin",
    lead: "\"Tajriba kerak\" deyishadi, tajriba esa ishdan keladi. Bu aylanadan chiqish mumkin: ko'p ish beruvchilar tajribadan ko'ra mas'uliyat va o'rganishga tayyorlikni qadrlaydi.",
    blocks: [
      { h2: "Qaysi ishlardan boshlash oson" },
      {
        p: "Ko'pincha tajriba so'ralmaydigan ishlar: sotuvchi-maslahatchi, kassir, ofitsiant, kuryer, call-markaz operatori, omborda yordamchi, administrator. Bunday ishlarda kerakli narsalarni joyida o'rgatishadi.",
      },
      { h2: "Rezyumeda tajriba o'rniga nima yozish kerak" },
      {
        ul: [
          "O'qish: qayerda va qaysi yo'nalishda o'qiysiz yoki o'qigansiz.",
          "Ko'nikmalar: kompyuter, tillar, haydovchilik guvohnomasi, hisob-kitob.",
          "Har qanday amaliy tajriba: o'quv amaliyoti, ko'ngillilik, oilaviy biznesda yordam, o'quv loyihasi.",
          "Shaxsiy sifatlar — faqat misol bilan: \"mas'uliyatliman\" emas, \"o'qishda darslarni qoldirmaganman\".",
        ],
      },
      { h2: "Suhbatda nima deyish kerak" },
      {
        p: "Tajribangiz yo'qligini yashirmang, lekin unga urg'u ham bermang. O'rganishga tayyorligingizni, qancha vaqt ishlay olishingizni va nega aynan shu ish qiziqtirishini ayting. Sinov muddatiga rozi ekaningizni aytsangiz, ish beruvchi uchun tavakkal kamayadi.",
      },
      { h2: "Talabalar uchun" },
      {
        p: "O'qish bilan birga ishlash uchun yarim kunlik, smenali yoki masofaviy ishlarni qidiring. Dars jadvalingizni oldindan ayting — ko'p ish beruvchilar smenani moslashtiradi. Stajirovka va amaliyot e'lonlari \"Talabalar uchun\" bo'limida jamlangan.",
      },
      { h2: "Qidiruvni qanday tezlashtirish mumkin" },
      {
        p: "Qidiruvda \"Tajribasiz\" filtrini yoqing — faqat tajriba talab qilinmaydigan e'lonlar qoladi. Shu bilan birga o'zingiz haqingizda bepul e'lon bering: ish beruvchilar ham yosh xodim qidiradi.",
      },
    ],
    related: ["tajribasiz-ish", "students", "yarim-kunlik-ish"],
  },
  {
    slug: "rezyume-yozish",
    published: "2026-12-05",
    title: "Rezyume qanday yoziladi: tuzilishi va maslahatlar",
    description: "Rezyumeni to'g'ri yozish: qaysi bo'limlar kerak, nimani yozmaslik kerak va ish beruvchi e'tiborini qanday tortish mumkin.",
    h1: "Rezyumeni qanday yozish kerak",
    lead: "Ish beruvchi rezyumeni bir qarashda ko'zdan kechiradi va tez qaror qiladi: o'qishda davom etadimi yoki keyingisiga o'tadimi. Shuning uchun rezyume qisqa, aniq va o'qishga oson bo'lishi kerak.",
    blocks: [
      { h2: "Rezyumeda qaysi bo'limlar bo'lishi kerak" },
      {
        ul: [
          "Ism-familiya va aloqa: telefon raqami, Telegram, kerak bo'lsa elektron pochta.",
          "Qaysi lavozimga da'vogarsiz: bir qatorda, masalan \"Sotuv menejeri\".",
          "Ish tajribasi: oxirgi ish birinchi yoziladi — kompaniya, lavozim, yillar va 2–3 ta asosiy natija.",
          "Ta'lim: o'quv yurti, yo'nalish, yillar.",
          "Ko'nikmalar: dasturlar, tillar, guvohnomalar.",
        ],
      },
      { h2: "Vazifa emas, natija yozing" },
      {
        p: "\"Mijozlar bilan ishladim\" deyish o'rniga natijani yozing: \"kuniga o'nlab mijozga xizmat ko'rsatdim\", \"ombor hisobini yuritdim, kamomad bo'lmadi\". Aniq misollar umumiy so'zlardan ko'ra ishonchliroq.",
      },
      { h2: "Nimani yozmaslik kerak" },
      {
        ul: [
          "Uzun matn — bir sahifa yetarli.",
          "Pasport ma'lumotlari va to'liq uy manzili — tuman yetarli.",
          "Haqiqatga to'g'ri kelmaydigan narsalar — suhbatda baribir bilinib qoladi.",
          "Imlo xatolari — yuborishdan oldin kimgadir o'qitib ko'ring.",
        ],
      },
      { h2: "Har bir ishga moslang" },
      {
        p: "Bitta rezyumeni hamma joyga yuborish o'rniga, e'londagi talablarga qarab ko'nikmalar tartibini o'zgartiring. E'londagi so'zlarni (masalan, \"1C\" yoki \"rus tili\") rezyumeda ham ishlating — agar ular haqiqatan sizga tegishli bo'lsa.",
      },
      { h2: "Rezyume o'rniga e'lon" },
      {
        p: "Ko'p oddiy ishlarda rezyume so'ralmaydi — qo'ng'iroq qilish yetarli. Ish topdimda ish qidiruvchi e'loni rezyume vazifasini bajaradi: kasbingiz, tajribangiz va tumaningiz bir joyda ko'rinadi. E'lon berish bepul.",
      },
    ],
    related: ["post-worker", "tajribasiz-ish", "masofaviy-ish"],
  },
  {
    slug: "suhbatga-tayyorgarlik",
    published: "2026-12-05",
    title: "Ish suhbatiga qanday tayyorlanish kerak: savollar va javoblar",
    description: "Ish suhbatida ko'p beriladigan savollar, ularga qanday javob berish, nima kiyish va suhbatdan keyin nima qilish kerakligi haqida.",
    h1: "Ish suhbatiga tayyorgarlik",
    lead: "Suhbat — imtihon emas, ikki tomonning tanishuvi: siz ham ish beruvchini tanlaysiz. Yaxshi tayyorgarlik hayajonni kamaytiradi va o'zingizni ishonchli ko'rsatishga yordam beradi.",
    blocks: [
      { h2: "Suhbatdan oldin" },
      {
        ul: [
          "Kompaniya haqida bilib oling: nima bilan shug'ullanadi, qayerda joylashgan.",
          "E'lonni qayta o'qing: qaysi talablar sizga mos, qaysilari yo'q.",
          "Manzilga qancha vaqtda yetib borishni oldindan hisoblang va 10 daqiqa erta keling.",
          "Ozoda va ish joyiga mos kiyining. Ofis uchun sodda, toza kiyim yetarli.",
        ],
      },
      { h2: "Ko'p beriladigan savollar" },
      { p: "\"O'zingiz haqingizda gapirib bering.\" Bir daqiqada ayting: o'qish, tajriba va nega shu ishga keldingiz. Shaxsiy hayot haqida uzoq gapirmang." },
      { p: "\"Nega oldingi ishdan ketdingiz?\" Eski ish beruvchini yomonlamang. \"O'sish imkoniyati kerak edi\" yoki \"jadval to'g'ri kelmadi\" kabi xolis javob bering." },
      { p: "\"Kuchli va kuchsiz tomonlaringiz qanday?\" Kuchli tomonni misol bilan, kuchsiz tomonni esa uni qanday tuzatayotganingiz bilan birga ayting." },
      { p: "\"Qancha maosh kutyapsiz?\" Oldindan shu sohadagi e'lonlarda maosh qancha ekanini ko'rib chiqing va aniq oraliq ayting." },
      { h2: "Siz ham savol bering" },
      {
        ul: [
          "Ish vaqti va dam olish kunlari qanday?",
          "Maosh qachon va qanday to'lanadi?",
          "Sinov muddati bormi, qancha davom etadi?",
          "Mehnat shartnomasi tuziladimi?",
        ],
      },
      { h2: "Suhbatdan keyin" },
      {
        p: "Bir-ikki kun ichida javob bo'lmasa, qisqa qo'ng'iroq yoki xabar bilan qiziqib qo'yish odobli hisoblanadi. Javob salbiy bo'lsa ham qidiruvni to'xtatmang — har bir suhbat keyingisi uchun tajriba.",
      },
    ],
    related: ["tajribasiz-ish", "yarim-kunlik-ish", "masofaviy-ish"],
  },
  {
    slug: "kunlik-va-qoshimcha-ish",
    published: "2026-12-05",
    title: "Kunlik ish va qo'shimcha daromad: qayerdan topish mumkin",
    description: "Kunlik, smenali va bir martalik ishlarni qanday topish, haqni qanday kelishib olish va nimalarga e'tibor berish kerakligi haqida.",
    h1: "Kunlik va qo'shimcha ishni qanday topish mumkin",
    lead: "Kunlik ish tez pul kerak bo'lganda yoki asosiy ishdan bo'sh vaqtda qo'shimcha daromad uchun qulay. Lekin bunday ishda kelishuvlar ko'pincha og'zaki bo'ladi, shuning uchun ehtiyotkorlik kerak.",
    blocks: [
      { h2: "Qanday kunlik ishlar bor" },
      {
        ul: [
          "Yuk tashish, ko'chishda yordam, omborda saralash.",
          "Qurilish va ta'mirda yordamchi ishchi.",
          "To'y va tadbirlarda ofitsiant, oshxonada yordamchi.",
          "Tozalash, hovli va bog' ishlari.",
          "Promo-aksiyalar va tarqatma material tarqatish.",
          "Yetkazib berish (kuryer).",
        ],
      },
      { h2: "Haqni oldindan kelishib oling" },
      {
        p: "Ishni boshlashdan oldin aniqlab oling: haq soatbay, kunbay yoki ish hajmiga qarabmi; qachon to'lanadi — kun oxiridami yoki hafta oxiridami; ovqat va yo'l haqi kimning hisobidan. Kelishuvni xabar orqali yozma tasdiqlab olsangiz, keyin tortishuv bo'lmaydi.",
      },
      { h2: "Xavfsizlik" },
      {
        ul: [
          "Og'ir yoki xavfli ishda himoya vositalari (qo'lqop, kaska) beriladimi — so'rang.",
          "Notanish joyga borsangiz, yaqinlaringizga manzilni aytib qo'ying.",
          "Pasportingizni garovga qoldirmang.",
          "Oldindan pul so'rashsa — rad eting.",
        ],
      },
      { h2: "Qanday tez topish mumkin" },
      {
        p: "Qidiruvda maosh turini \"kunlik\" qilib tanlang — faqat kunbay haq to'lanadigan e'lonlar chiqadi. Yana bir yo'l — o'zingiz haqingizda bepul e'lon bering va kunlik ishga tayyor ekaningizni yozing: kerak bo'lganda ish beruvchi to'g'ridan-to'g'ri qo'ng'iroq qiladi.",
      },
    ],
    related: ["kunlik-ish", "yarim-kunlik-ish", "masofaviy-ish"],
  },
  {
    slug: "firibgar-elonlarni-ajratish",
    published: "2026-12-05",
    title: "Firibgar ish e'lonlarini qanday ajratish mumkin",
    description: "Ish qidirishda firibgarlikdan qanday saqlanish kerak: oldindan to'lov, haddan tashqari baland maosh, karta ma'lumotlarini so'rash va boshqa xavfli belgilar.",
    h1: "Firibgar ish e'lonlarini qanday tanish mumkin",
    lead: "Ish qidirayotgan odam tez qaror qilishga moyil bo'ladi — firibgarlar aynan shundan foydalanadi. Quyidagi belgilardan birini ko'rsangiz, to'xtang va yaxshilab tekshiring.",
    blocks: [
      { h2: "Xavfli belgilar" },
      {
        ul: [
          "Ishga olishdan oldin pul so'rashadi: \"hujjat uchun\", \"forma uchun\", \"o'qitish uchun\", \"bazaga kiritish uchun\".",
          "Ish va talablarga nisbatan maosh haddan tashqari baland, vazifalar esa noaniq.",
          "Kompaniya nomi va manzili yo'q yoki ular haqida hech narsa topib bo'lmaydi.",
          "Shoshiltirishadi: \"bugun to'lamasangiz, joy boshqaga ketadi\".",
          "Bank kartasi ma'lumotlari, SMS-kod yoki parol so'rashadi.",
          "Chet elda ish va'da qilib, pasportingizni yoki katta oldindan to'lov so'rashadi.",
          "Vazifa tushunarsiz: pul o'tkazib berish, nomingizga karta ochib berish yoki \"to'lovlarni qabul qilish\".",
        ],
      },
      { h2: "Esda tuting" },
      {
        p: "Halol ish beruvchi ishga olish uchun sizdan pul olmaydi. SMS orqali kelgan kodni hech kimga — \"bank xodimi\" yoki \"ish beruvchi\" deb tanishtirgan odamga ham — aytmang. Kartangizni yoki nomingizga ochilgan hisobni boshqalarga bermang: ular noqonuniy pul o'tkazmalarida ishlatilishi mumkin va muammo karta egasining boshiga tushadi.",
      },
      { h2: "Shubhali e'lonni ko'rsangiz" },
      {
        p: "Ish topdimda har bir vakansiya sahifasida \"Shikoyat qilish\" tugmasi bor — shikoyat moderatorlarga boradi va ular e'lonni tekshiradi. Shubhali vaziyatda pul o'tkazmang, hujjatlaringizni bermang va yaqinlaringiz bilan maslahatlashing.",
      },
      { h2: "Agar aldangan bo'lsangiz" },
      {
        p: "Yozishmalar, to'lov cheklari va telefon raqamlarini saqlab qo'ying hamda ichki ishlar organlariga murojaat qiling. Kartangiz orqali to'lagan bo'lsangiz, darhol bankingizga qo'ng'iroq qiling.",
      },
    ],
    related: ["tajribasiz-ish", "kunlik-ish", "masofaviy-ish"],
  },
];

export const ARTICLE_BY_SLUG: Record<string, Article> = Object.fromEntries(ARTICLES.map((a) => [a.slug, a]));

export const ARTICLES_PATH = "/maslahatlar";

export const articlePath = (slug: string) => `${ARTICLES_PATH}/${slug}`;

/** o'qish vaqti, daqiqa: ~180 so'z/daqiqa, kamida 1 */
export function readMinutes(a: ArticleText): number {
  const text = [a.lead, ...a.blocks.flatMap((b) => ("h2" in b ? [b.h2] : "p" in b ? [b.p] : b.ul))].join(" ");
  return Math.max(1, Math.round(text.split(/\s+/).filter(Boolean).length / 180));
}

/** sahifa matni (sarlavha, tavsif, bloklar) — slug, sana va havolalar tilga o'girilmaydi */
export function articleText(a: Article): ArticleText {
  return { title: a.title, description: a.description, h1: a.h1, lead: a.lead, blocks: a.blocks };
}
