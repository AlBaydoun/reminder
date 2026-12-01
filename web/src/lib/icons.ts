import { normalizeArabic } from './nlp/numbers';

/**
 * Icons for tasks and categories, grouped and searchable in all three
 * languages. Emoji, because they render everywhere with no download, carry
 * their own colour, and read the same in a list, a notification and a
 * widget.
 *
 * Each entry: the emoji, then search words in English, Arabic and Russian.
 */
type Entry = [emoji: string, en: string, ar: string, ru: string];

export const ICON_GROUPS = ['popular', 'home', 'work', 'health', 'food', 'travel', 'money', 'nature', 'people', 'objects', 'symbols'] as const;
export type IconGroup = (typeof ICON_GROUPS)[number];

const DATA: Record<Exclude<IconGroup, 'popular'>, Entry[]> = {
  home: [
    ['🏠', 'home house', 'بيت منزل', 'дом'],
    ['🧽', 'clean sponge wash', 'تنظيف اسفنج', 'уборка мыть'],
    ['🧺', 'laundry basket', 'غسيل سله', 'стирка бельё'],
    ['🧹', 'sweep broom', 'مكنسه كنس', 'подмести веник'],
    ['🛏️', 'bed sleep bedroom', 'سرير نوم', 'кровать спать'],
    ['🛋️', 'sofa couch living', 'كنبه صالون', 'диван'],
    ['🚿', 'shower bath', 'دش استحمام', 'душ'],
    ['🪴', 'plant water garden', 'نبات سقي', 'растение полив цветы'],
    ['💡', 'light bulb lamp idea', 'ضوء لمبه فكره', 'лампа свет идея'],
    ['🔧', 'fix repair wrench', 'اصلاح مفتاح', 'ремонт ключ'],
    ['🔑', 'key lock', 'مفتاح', 'ключ'],
    ['🗑️', 'trash bin rubbish', 'قمامه زباله', 'мусор'],
    ['♻️', 'recycle', 'تدوير', 'переработка'],
    ['🧸', 'kids toy', 'العاب اطفال', 'игрушка дети'],
    ['🐶', 'dog pet walk', 'كلب حيوان', 'собака питомец'],
    ['🐱', 'cat pet', 'قطه', 'кошка'],
  ],
  work: [
    ['💼', 'work job office', 'عمل وظيفه مكتب', 'работа офис'],
    ['📈', 'report growth chart sales', 'تقرير نمو مبيعات', 'отчёт рост продажи'],
    ['📊', 'stats data dashboard', 'بيانات احصاء', 'статистика данные'],
    ['🗓️', 'calendar meeting schedule', 'تقويم اجتماع موعد', 'календарь встреча'],
    ['📝', 'note write draft', 'ملاحظه كتابه مسوده', 'заметка писать'],
    ['✉️', 'mail email letter', 'بريد رساله', 'почта письмо'],
    ['📞', 'call phone', 'اتصال هاتف', 'звонок телефон'],
    ['💻', 'laptop computer code', 'حاسوب كمبيوتر برمجه', 'ноутбук компьютер код'],
    ['🖨️', 'print printer', 'طباعه', 'печать'],
    ['📎', 'attach clip', 'مرفق مشبك', 'вложение скрепка'],
    ['📁', 'folder files', 'ملف مجلد', 'папка файлы'],
    ['🎯', 'goal target focus', 'هدف تركيز', 'цель фокус'],
    ['🧠', 'think brain plan', 'تفكير دماغ', 'думать мозг'],
    ['🗺️', 'roadmap map plan', 'خريطه خطه', 'карта план'],
    ['🤝', 'deal handshake partner', 'صفقه شراكه', 'сделка партнёр'],
    ['🎤', 'talk present speech', 'عرض خطاب', 'выступление доклад'],
  ],
  health: [
    ['🩺', 'doctor health checkup', 'طبيب صحه فحص', 'врач здоровье'],
    ['🦷', 'dentist teeth', 'اسنان طبيب اسنان', 'стоматолог зубы'],
    ['💊', 'pill medicine', 'دواء حبوب', 'таблетки лекарство'],
    ['🏋️', 'gym workout lift', 'نادي رياضه', 'спортзал тренировка'],
    ['🏃', 'run jog', 'جري ركض', 'бег'],
    ['🧘', 'yoga meditate calm', 'يوغا تامل', 'йога медитация'],
    ['🚴', 'bike cycle', 'دراجه', 'велосипед'],
    ['🏊', 'swim pool', 'سباحه مسبح', 'плавание бассейн'],
    ['🥗', 'salad diet healthy', 'سلطه حميه', 'салат диета'],
    ['💧', 'water drink hydrate', 'ماء شرب', 'вода пить'],
    ['😴', 'sleep rest nap', 'نوم راحه', 'сон отдых'],
    ['🧴', 'skincare lotion', 'عنايه بشره', 'уход крем'],
    ['❤️', 'heart love care', 'قلب حب', 'сердце любовь'],
  ],
  food: [
    ['🍳', 'cook breakfast egg', 'طبخ فطور بيض', 'готовить завтрак'],
    ['🛒', 'groceries shopping buy', 'تسوق بقاله شراء', 'покупки продукты'],
    ['🥖', 'bread bakery', 'خبز مخبز', 'хлеб'],
    ['☕', 'coffee cafe', 'قهوه', 'кофе'],
    ['🍵', 'tea', 'شاي', 'чай'],
    ['🍕', 'pizza dinner', 'بيتزا عشاء', 'пицца ужин'],
    ['🍲', 'soup meal', 'شوربه وجبه', 'суп обед'],
    ['🍎', 'apple fruit', 'تفاح فاكهه', 'яблоко фрукты'],
    ['🥛', 'milk', 'حليب', 'молоко'],
    ['🎂', 'cake birthday', 'كيك عيد ميلاد', 'торт день рождения'],
    ['🍽️', 'restaurant dinner meal', 'مطعم عشاء', 'ресторан ужин'],
  ],
  travel: [
    ['✈️', 'flight plane travel', 'طيران سفر', 'самолёт полёт'],
    ['🚗', 'car drive', 'سياره قياده', 'машина авто'],
    ['🚙', 'suv car', 'سياره', 'внедорожник'],
    ['🛻', 'truck pickup', 'شاحنه', 'пикап'],
    ['🛞', 'tyre tire wheel', 'اطار عجله', 'шина колесо'],
    ['🛢️', 'oil change', 'زيت', 'масло'],
    ['⛽', 'fuel gas petrol', 'وقود بنزين', 'бензин заправка'],
    ['🚆', 'train', 'قطار', 'поезд'],
    ['🚌', 'bus', 'باص حافله', 'автобус'],
    ['🧳', 'luggage pack trip', 'حقيبه رحله', 'чемодан поездка'],
    ['🏨', 'hotel booking', 'فندق حجز', 'отель бронь'],
    ['🗽', 'sightseeing city', 'مدينه سياحه', 'город экскурсия'],
    ['🏖️', 'beach holiday vacation', 'شاطئ اجازه', 'пляж отпуск'],
    ['🛂', 'passport visa', 'جواز تاشيره', 'паспорт виза'],
  ],
  money: [
    ['💳', 'card pay bank', 'بطاقه دفع بنك', 'карта оплата банк'],
    ['🧾', 'bill receipt invoice', 'فاتوره ايصال', 'счёт чек'],
    ['💰', 'money savings', 'مال ادخار', 'деньги накопления'],
    ['🏦', 'bank', 'بنك', 'банк'],
    ['📄', 'document insurance paper', 'وثيقه تامين', 'документ страховка'],
    ['📑', 'contract tax forms', 'عقد ضرائب', 'договор налоги'],
    ['🪙', 'coin budget', 'عمله ميزانيه', 'монета бюджет'],
    ['📉', 'expenses down', 'مصاريف', 'расходы'],
  ],
  nature: [
    ['🌱', 'sprout grow start', 'نبته نمو', 'росток рост'],
    ['🌳', 'tree park', 'شجره حديقه', 'дерево парк'],
    ['🌸', 'flower spring', 'زهره ربيع', 'цветок весна'],
    ['🌙', 'night moon', 'ليل قمر', 'ночь луна'],
    ['☀️', 'sun morning day', 'شمس صباح', 'солнце утро'],
    ['🌧️', 'rain weather', 'مطر طقس', 'дождь погода'],
    ['❄️', 'snow winter', 'ثلج شتاء', 'снег зима'],
    ['🔥', 'fire hot streak', 'نار حماس', 'огонь'],
    ['🌊', 'sea ocean wave', 'بحر موج', 'море волна'],
    ['⛰️', 'mountain hike', 'جبل تسلق', 'гора поход'],
    ['🪐', 'planet space', 'كوكب فضاء', 'планета космос'],
    ['⭐', 'star favourite', 'نجمه مفضل', 'звезда избранное'],
  ],
  people: [
    ['👨‍👩‍👧', 'family', 'عائله اسره', 'семья'],
    ['👶', 'baby child', 'طفل رضيع', 'ребёнок малыш'],
    ['🧑‍🏫', 'teacher school class', 'مدرس مدرسه', 'учитель школа'],
    ['🎓', 'graduate study exam', 'تخرج دراسه امتحان', 'учёба экзамен'],
    ['🎁', 'gift present birthday', 'هديه عيد', 'подарок'],
    ['🎉', 'party celebrate', 'حفله احتفال', 'праздник вечеринка'],
    ['💌', 'love letter card', 'رساله حب بطاقه', 'открытка'],
    ['🕌', 'mosque prayer', 'مسجد صلاه', 'мечеть молитва'],
    ['⛪', 'church', 'كنيسه', 'церковь'],
    ['💇', 'haircut barber', 'حلاق شعر', 'стрижка парикмахер'],
    ['👕', 'clothes shirt', 'ملابس قميص', 'одежда'],
    ['👟', 'shoes', 'احذيه حذاء', 'обувь'],
  ],
  objects: [
    ['📚', 'books read study', 'كتب قراءه', 'книги читать'],
    ['📦', 'package delivery order', 'طرد توصيل طلب', 'посылка доставка заказ'],
    ['📮', 'post send', 'بريد ارسال', 'отправить почта'],
    ['🔋', 'battery charge', 'بطاريه شحن', 'батарея заряд'],
    ['📱', 'phone mobile app', 'جوال هاتف', 'телефон смартфон'],
    ['🎧', 'music podcast listen', 'موسيقى استماع', 'музыка слушать'],
    ['📷', 'photo camera', 'صوره كاميرا', 'фото камера'],
    ['🎮', 'game play', 'لعبه', 'игра'],
    ['🎨', 'art paint draw', 'رسم فن', 'рисовать искусство'],
    ['🎸', 'guitar practice', 'جيتار تمرين', 'гитара'],
    ['🧩', 'puzzle problem', 'لغز', 'головоломка'],
    ['🔍', 'search research find', 'بحث', 'поиск исследование'],
    ['🧰', 'tools toolbox', 'ادوات', 'инструменты'],
    ['🖊️', 'pen sign', 'قلم توقيع', 'ручка подписать'],
    ['⏰', 'alarm clock wake', 'منبه ساعه', 'будильник'],
    ['⌛', 'deadline time', 'موعد نهائي وقت', 'срок время'],
  ],
  symbols: [
    ['✅', 'done check', 'تم انجاز', 'готово'],
    ['❗', 'important urgent', 'مهم عاجل', 'важно срочно'],
    ['❓', 'question ask', 'سؤال', 'вопрос'],
    ['🚩', 'flag milestone', 'علم مرحله', 'флаг этап'],
    ['📌', 'pin', 'تثبيت', 'закрепить'],
    ['🔔', 'reminder notify bell', 'تذكير جرس', 'напоминание'],
    ['🔁', 'repeat routine habit', 'تكرار عاده', 'повтор привычка'],
    ['⚡', 'quick energy', 'سريع طاقه', 'быстро энергия'],
    ['💎', 'gem valuable', 'جوهره', 'ценное'],
    ['🏆', 'trophy win', 'كاس فوز', 'кубок победа'],
    ['🚀', 'launch ship start', 'اطلاق', 'запуск'],
    ['🗂️', 'category group', 'فئه مجموعه', 'категория группа'],
    ['🟣', 'purple dot', 'بنفسجي', 'фиолетовый'],
    ['🟢', 'green dot', 'اخضر', 'зелёный'],
    ['🔴', 'red dot', 'احمر', 'красный'],
    ['🔵', 'blue dot', 'ازرق', 'синий'],
  ],
};

