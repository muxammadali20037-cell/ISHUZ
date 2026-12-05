/**
 * Ommabop qidiruv so'zlari uchun alohida sahifalar ("kunlik ish", "tajribasiz ish", "masofaviy ish", "yarim kunlik ish").
 * Har birida: odamlar yozadigan shakldagi sarlavha, foydali matn, mos e'lonlar ro'yxati, savol-javob (FAQPage).
 * E'lon bo'lmasa ham sahifa foydali (matn + "e'lon bering — bepul"), shuning uchun har doim indekslanadi.
 * Matnda faqat haqiqat: ishchi e'loni bepul (tariflar: "Ishchi e'lonlari bepul qoladi"), soxta son va va'dalar yo'q.
 * Sof modul — vitest bilan tekshiriladi. Kirillcha o'zbekcha (oz) — o'zbekcha matndan avtomatik (latinToCyrillic).
 */
import type { SearchVacanciesArgs } from "@/features/jobs/search-params";

export type LandingId = "kunlik-ish" | "tajribasiz-ish" | "masofaviy-ish" | "yarim-kunlik-ish";

export interface LandingText {
  /** <title> (oxiriga " · Ish topdim" qo'shiladi) */
  title: string;
  description: string;
  h1: string;
  intro: string[];
  tipsTitle: string;
  tips: string[];
  faq: { q: string; a: string }[];
  /** havolalar qatori va pastki menyu uchun qisqa nom */
  short: string;
}

export interface Landing {
  id: LandingId;
  path: `/${LandingId}`;
  /** e'lonlar ro'yxati uchun qidiruv argumentlari */
  args: SearchVacanciesArgs;
  /** faqat kunbay haqli e'lonlar — search_vacancies_v3 da maosh turi filtri yo'q, natija sahifada saralanadi */
  onlyDaily?: true;
  uz: LandingText;
  ru: LandingText;
  en: LandingText;
}

const FREE_UZ = { q: "Ishchi sifatida e'lon berish pullikmi?", a: "Yo'q. Ish topdim'da ishchi e'loni bepul: kasbingizni tanlaysiz, o'zingiz haqingizda qisqa yozasiz va ish beruvchilar siz bilan bog'lanishi mumkin." };
const FREE_RU = { q: "Разместить анкету соискателя платно?", a: "Нет. На Ish topdim объявление соискателя бесплатное: выберите профессию, коротко напишите о себе — и работодатели смогут с вами связаться." };
const FREE_EN = { q: "Is posting a job-seeker profile paid?", a: "No. On Ish topdim a job-seeker listing is free: pick your profession, write a few lines about yourself and employers can contact you." };