const POPULAR = ['🏠', '💼', '🛒', '📞', '✉️', '🩺', '🏋️', '💳', '📚', '✈️', '🚗', '🍳', '🪴', '🎁', '🎯', '🧽', '📝', '🗓️', '☕', '🎓', '💡', '🔁', '🚀', '❤️'];

export interface IconEntry {
  emoji: string;
  group: Exclude<IconGroup, 'popular'>;
  words: string;
}

export const ALL_ICONS: IconEntry[] = (Object.keys(DATA) as Array<Exclude<IconGroup, 'popular'>>).flatMap((group) =>
  DATA[group].map(([emoji, en, ar, ru]) => ({ emoji, group, words: `${en} ${normalizeArabic(ar)} ${ru}`.toLowerCase() })),
);

export function iconsIn(group: IconGroup): string[] {
  if (group === 'popular') return POPULAR;
  return ALL_ICONS.filter((i) => i.group === group).map((i) => i.emoji);
}

/** Icons whose words start with every word of the query, in any of the three languages. */
export function searchIcons(query: string): string[] {
  const terms = normalizeArabic(query.trim().toLowerCase()).split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return ALL_ICONS.filter((icon) => {
    const words = icon.words.split(' ');
    return terms.every((t) => words.some((w) => w.startsWith(t)));
  }).map((i) => i.emoji);
}

const RECENT_KEY = 'nexus.recentIcons';

export function recentIcons(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((x) => typeof x === 'string').slice(0, 8) : [];
  } catch {
    return [];
  }
}

export function rememberIcon(emoji: string) {
  try {
    const next = [emoji, ...recentIcons().filter((e) => e !== emoji)].slice(0, 8);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* fine: recents are a convenience */
  }
}