export const LANDINGS: Landing[] = [
  {
    id: "kunlik-ish",
    path: "/kunlik-ish",
    args: { p_sort: "newest" },
    onlyDaily: true,
    uz: {
      title: "Kunlik ish — kunbay ish e'lonlari, Toshkent va viloyatlar",
      description: "Kunlik va kunbay ish e'lonlari: haqi har kuni yoki ish tugagach to'lanadigan ishlar. Toshkent va butun O'zbekiston bo'ylab. Ishchi sifatida e'lon berish — bepul.",
      h1: "Kunlik ish",
      short: "Kunlik ish",
      intro: [
        "Kunlik ish — haqi kun yoki bajarilgan ish hajmiga qarab to'lanadigan ish: yuk tashish, qurilishda yordamchi, tozalash, ko'chishga yordam, bog' ishlari, tadbirlarda xizmat va boshqalar. Bunday ishni tez topsa bo'ladi, lekin shartlarni oldindan aniq kelishib olish muhim.",
        "Bu sahifada maoshi kunbay ko'rsatilgan e'lonlar to'plangan. Mos e'lon topilmasa, o'zingizni kunlik ishchi sifatida e'lon qiling — ish beruvchilar sizni o'zlari topishi mumkin.",
      ],
      tipsTitle: "Kunlik ishda nimaga e'tibor berish kerak",
      tips: [
        "Ish vaqti va haqini (soatiga yoki kuniga qancha) ish boshlanishidan oldin kelishib oling.",
        "To'lov qachon va qanday bo'lishini aniqlang: ish oxirida, naqd yoki kartaga.",
        "«Oldindan to'lov», «forma uchun pul» yoki «hujjat uchun pul» so'ragan taklifga pul o'tkazmang.",
        "Ish manzili va ish beruvchining telefon raqamini yaqinlaringizga qoldiring.",
      ],
      faq: [
        { q: "Kunlik ishni qanday tez topsa bo'ladi?", a: "Maoshi kunbay ko'rsatilgan e'lonlarni ko'ring va «Bog'lanish» tugmasi orqali ish beruvchiga to'g'ridan-to'g'ri qo'ng'iroq qiling yoki yozing. Ishchi sifatida e'lon bersangiz, ish beruvchilar ham sizga o'zlari murojaat qilishi mumkin." },
        { q: "Kunlik ish uchun tajriba kerakmi?", a: "Ko'p kunlik ishlar tajriba talab qilmaydi. Har bir e'londagi talablarni o'qing, tushunarsiz joyini ish beruvchidan so'rang." },
        FREE_UZ,
      ],
    },
    ru: {
      title: "Работа на день и подработка — посуточная работа в Ташкенте и Узбекистане",
      description: "Объявления о работе с оплатой за день: оплата каждый день или по окончании работы. Ташкент и весь Узбекистан. Разместить анкету соискателя — бесплатно.",
      h1: "Работа на день (подработка)",
      short: "Работа на день",
      intro: [
        "Работа на день — это работа с оплатой за день или за объём: погрузка, помощь на стройке, уборка, помощь при переезде, работа в саду, обслуживание мероприятий и другое. Такую работу можно найти быстро, но условия важно обговорить заранее.",
        "На этой странице собраны вакансии с дневной оплатой. Если подходящей нет — разместите анкету: работодатели смогут сами вас найти.",
      ],
      tipsTitle: "На что обратить внимание",
      tips: [
        "Договоритесь о времени работы и оплате (за час или за день) до начала работы.",
        "Уточните, когда и как будет оплата: в конце дня, наличными или на карту.",
        "Не переводите деньги за «предоплату», «форму» или «оформление документов».",
        "Оставьте близким адрес работы и номер работодателя.",
      ],
      faq: [
        { q: "Как быстро найти работу на день?", a: "Смотрите вакансии с дневной оплатой и звоните или пишите работодателю напрямую через кнопку «Связаться». Разместив анкету, вы дадите работодателям возможность обратиться к вам самим." },
        { q: "Нужен ли опыт?", a: "Для многих подработок опыт не нужен. Читайте требования в объявлении и уточняйте детали у работодателя." },
        FREE_RU,
      ],
    },
    en: {
      title: "Daily work — day jobs in Tashkent and Uzbekistan",
      description: "Day jobs paid daily or on completion, in Tashkent and across Uzbekistan. Posting a job-seeker listing is free.",
      h1: "Daily work",
      short: "Daily work",
      intro: [
        "Daily work is paid per day or per task: loading, helping on construction sites, cleaning, moving, garden work, event staff and more. It can be found quickly, but agree on the terms in advance.",
        "This page collects vacancies with daily pay. If none fits, post a job-seeker listing so employers can find you.",
      ],
      tipsTitle: "What to check",
      tips: [
        "Agree on hours and pay (per hour or per day) before you start.",
        "Ask when and how you will be paid: at the end of the day, in cash or by card.",
        "Never send money for a «deposit», «uniform» or «documents».",
        "Leave the work address and the employer's phone number with someone close to you.",
      ],
      faq: [
        { q: "How do I find daily work quickly?", a: "Browse vacancies with daily pay and call or message the employer directly with the «Contact» button. A job-seeker listing lets employers reach out to you as well." },
        { q: "Do I need experience?", a: "Many day jobs need no experience. Read the requirements in each listing and ask the employer if anything is unclear." },
        FREE_EN,
      ],
    },
  },
  {
    id: "tajribasiz-ish",
    path: "/tajribasiz-ish",
    args: { p_no_experience: true, p_sort: "newest" },
    uz: {
      title: "Tajribasiz ish — tajriba talab qilinmaydigan vakansiyalar",
      description: "Tajriba talab qilinmaydigan ish e'lonlari: savdo, xizmat ko'rsatish, yetkazib berish, call-markaz va boshqa sohalar. Birinchi ishingizni Ish topdim'da toping.",
      h1: "Tajribasiz ish",
      short: "Tajribasiz ish",
      intro: [
        "Tajribangiz bo'lmasa ham ish topsa bo'ladi. Ko'p ish beruvchilar yangi xodimni o'zi o'rgatadi: savdo, xizmat ko'rsatish, yetkazib berish, call-markaz, omborxona kabi sohalarda tajriba shart bo'lmagan vakansiyalar uchraydi.",
        "Bu sahifada ish beruvchi «tajriba talab qilinmaydi» deb belgilagan e'lonlar to'plangan. Talaba bo'lsangiz, amaliyot va darsdan keyingi ishlar uchun talabalar bo'limini ham ko'ring.",
      ],
      tipsTitle: "Birinchi ishni topish uchun maslahatlar",
      tips: [
        "Rezyumeda o'qish, kurslar, ko'ngillilik va amaliyotni yozing — bular ham tajriba.",
        "Qachon ishga chiqa olishingiz va qaysi kunlari bo'sh ekaningizni aniq ko'rsating.",
        "Bitta e'lon bilan cheklanmang: mos kelgan bir nechta e'longa ariza qoldiring.",
        "Suhbatga vaqtida boring va o'rganishga tayyor ekaningizni ayting.",
      ],
      faq: [
        { q: "Tajribasiz qanday ish topsa bo'ladi?", a: "Bu sahifadagi e'lonlarni ko'ring: ularda ish beruvchi tajriba talab qilmasligini belgilagan. Kasbingizni tanlab ishchi sifatida e'lon bersangiz, ish beruvchilar ham sizni topishi mumkin." },
        { q: "Talabalar uchun qanday ishlar bor?", a: "Talabalar bo'limida amaliyot, stajirovka, shogirdlik va darsdan keyin ishlash mumkin bo'lgan e'lonlar alohida ko'rsatiladi." },
        FREE_UZ,
      ],
    },
    ru: {
      title: "Работа без опыта — вакансии без опыта работы",
      description: "Вакансии без требований к опыту: торговля, сфера обслуживания, доставка, колл-центр и другие. Найдите первую работу на Ish topdim.",
      h1: "Работа без опыта",
      short: "Работа без опыта",
      intro: [
        "Найти работу можно и без опыта. Многие работодатели обучают новых сотрудников сами: в торговле, сфере обслуживания, доставке, колл-центрах, на складах встречаются вакансии, где опыт не обязателен.",
        "Здесь собраны объявления, в которых работодатель отметил «опыт не требуется». Если вы студент, загляните также в раздел для студентов: практика и работа после учёбы.",
      ],
      tipsTitle: "Как найти первую работу",
      tips: [
        "Укажите в резюме учёбу, курсы, волонтёрство и практику — это тоже опыт.",
        "Напишите, когда готовы выйти на работу и в какие дни свободны.",
        "Не ограничивайтесь одним объявлением: откликайтесь на несколько подходящих.",
        "Приходите на собеседование вовремя и скажите, что готовы учиться.",
      ],
      faq: [
        { q: "Как найти работу без опыта?", a: "Смотрите объявления на этой странице — в них работодатель отметил, что опыт не нужен. Разместите анкету соискателя, чтобы работодатели могли найти вас сами." },
        { q: "Какая работа есть для студентов?", a: "В разделе для студентов отдельно собраны практика, стажировки, ученичество и работа после учёбы." },
        FREE_RU,
      ],
    },
    en: {
      title: "Jobs with no experience — entry-level vacancies in Uzbekistan",
      description: "Vacancies that need no experience: retail, services, delivery, call centres and more. Find your first job on Ish topdim.",
      h1: "Jobs with no experience",
      short: "No experience",
      intro: [
        "You can find a job without experience. Many employers train new staff themselves: retail, services, delivery, call centres and warehouses often have vacancies where experience is not required.",
        "This page collects listings marked «no experience required». Students can also check the students section for internships and after-class work.",
      ],
      tipsTitle: "Tips for your first job",
      tips: [
        "List studies, courses, volunteering and internships in your CV — that is experience too.",
        "Say clearly when you can start and which days you are free.",
        "Do not stop at one listing: apply to several that fit.",
        "Come to the interview on time and say you are ready to learn.",
      ],
      faq: [
        { q: "How do I find a job with no experience?", a: "Browse the listings on this page — the employer marked that no experience is needed. A job-seeker listing helps employers find you too." },
        { q: "What jobs are there for students?", a: "The students section lists internships, apprenticeships and after-class work separately." },
        FREE_EN,
      ],
    },
  },
  {
    id: "masofaviy-ish",
    path: "/masofaviy-ish",
    args: { p_is_remote: true, p_sort: "newest" },
    uz: {
      title: "Masofaviy ish — uydan ishlash uchun vakansiyalar",
      description: "Uydan turib bajariladigan ish e'lonlari: operator, SMM, dizayn, dasturlash, matn yozish va boshqalar. O'zbekiston bo'ylab masofaviy vakansiyalar.",
      h1: "Masofaviy ish (uydan ishlash)",
      short: "Masofaviy ish",
      intro: [
        "Masofaviy ishda ofisga borish shart emas — kompyuter yoki telefon va internet yetarli. Bunday ishlar ko'pincha call-markaz, onlayn savdo, SMM, dizayn, dasturlash va tarjima sohalarida bo'ladi.",
        "Bu sahifada ish beruvchi «masofaviy» deb belgilagan e'lonlar to'plangan: ular qaysi viloyatda yashashingizdan qat'i nazar ko'rinadi.",
      ],
      tipsTitle: "Masofaviy ishda nimaga e'tibor berish kerak",
      tips: [
        "Ish vaqti, hisobot tartibi va maosh qanday to'lanishini oldindan aniqlang.",
        "Kelishuvni yozma ko'rinishda oling: vazifalar, muddat va haq.",
        "Ishga kirish uchun pul so'raydigan «masofaviy ish» takliflaridan ehtiyot bo'ling — haqiqiy ish beruvchi sizdan pul olmaydi.",
        "Ish namunalaringizni (portfolio) tayyorlab qo'ying: masofadan ishlaganda bu ayniqsa muhim.",
      ],
      faq: [
        { q: "Uydan qanday ish qilsa bo'ladi?", a: "Operator, onlayn savdo, SMM, dizayn, dasturlash, tarjima, matn yozish kabi ishlarni uydan bajarsa bo'ladi. Bu sahifadagi e'lonlarni ko'ring yoki ishchi sifatida e'lon bering." },
        { q: "Masofaviy ishda firibgarlikdan qanday saqlanish mumkin?", a: "Ishga kirish, o'qish yoki «materiallar» uchun pul so'ralsa, bu jiddiy ogohlantirish belgisi. Ish beruvchi haqida ma'lumot so'rang va shartlarni yozma kelishib oling." },
        FREE_UZ,
      ],
    },
    ru: {
      title: "Удалённая работа — вакансии для работы из дома",
      description: "Работа из дома: оператор, SMM, дизайн, программирование, тексты и другое. Удалённые вакансии по всему Узбекистану.",
      h1: "Удалённая работа (из дома)",
      short: "Удалённая работа",
      intro: [
        "Для удалённой работы не нужно ездить в офис — достаточно компьютера или телефона и интернета. Чаще всего это колл-центры, онлайн-торговля, SMM, дизайн, программирование и переводы.",
        "Здесь собраны объявления, отмеченные работодателем как «удалённо»: они видны независимо от того, в каком регионе вы живёте.",
      ],
      tipsTitle: "На что обратить внимание",
      tips: [
        "Заранее уточните график, порядок отчётов и как будет выплачиваться зарплата.",
        "Зафиксируйте договорённость письменно: задачи, сроки и оплата.",
        "Остерегайтесь «удалённой работы», где просят деньги за трудоустройство, — настоящий работодатель денег не берёт.",
        "Подготовьте примеры своих работ (портфолио) — при удалённой работе это особенно важно.",
      ],
      faq: [
        { q: "Какую работу можно делать из дома?", a: "Оператор, онлайн-продажи, SMM, дизайн, программирование, переводы, написание текстов. Смотрите объявления на этой странице или разместите анкету соискателя." },
        { q: "Как не попасть на мошенников?", a: "Если просят деньги за трудоустройство, обучение или «материалы» — это серьёзный тревожный сигнал. Узнайте о работодателе и зафиксируйте условия письменно." },
        FREE_RU,
      ],
    },
    en: {
      title: "Remote jobs — work from home vacancies in Uzbekistan",
      description: "Work-from-home jobs: operator, SMM, design, programming, writing and more. Remote vacancies across Uzbekistan.",
      h1: "Remote jobs (work from home)",
      short: "Remote jobs",
      intro: [
        "Remote work needs no office — a computer or phone and internet are enough. Typical areas are call centres, online sales, SMM, design, programming and translation.",
        "This page collects listings the employer marked as remote: they are shown wherever you live.",
      ],
      tipsTitle: "What to check",
      tips: [
        "Agree on hours, reporting and how pay is sent in advance.",
        "Get the agreement in writing: tasks, deadlines and pay.",
        "Beware of «remote jobs» that ask for money to hire you — a real employer does not take money from you.",
        "Prepare work samples (a portfolio) — especially important for remote work.",
      ],
      faq: [
        { q: "What work can I do from home?", a: "Operator, online sales, SMM, design, programming, translation, writing. Browse the listings here or post a job-seeker listing." },
        { q: "How do I avoid scams?", a: "Being asked to pay for hiring, training or «materials» is a serious warning sign. Ask about the employer and agree on terms in writing." },
        FREE_EN,
      ],
    },
  },
  {
    id: "yarim-kunlik-ish",
    path: "/yarim-kunlik-ish",
    args: { p_employment_types: ["part_time"], p_sort: "newest" },
    uz: {
      title: "Yarim kunlik ish — qo'shimcha ish va yarim stavka vakansiyalar",
      description: "Kunning bir qismida ishlash: kechki smena, dam olish kunlari, o'qish bilan birga. Yarim kunlik va qo'shimcha ish e'lonlari Toshkent va viloyatlarda.",
      h1: "Yarim kunlik va qo'shimcha ish",
      short: "Yarim kunlik ish",
      intro: [
        "Yarim kunlik ish o'qish, asosiy ish yoki oilaviy yumushlar bilan birga daromad topish uchun qulay. Bunday ishlar savdo, kafe va restoranlar, yetkazib berish va o'qitish sohalarida ko'proq uchraydi.",
        "Bu sahifada ish beruvchi «yarim kunlik» deb belgilagan e'lonlar to'plangan. Kunlik haq to'lanadigan ishlar uchun «Kunlik ish» sahifasini ko'ring.",
      ],
      tipsTitle: "Qo'shimcha ish tanlashda",
      tips: [
        "Ish soatlari asosiy ishingiz yoki darslaringizga to'g'ri kelishini oldindan tekshiring.",
        "Haftada necha soat yoki necha kun ishlashni ish beruvchi bilan aniq kelishing.",
        "Maosh soatbay, kunbay yoki oylik ekanini so'rang.",
        "Yo'l vaqtini ham hisobga oling: uyga yaqin ish ko'pincha qulayroq.",
      ],
      faq: [
        { q: "Yarim kunlik ishni qayerdan topsa bo'ladi?", a: "Bu sahifadagi e'lonlarni ko'ring yoki qidiruvda «Yarim kunlik» filtrini tanlang. Ishchi sifatida e'lon berib, qaysi soatlarda ishlay olishingizni yozing." },
        { q: "Talaba sifatida yarim kunlik ishlasa bo'ladimi?", a: "Ha. Talabalar bo'limida darsdan keyin ishlash mumkin bo'lgan e'lonlar alohida ko'rsatiladi." },
        FREE_UZ,
      ],
    },
    ru: {
      title: "Работа на полдня и подработка — вакансии с неполным днём",
      description: "Работа на часть дня: вечерние смены, выходные, совмещение с учёбой. Вакансии с неполной занятостью в Ташкенте и регионах.",
      h1: "Работа на полдня и подработка",
      short: "Неполный день",
      intro: [
        "Работа на полдня удобна, чтобы совмещать доход с учёбой, основной работой или семьёй. Чаще всего такие вакансии встречаются в торговле, кафе и ресторанах, доставке и обучении.",
        "Здесь собраны объявления, отмеченные работодателем как «неполный день». Работа с ежедневной оплатой — на странице «Работа на день».",
      ],
      tipsTitle: "Как выбрать подработку",
      tips: [
        "Проверьте заранее, что часы работы совпадают с учёбой или основной работой.",
        "Договоритесь, сколько часов или дней в неделю вы будете работать.",
        "Уточните, оплата почасовая, дневная или месячная.",
        "Учитывайте дорогу: работа рядом с домом часто удобнее.",
      ],
      faq: [
        { q: "Где найти работу на полдня?", a: "Смотрите объявления на этой странице или выберите фильтр «Неполный день» в поиске. В анкете соискателя укажите, в какие часы можете работать." },
        { q: "Можно ли студенту работать на полдня?", a: "Да. В разделе для студентов отдельно собраны вакансии, где можно работать после учёбы." },
        FREE_RU,
      ],
    },
    en: {
      title: "Part-time jobs — part-time and side work in Uzbekistan",
      description: "Work part of the day: evening shifts, weekends, alongside studies. Part-time vacancies in Tashkent and the regions.",
      h1: "Part-time and side jobs",
      short: "Part-time jobs",
      intro: [
        "Part-time work is a handy way to earn alongside studies, a main job or family duties. Such vacancies are common in retail, cafés and restaurants, delivery and teaching.",
        "This page collects listings the employer marked as part-time. For daily-paid work see the «Daily work» page.",
      ],
      tipsTitle: "Choosing side work",
      tips: [
        "Check that the hours fit your studies or main job.",
        "Agree on how many hours or days a week you will work.",
        "Ask whether pay is hourly, daily or monthly.",
        "Count travel time: work close to home is often easier.",
      ],
      faq: [
        { q: "Where do I find part-time work?", a: "Browse the listings here or choose the «Part-time» filter in search. In a job-seeker listing, say which hours you can work." },
        { q: "Can students work part-time?", a: "Yes. The students section lists vacancies you can work after classes." },
        FREE_EN,
      ],
    },
  },
];

export const LANDING_BY_ID: Record<LandingId, Landing> = Object.fromEntries(LANDINGS.map((l) => [l.id, l])) as Record<LandingId, Landing>;
