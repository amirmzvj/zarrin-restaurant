/* Zarrin support chat v4 — strong rule-based Persian assistant (honestly
   labeled as such; no LLM, no external API, no voice).
   Persian NLP: normalization, ZWNJ, synonyms + colloquial Tehrani and
   Tabrizi/Azeri slang + Finglish, Damerau typo/fuzzy matching, number words,
   long multi-question messages answered part by part, clarification
   questions. Memory: preferences (party size, vegetarian, spicy, budget,
   occasion) persisted in localStorage. Real in-chat actions: full table
   reservation flow (name/phone/date/time/guests, saved via Django endpoint
   with confirmation card; honest demo code on the static version) and food
   ordering (dishes, quantities, service fee, total, confirm). Stage-aware
   quick-reply chips, light/dark theme synced with the site, smoother
   animations, question/unanswered logging (Django server-side when the
   endpoint is configured; localStorage + in-chat report on static),
   satisfaction rating and a copyable human handoff summary.
   Per-version data can be overridden via window.ZARRIN_CHAT_CONFIG
   (the static index.html does this; Django uses the defaults below and
   data-*-url attributes on .zc-root for the endpoints). */
(function () {
  "use strict";

  var DEFAULTS = {
    hours: "هر شب از ساعت ۱۸ تا ۲۳",
    address: "خیابان ولیعصر، کوچهٔ نمایشی، پلاک ۱ (نشانی خیالی)",
    phone: "۰۲۱-۰۰۰۰۰۰۰۰",
    email: "",
    extraPriceNote: "",
    feedbackUrl: "", reserveUrl: "", orderUrl: "", logUrl: "",
    links: { menu: "/#menu", reserve: "/#reserve", home: "/" },
    dishes: [
      ["سوپ جو و قارچ وحشی", 185000, "پیش‌غذا", ""], ["سالاد شیرازی مدرن", 145000, "پیش‌غذا", "گیاهی"],
      ["کشک بادمجان زرّین", 210000, "پیش‌غذا", "پیشنهاد سرآشپز"], ["میرزاقاسمی گیلکی", 195000, "پیش‌غذا", "گیاهی"],
      ["هوموس و نان پیتای تنوری", 160000, "پیش‌غذا", "گیاهی"], ["تارتار ماهی قزل‌آلا", 320000, "پیش‌غذا", ""],
      ["چلوکباب سلطانی", 685000, "غذای اصلی", "پیشنهاد سرآشپز"], ["ماهی سفید شکم‌پر شمالی", 720000, "غذای اصلی", ""],
      ["زرشک‌پلو با مرغ مجلسی", 485000, "غذای اصلی", ""], ["قورمه‌سبزی با گوشت گوسفندی", 520000, "غذای اصلی", ""],
      ["فسنجان اردک", 640000, "غذای اصلی", "پیشنهاد سرآشپز"], ["باقالی‌پلو با ماهیچه", 780000, "غذای اصلی", ""],
      ["پاستای زعفرانی با میگو", 590000, "غذای اصلی", "تند"], ["استیک راسته با سس قارچ", 890000, "غذای اصلی", ""],
      ["شله‌زرد زعفرانی", 120000, "دسر", ""], ["بستنی سنتی زعفرانی", 150000, "دسر", "پیشنهاد سرآشپز"],
      ["فالودهٔ شیرازی", 110000, "دسر", ""], ["کیک شکلاتی تلخ و تمشک", 175000, "دسر", ""],
      ["باقلوای پسته‌ای", 165000, "دسر", ""], ["شربت بهارنارنج و تخم‌شربتی", 85000, "نوشیدنی", ""],
      ["دوغ محلی نعناعی", 65000, "نوشیدنی", ""], ["چای زعفرانی زرّین", 95000, "نوشیدنی", ""],
      ["قهوهٔ ترک با باقلوا", 130000, "نوشیدنی", ""], ["لیموناد خیار و ریحان", 105000, "نوشیدنی", ""]
    ]
  };
  var CFG = {};
  Object.keys(DEFAULTS).forEach(function (k) { CFG[k] = DEFAULTS[k]; });
  var override = (typeof window !== "undefined" && window.ZARRIN_CHAT_CONFIG) || {};
  Object.keys(override).forEach(function (k) { CFG[k] = override[k]; });

  /* ---------- Normalization: Arabic/Persian chars, digits, punctuation ---------- */
  function normalize(raw) {
    return String(raw == null ? "" : raw)
      .replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })
      .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[ةۀ]/g, "ه")
      .replace(/[ؤ]/g, "و").replace(/[إأآٱ]/g, "ا").replace(/[ىئ]/g, "ی")
      .replace(/\u200d/g, "")              /* ZWJ */
      .replace(/[ً-ٰٟ]/g, "")            /* Arabic diacritics */
      .replace(/ـ/g, "")                    /* tatweel */
      .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, " ")
      .replace(/([اآ-ی])\1{2,}/g, "$1")   /* سلااام -> سلام */
      .replace(/‌/g, " ")                    /* ZWNJ -> space */
      .replace(/[؟?!.,،؛:«»"«»()\[\]{}|/\\_-]+/g, " ")
      .toLowerCase().replace(/\s+/g, " ").trim();
  }
  function faNum(n) { return Number(n).toLocaleString("fa-IR"); }
  function money(n) { return faNum(n) + " تومان"; }

  var dishes = CFG.dishes.map(function (d) {
    return { name: d[0], price: d[1], cat: d[2], tag: d[3] || "", norm: normalize(d[0]) };
  });
  function byCat(cat) { return dishes.filter(function (d) { return d.cat === cat; }); }
  function priceRange(list) {
    var ps = list.map(function (d) { return d.price; });
    return [Math.min.apply(null, ps), Math.max.apply(null, ps)];
  }
  function listDishes(list, limit) {
    return list.slice(0, limit || 6).map(function (d) {
      return "• " + d.name + " — " + money(d.price) + (d.tag ? " (" + d.tag + ")" : "");
    }).join("\n");
  }
  function extractNumber(text) {
    var m = text.match(/\d+/);
    return m ? parseInt(m[0], 10) : null;
  }

  /* ---------- NLP v3: synonyms, fuzzy typos, number words ---------- */
  var SYNONYMS = {
    "menu": "منو", "price": "قیمت", "reserve": "رزرو", "book": "رزرو",
    "booking": "رزرو", "hours": "ساعت کاری", "open": "باز هستید",
    "address": "آدرس", "location": "آدرس", "delivery": "ارسال",
    "vegetarian": "گیاهی", "vegan": "گیاهی", "spicy": "تند",
    "dessert": "دسر", "drink": "نوشیدنی", "chef": "سرآشپز",
    "parking": "پارکینگ", "birthday": "تولد", "wedding": "عروسی",
    "cancel": "لغو", "phone": "تلفن", "hello": "سلام", "thanks": "ممنون",
    "human": "پشتیبانی انسانی", "agent": "پشتیبانی انسانی",
    "ارزون": "ارزان", "گرون": "گران", "چجوری": "چطور", "چطوری": "چطور",
    "میخوام": "می خواهم", "میخام": "می خواهم", "واسه": "برای", "کنسل": "لغو",
    "چقده": "چقدر", "انلاین": "آنلاین", "میز": "رزرو میز",
    /* Tehrani colloquial */
    "دمت گرم": "ممنون", "قربونت": "ممنون", "ایول": "ممنون", "چاکریم": "سلام ممنون",
    "نوکرتم": "ممنون", "مشتی": "ممنون", "باحال": "خوب", "خفن": "عالی",
    "حله": "تایید", "اوکی": "تایید", "باشه": "تایید", "چشم": "تایید",
    "بیخیال": "انصراف", "ولش کن": "انصراف", "نه بابا": "نه", "گشنمه": "سفارش غذا",
    "گرسنمه": "سفارش غذا", "چاکر": "ممنون", "مخلصیم": "ممنون", "دستت درد نکنه": "ممنون",
    /* Tabrizi / Azeri-flavoured Persian */
    "ساغول": "ممنون", "ساغ اول": "ممنون", "یاخچی": "خوب", "نجه سن": "چطوری",
    "نجه سوز": "چطوری", "هارا": "کجا", "نه قدر": "چقدر", "چوخ": "خیلی",
    "بیراز": "کمی", "ایندی": "الان", "یاخچی سان": "خوبی", "گوزل": "عالی",
    /* Finglish */
    "salam": "سلام", "gheymat": "قیمت", "rezerv": "رزرو", "adres": "آدرس",
    "saat kari": "ساعت کاری", "chande": "چنده", "mamnoon": "ممنون",
    "sefaresh": "سفارش", "mikhami": "می خواهی"
  };
  /* Colloquial verb/ending rewrites applied before synonym expansion. */
  var COLLOQUIAL = [
    [/(^| )هستین( |$)/g, "$1هستید$2"], [/(^| )بازین( |$)/g, "$1باز هستید$2"],
    [/(^| )کجایین( |$)/g, "$1کجا هستید$2"], [/(^| )دارین( |$)/g, "$1دارید$2"],
    [/(^| )چطوریه( |$)/g, "$1چطور است$2"], [/(^| )کجاس( |$)/g, "$1کجاست$2"],
    [/(^| )میشه( |$)/g, "$1می شود$2"], [/(^| )نمیشه( |$)/g, "$1نمی شود$2"],
    [/(^| )میخوای( |$)/g, "$1می خواهی$2"], [/(^| )میخوری( |$)/g, "$1می خوری$2"],
    [/(^| )نمیخورم( |$)/g, "$1نمی خورم$2"], [/(^| )میخورم( |$)/g, "$1می خورم$2"],
    [/(^| )دوست دارم( |$)/g, "$1دوست دارم$2"], [/(^| )یه( |$)/g, "$1یک$2"]
  ];
  function expandSynonyms(q) {
    var text = " " + q + " ";
    COLLOQUIAL.forEach(function (pair) { text = text.replace(pair[0], pair[1]); });
    var out = text, tokens = q.split(" ");
    Object.keys(SYNONYMS).forEach(function (k) {
      if (out.indexOf(" " + k + " ") > -1) out += SYNONYMS[k] + " ";
      else if (k.length >= 5 && k.indexOf(" ") === -1 && fuzzyHas(tokens, k))
        out += SYNONYMS[k] + " ";   /* typo'd long synonym key */
    });
    return out.replace(/\s+/g, " ").trim();
  }
  function editDistance(a, b) {   /* Damerau: swaps count as one typo */
    if (Math.abs(a.length - b.length) > 2) return 99;
    var d = [], i, j;
    for (i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (j = 0; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) {
      for (j = 1; j <= b.length; j++) {
        var cost = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
          d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
    return d[a.length][b.length];
  }
  function fuzzyHas(qTokens, word) {
    if (word.length < 4) return false;
    var limit = word.length >= 7 ? 2 : 1;
    for (var i = 0; i < qTokens.length; i++) {
      var t = qTokens[i];
      if (t.length < 4 || t === word) continue;
      if (editDistance(t, word) <= limit) return true;
      /* extra/missing tail letters: رزروو، منوها، ساعتت */
      if (Math.abs(t.length - word.length) <= 2 &&
          (t.indexOf(word) === 0 || word.indexOf(t) === 0)) return true;
    }
    return false;
  }
  var NUM_WORDS = { "یک": 1, "دو": 2, "سه": 3, "چهار": 4, "پنج": 5, "شش": 6,
    "هفت": 7, "هشت": 8, "نه": 9, "ده": 10, "یازده": 11, "دوازده": 12,
    "پانزده": 15, "بیست": 20, "سی": 30, "چهل": 40, "پنجاه": 50, "صد": 100,
    "نیم": 0.5, "یه": 1 };
  function parseAmountFa(q) {
    var m = q.match(/(?:^|\s)(\d+(?:\.\d+)?|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده|یازده|دوازده|پانزده|بیست|سی|چهل|پنجاه|صد|نیم)\s*(میلیارد|میلیون|هزار)?\s*(تومان|تومن)?/);
    if (!m) return null;
    var v = /^\d/.test(m[1]) ? parseFloat(m[1]) : NUM_WORDS[m[1]];
    if (!v) return null;
    if (m[2] === "میلیارد") v *= 1e9;
    else if (m[2] === "میلیون") v *= 1e6;
    else if (m[2] === "هزار") v *= 1e3;
    else if (!m[3] && v < 10000) return null;
    return v;
  }
  function extractGuests(q) {
    var m = q.match(/(?:^|\s)(\d+|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده|یازده|دوازده|پانزده|بیست|سی|چهل|پنجاه)\s*(نفره|نفر|مهمان|نفریم)/);
    if (!m) return null;
    return /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : NUM_WORDS[m[1]];
  }
  function extractTime(q) {
    var re = /(?:^|\s)(ساعت\s*)?(\d{1,2}|یک|دو|سه|چهار|پنج|شش|هشت|نه|ده|یازده|دوازده|هفت)(?:\s+(\d{2})|\s*(و نیم|نیم|و ربع))?\s*(شب|عصر|بعدازظهر)?(?=\s|$)/g;
    var m, best = null;
    while ((m = re.exec(q)) !== null) {
      if (!m[1] && !m[4] && !m[5] && !m[3]) continue;  /* bare number ≠ time */
      var h = /^\d+$/.test(m[2]) ? parseInt(m[2], 10) : NUM_WORDS[m[2]];
      var minute = m[3] ? parseInt(m[3], 10)
        : (m[4] && m[4].indexOf("ربع") > -1 ? 15 : m[4] ? 30 : 0);
      if (h > 23 || minute > 59) continue;
      if (m[5] && h < 12) h += 12;
      var found = { hour: h, minute: minute,
        value: (h < 10 ? "0" : "") + h + ":" + (minute < 10 ? "0" : "") + minute,
        label: faNum(h) + ":" + String(minute).padStart(2, "0")
          .replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }) };
      if (m[1]) return found;          /* explicit «ساعت …» wins */
      if (!best) best = found;
    }
    return best;
  }
  /* Jalali -> Gregorian (jalaali algorithm, arithmetic form). */
  function jalaliToGregorian(jy, jm, jd) {
    var breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210,
      1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
    function div(a, b) { return ~~(a / b); }
    var gy = jy + 621, leapJ = -14, jp = breaks[0], jump = 0, i;
    for (i = 1; i < breaks.length; i++) {
      var jmBreak = breaks[i]; jump = jmBreak - jp;
      if (jy < jmBreak) break;
      leapJ += div(jump, 33) * 8 + div(jump % 33, 4); jp = jmBreak;
    }
    var n = jy - jp;
    leapJ += div(n, 33) * 8 + div((n % 33) + 3, 4);
    if (jump % 33 === 4 && jump - n === 4) leapJ += 1;
    var leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    var march = 20 + leapJ - leapG;
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    var leap = (((n + 1) % 33) - 1) % 4;
    if (leap === -1) leap = 4;
    var dayOfYear = (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
    var g = new Date(Date.UTC(gy, 2, march + dayOfYear));
    return g;
  }
  var JALALI_MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
    "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
  var WEEKDAYS = { "شنبه": 6, "یکشنبه": 0, "دوشنبه": 1, "سه شنبه": 2,
    "چهارشنبه": 3, "پنجشنبه": 4, "جمعه": 5 };
  function dateLabel(d) {
    try {
      var parts = {};
      new Intl.DateTimeFormat("fa-IR",
        { weekday: "long", day: "numeric", month: "long", year: "numeric" })
        .formatToParts(d).forEach(function (part) { parts[part.type] = part.value; });
      return parts.weekday + " " + parts.day + " " + parts.month + " " + parts.year;
    } catch (e) { return d.toISOString().slice(0, 10); }
  }
  function makeDate(d) {
    var iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") +
              "-" + String(d.getDate()).padStart(2, "0");
    return { iso: iso, label: dateLabel(d), date: d };
  }
  function parseDateFa(q) {
    var today = new Date(); today.setHours(0, 0, 0, 0);
    function plus(days) { var d = new Date(today); d.setDate(d.getDate() + days); return makeDate(d); }
    if (/پس فردا/.test(q)) return plus(2);
    if (/(^| )فردا( |$)/.test(q)) return plus(1);
    if (/(^| )امروز( |$)/.test(q) || /امشب/.test(q)) return plus(0);
    var m = q.match(/(\d{4})\s+(\d{1,2})\s+(\d{1,2})/);
    if (m) {
      var y = +m[1], mo = +m[2], da = +m[3];
      if (y >= 1300 && y <= 1500 && mo >= 1 && mo <= 12 && da >= 1 && da <= 31)
        return makeDate(jalaliToGregorian(y, mo, da));
      if (y >= 2000 && mo >= 1 && mo <= 12 && da >= 1 && da <= 31)
        return makeDate(new Date(y, mo - 1, da));
      return null;
    }
    for (var i = 0; i < JALALI_MONTHS.length; i++) {
      var mm = q.match(new RegExp("(\\d{1,2}|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده|یازده|دوازده|پانزده|بیست|سی)\\s+" + JALALI_MONTHS[i] + "(?:\\s+(\\d{4}))?"));
      if (mm) {
        var day = /^\d+$/.test(mm[1]) ? +mm[1] : NUM_WORDS[mm[1]];
        var year = mm[2] ? +mm[2] : null;
        if (!year) {
          try {
            year = parseInt(new Intl.DateTimeFormat("fa-IR-u-nu-latn",
              { year: "numeric" }).format(today), 10);
          } catch (e) { year = 1404; }
        }
        var g = jalaliToGregorian(year, i + 1, day);
        if (!mm[2] && g < today) g = jalaliToGregorian(year + 1, i + 1, day);
        return makeDate(g);
      }
    }
    var weekdayNames = Object.keys(WEEKDAYS).sort(function (a, b) {
      return b.length - a.length; });
    for (var wi = 0; wi < weekdayNames.length; wi++) {
      var wd = weekdayNames[wi];
      if (new RegExp("(^|\\s)" + wd + "(\\s|$)").test(q)) {
        var diff = (WEEKDAYS[wd] - today.getDay() + 7) % 7;
        return plus(diff === 0 ? 7 : diff);   /* «پنجشنبه» = next Thursday */
      }
    }
    return null;
  }
  function dishCard(title, list) {
    return { title: title, rows: list.map(function (d) {
      return [d.name, money(d.price)]; }) };
  }

  var state = { lastDish: null, lastIntent: null, greeted: false,
                guests: null, occasion: "", askedIntents: [],
                askedQuestions: [], turnCount: 0, ratingShown: false,
                lastUserText: "", fallbackCount: 0,
                prefs: { veg: false, spicy: "", budget: null },
                flow: null, cart: [], stage: "",
                lastReservation: null, lastOrder: null, log: [] };
  function storageGet(key) {
    try {
      if (typeof localStorage === "undefined") return null;
      var v = localStorage.getItem(key);
      return v ? JSON.parse(v) : null;
    } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try {
      if (typeof localStorage !== "undefined")
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* private mode */ }
  }
  function savePrefs() {
    storageSet("zarrin-chat-prefs", { prefs: state.prefs,
      guests: state.guests, occasion: state.occasion });
  }
  (function loadPrefs() {
    var saved = storageGet("zarrin-chat-prefs");
    if (saved) {
      if (saved.prefs) state.prefs = saved.prefs;
      if (saved.guests) state.guests = saved.guests;
      if (saved.occasion) state.occasion = saved.occasion;
    }
    var savedLog = storageGet("zarrin-chat-log");
    if (Array.isArray(savedLog)) state.log = savedLog.slice(-200);
  })();
  function recordLog(question, intent, answered) {
    var entry = { q: String(question || "").slice(0, 500), intent: intent || "",
                  answered: answered !== false, at: new Date().toISOString() };
    state.log.push(entry);
    if (state.log.length > 200) state.log = state.log.slice(-200);
    storageSet("zarrin-chat-log", state.log);
    return entry;
  }
  function unansweredLog() {
    return state.log.filter(function (e) { return !e.answered; });
  }
  /* Detect + remember preferences from any message. Returns new labels. */
  function detectPrefs(text) {
    var found = [];
    if (/(گیاهخوار|وگن|گوشت نمی خورم|بدون گوشت|گیاهی می خورم)/.test(text) && !state.prefs.veg) {
      state.prefs.veg = true; found.push("غذای گیاهی");
    }
    if (/(تند دوست دارم|عاشق تند|تند می خورم|فلفلی دوست|خیلی تند)/.test(text) &&
        state.prefs.spicy !== "like") {
      state.prefs.spicy = "like"; found.push("غذای تند");
    }
    if (/(تند نمی خورم|تند دوست ندارم|بدون فلفل|غذای ملایم|تند نباشه)/.test(text) &&
        state.prefs.spicy !== "avoid") {
      state.prefs.spicy = "avoid"; found.push("غذای ملایم (بدون تندی)");
    }
    if (/(بودجه|سقف|حداکثر)/.test(text)) {
      var amount = parseAmountFa(text);
      if (amount && amount >= 10000 && state.prefs.budget !== amount) {
        state.prefs.budget = amount; found.push("بودجهٔ " + money(amount));
      }
    }
    var guests = extractGuests(text);
    if (guests && state.guests !== guests) {
      state.guests = guests; found.push(faNum(guests) + " نفر مهمان");
    }
    ["تولد", "عروسی", "سالگرد", "جشن خانوادگی"].forEach(function (o) {
      if (text.indexOf(normalize(o)) !== -1 && state.occasion !== o) {
        state.occasion = o; found.push("مناسبت: " + o);
      }
    });
    if (found.length) savePrefs();
    return found;
  }
  function prefsSummary() {
    var bits = [];
    if (state.prefs.veg) bits.push("گیاه‌خوار");
    if (state.prefs.spicy === "like") bits.push("تند دوست دارد");
    if (state.prefs.spicy === "avoid") bits.push("غذای ملایم می‌خواهد");
    if (state.prefs.budget) bits.push("بودجه تا " + money(state.prefs.budget));
    if (state.guests) bits.push(faNum(state.guests) + " نفر");
    if (state.occasion) bits.push("مناسبت: " + state.occasion);
    return bits.join("، ");
  }
  var INTENT_LABELS = {
    "greeting": ["سلام و شروع", "سلام"], "reserve": ["رزرو میز", "رزرو میز در چت"],
    "cancel": ["لغو یا تغییر رزرو", "لغو رزرو"], "hours": ["ساعت کاری", "ساعت کاری"],
    "location": ["آدرس و مسیر", "آدرس کجاست؟"], "contact": ["تماس با رستوران", "تماس با رستوران"],
    "delivery": ["ارسال و بیرون‌بر", "ارسال دارید؟"], "events": ["مراسم و جشن", "مراسم و جشن"],
    "chef": ["پیشنهاد سرآشپز", "پیشنهاد سرآشپز"], "vegetarian": ["غذاهای گیاهی", "غذاهای گیاهی"],
    "allergy": ["حساسیت غذایی", "حساسیت غذایی دارم"], "spicy": ["غذای تند", "غذای تند دارید؟"],
    "starters": ["پیش‌غذاها", "پیش‌غذاها"], "mains": ["غذاهای اصلی", "غذاهای اصلی"],
    "desserts": ["دسرها", "دسرها"], "drinks": ["نوشیدنی‌ها", "نوشیدنی‌ها"],
    "cheapest": ["ارزان‌ترین غذا", "ارزان‌ترین غذا"], "priciest": ["لوکس‌ترین غذا", "گران‌ترین غذا"],
    "prices": ["قیمت‌ها", "قیمت‌ها چقدر است؟"], "menu": ["منو", "منو و قیمت‌ها"],
    "parking": ["پارکینگ و دسترسی", "پارکینگ دارید؟"], "payment": ["پرداخت و تخفیف", "پرداخت چطور است؟"],
    "kids": ["کودک و خانواده", "برای بچه‌ها چه دارید؟"], "music": ["موسیقی زنده", "اجرای زنده دارید؟"],
    "wifi": ["اینترنت بی‌سیم", "وای فای دارید؟"], "dress": ["پوشش پیشنهادی", "پوشش چطور باشد؟"],
    "budget": ["پیشنهاد در بودجهٔ شما", "تا ۵۰۰ هزار تومان چه غذایی پیشنهاد می‌دهی؟"],
    "handoff": ["صحبت با پشتیبانی انسانی", "صحبت با پشتیبانی انسانی"],
    "who": ["دربارهٔ دستیار", "تو کی هستی؟"],
    "order": ["سفارش غذا در چت", "سفارش غذا"],
    "cart": ["سبد سفارش", "سبدم چیه؟"],
    "reserve-flow": ["رزرو میز در چت", "رزرو میز در چت"],
    "logreport": ["گزارش پرسش‌ها", "گزارش پرسش‌ها"],
    "forget": ["پاک کردن حافظهٔ سلیقه", "حافظه‌ات رو پاک کن"],
    "prefs": ["سلیقهٔ ذخیره‌شده", "سلیقهٔ من چیه؟"]
  };

  var DISH_ALIASES = { "چلوکباب": "چلوکباب", "کباب": "چلوکباب",
    "قورمه سبزی": "قورمه‌سبزی", "کشک بادمجان": "کشک بادمجان", "دوغ": "دوغ محلی", "چای": "چای زعفرانی",
    "قهوه": "قهوهٔ ترک", "بستنی": "بستنی سنتی", "سالاد": "سالاد شیرازی",
    "سوپ": "سوپ جو", "ماهی": "ماهی سفید", "مرغ": "زرشک‌پلو", "پاستا": "پاستای زعفرانی",
    "استیک": "استیک راسته", "فسنجان": "فسنجان اردک", "قورمه": "قورمه‌سبزی",
    "باقلوا": "باقلوای پسته‌ای", "فالوده": "فالودهٔ شیرازی", "شله زرد": "شله‌زرد",
    "میرزا قاسمی": "میرزاقاسمی", "کشک": "کشک بادمجان", "هوموس": "هوموس",
    "لیموناد": "لیموناد خیار", "شربت": "شربت بهارنارنج", "کیک": "کیک شکلاتی",
    "باقالی پلو": "باقالی‌پلو", "زرشک پلو": "زرشک‌پلو", "تارتار": "تارتار ماهی" };
  function dishByAlias(text) {
    var best = null, bestLen = 0;
    Object.keys(DISH_ALIASES).forEach(function (alias) {
      var na = normalize(alias);
      if (text.indexOf(na) !== -1 && na.length > bestLen) {
        /* static menu names differ from Django defaults: fall back from
           the alias target to the alias itself / its tail word. */
        var candidates = [normalize(DISH_ALIASES[alias]), na,
                          na.replace(/^چلو/, ""), na.split(" ").pop()];
        var dish = null;
        for (var ci = 0; ci < candidates.length && !dish; ci++) {
          if (candidates[ci].length < 3) continue;
          dish = dishes.filter(function (d) {
            return d.norm.indexOf(candidates[ci]) !== -1; })[0];
        }
        if (dish) { best = dish; bestLen = na.length; }
      }
    });
    return best;
  }
  function findDish(text) {
    var best = null, bestScore = 0;
    dishes.forEach(function (d) {
      var score = 0;
      if (text.indexOf(d.norm) !== -1) score = 100 + d.norm.length;
      else {
        var words = d.norm.split(" ").filter(function (w) { return w.length > 2; });
        var hitWords = words.filter(function (w) { return text.indexOf(w) !== -1; });
        var hit = hitWords.length;
        var strong = hitWords.some(function (w) { return w.length >= 4; });
        if (words.length && (strong || hit >= Math.max(1, Math.ceil(words.length * 0.6)))) {
          score = hit * 10 + hitWords.reduce(function (a, w) { return a + w.length; }, 0);
        }
      }
      if (score > bestScore) { bestScore = score; best = d; }
    });
    if (bestScore >= 10) return best;
    var aliasDish = dishByAlias(text);
    if (aliasDish) return aliasDish;
    /* fuzzy dish words: چلوکببا، فسنجون، باقلواا */
    var tokens = text.split(" "), fuzzyBest = null, fuzzyScore = 0;
    dishes.forEach(function (d) {
      d.norm.split(" ").forEach(function (w) {
        if (w.length >= 5 && fuzzyHas(tokens, w) && w.length > fuzzyScore) {
          fuzzyScore = w.length; fuzzyBest = d;
        }
      });
    });
    return fuzzyBest;
  }
  /* All dish mentions with quantities, for ordering:
     «دو تا چلوکباب و یک دوغ و باقلوا» -> [{dish, qty}...] */
  function findAllDishes(text) {
    var hits = [];
    dishes.forEach(function (d) {
      var idx = text.indexOf(d.norm);
      if (idx !== -1) hits.push({ dish: d, start: idx, end: idx + d.norm.length });
    });
    Object.keys(DISH_ALIASES).forEach(function (alias) {
      var na = normalize(alias), idx = text.indexOf(na);
      if (idx === -1) return;
      var dish = dishByAlias(na);
      if (dish && !hits.some(function (h) { return h.dish === dish; }))
        hits.push({ dish: dish, start: idx, end: idx + na.length });
    });
    hits.sort(function (a, b) {
      return (b.end - b.start) - (a.end - a.start) || a.start - b.start; });
    var deduped = [], seenDish = {};
    hits.forEach(function (h) {
      if (!seenDish[h.dish.name]) { seenDish[h.dish.name] = true; deduped.push(h); }
    });
    hits = deduped.sort(function (a, b) { return a.start - b.start; });
    var out = [], seen = {};
    hits.forEach(function (h, i) {
      if (seen[h.dish.name]) return;
      seen[h.dish.name] = true;
      var before = text.slice(Math.max(0, h.start - 16), h.start);
      var after = text.slice(h.end, h.end + 14);
      var qty = null, m;
      m = before.match(/(\d+|یک|یه|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده)\s*(تا|عدد|پرس)?\s*$/);
      if (m) qty = /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : NUM_WORDS[m[1]];
      if (!qty) {
        m = after.match(/^\s*(\d+|یک|یه|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده)\s*(تا|عدد|پرس)/);
        if (m) qty = /^\d+$/.test(m[1]) ? parseInt(m[1], 10) : NUM_WORDS[m[1]];
      }
      out.push({ dish: h.dish, qty: Math.min(20, Math.max(1, qty || 1)) });
    });
    return out;
  }

  /* ---------- Intents: [id, [[phrase, weight]...], answerFn] ---------- */
  var CHIPS = {
    start: ["منو و قیمت‌ها", "رزرو میز در چت", "سفارش غذا", "ساعت کاری", "آدرس و تماس", "مراسم و جشن"],
    menu: ["پیشنهاد سرآشپز", "غذاهای گیاهی", "ارزان‌ترین غذا", "دسرها", "سفارش غذا", "رزرو میز در چت"],
    reserve: ["رزرو میز در چت", "ساعت کاری", "مراسم تولد", "لغو رزرو", "آدرس کجاست؟"],
    fallback: ["منو و قیمت‌ها", "رزرو میز در چت", "سفارش غذا", "ساعت کاری", "تماس با رستوران"],
    orderCats: ["غذاهای اصلی", "پیش‌غذاها", "دسرها", "نوشیدنی‌ها", "سبدم چیه؟"],
    cart: ["تأیید سفارش", "افزودن غذای دیگر", "حذف آخرین قلم", "خالی کردن سبد"]
  };

  var INTENTS = [
    ["greeting", [["سلام", 3], ["درود", 3], ["وقت بخیر", 3], ["hello", 3], ["hi", 2],
                  ["چطوری", 3], ["خوبی", 3], ["چه خبر", 3], ["خسته نباشید", 3]], function () {
      return { text: "سلام و خوش آمدید به زرّین 🕯️\nمن دستیار قانون‌محور زرّین هستم (بدون هوش مصنوعی و اتصال بیرونی). دربارهٔ منو و قیمت‌ها، رزرو میز و سفارش غذا همین‌جا در چت، ساعت کاری، نشانی یا مراسم بپرسید؛ یا یکی از گزینه‌های زیر را انتخاب کنید.", chips: CHIPS.start };
    }],
    ["ack", [["تایید", 3], ["حله", 3], ["اوکی", 3], ["باشه", 3]], function () {
      return { text: "چشم! 😊 چه کاری برایتان انجام دهم؟ رزرو میز، سفارش غذا یا پرسش از منو؟", chips: CHIPS.start };
    }],
    ["thanks", [["ممنون", 3], ["مرسی", 3], ["تشکر", 3], ["سپاس", 3]], function () {
      return { text: "خواهش می‌کنم 🌹 امیدوارم شبی طلایی در زرّین داشته باشید. اگر پرسش دیگری دارید در خدمتم.", chips: CHIPS.start };
    }],
    ["bye", [["خداحافظ", 3], ["بدرود", 3], ["فعلا", 2]], function () {
      return { text: "به امید دیدار در زرّین 🕯️ هر وقت خواستید، برای رزرو یا پرسش از منو اینجا هستم.", chips: ["رزرو میز در چت", "منو و قیمت‌ها"] };
    }],
    ["who", [["تو کی هستی", 4], ["ربات", 3], ["هوش مصنوعی", 3], ["چت بات", 3], ["پشتیبانی", 2]], function () {
      return { text: "من دستیار قانون‌محور زرّین هستم؛ یعنی یک ربات سادهٔ قاعده‌مند، نه هوش مصنوعی و نه مدل زبانی، و به هیچ سرویس بیرونی وصل نیستم. بر اساس اطلاعات همین سایت پاسخ می‌دهم، سلیقه‌تان (مثلاً گیاهی یا تند) را در همین مرورگر به خاطر می‌سپارم و پرسش‌ها برای بهبود پشتیبانی ثبت می‌شوند. زرّین یک رستوران خیالی و این صفحه دموی نمایشی است.", chips: CHIPS.start };
    }],
    ["reserve", [["رزرو", 4], ["میز بگیر", 4], ["جا هست", 3], ["جا دارید", 3],
                 ["رزرواسیون", 4], ["میز می خواهم", 4], ["نوبت", 3],
                 ["booking", 3], ["reserve", 3]], function (text, raw) {
      if (/(چطور|چگونه|شرایط|قوانین|توضیح)/.test(text) && !extractGuests(text) &&
          !parseDateFa(text))
        return { text: "رزرو میز در زرّین همین‌جا در چت انجام می‌شود:\n۱) نام و موبایل\n۲) تاریخ (امروز، فردا، پنجشنبه یا مثلاً ۱۲ دی)\n۳) ساعت (۱۸ تا ۲۲) و تعداد مهمان (۱ تا ۲۰ نفر)\n۴) بررسی و تأیید؛ کد رزرو می‌گیرید.\nلغو تا ۴ ساعت پیش از رزرو بدون هزینه است." +
            (CFG.reserveUrl ? "" : "\nتوجه: این نسخهٔ ثابت دموی نمایشی است و رزرو واقعی ثبت نمی‌شود."),
          chips: ["رزرو میز در چت", "ساعت کاری", "لغو رزرو"], keepChips: true };
      return startReserve(text, raw);
    }],
    ["cancel", [["لغو", 4], ["کنسل", 4], ["تغییر رزرو", 4], ["جابه جا", 3]], function () {
      return { text: "در روایت خیالی زرّین، لغو رزرو تا ۴ ساعت پیش از زمان رزرو بدون هزینه است؛ برای گروه‌های بالای ۸ نفر یک روز زودتر خبر دهید. در این دمو داده‌ای ذخیره نمی‌شود، پس لغو واقعی هم در کار نیست.", chips: ["رزرو میز در چت", "تماس با رستوران"] };
    }],
    ["hours", [["ساعت کاری", 4], ["ساعت", 2], ["کی باز", 4], ["باز هستید", 4], ["بسته", 3], ["تا کی", 3], ["چه ساعتی", 3], ["opening", 3]], function () {
      return { text: "ساعت کاری زرّین: " + CFG.hours + ".\nپیشنهاد می‌کنم برای شب‌های شلوغ (پنجشنبه و جمعه) از قبل میز رزرو کنید.", action: ["رزرو میز", CFG.links.reserve], chips: ["رزرو میز در چت", "آدرس کجاست؟"] };
    }],
    ["location", [["آدرس", 4], ["نشانی", 4], ["کجاست", 4], ["کجا هستید", 4], ["کجا", 3], ["لوکیشن", 4], ["مسیر", 3], ["چطور بیام", 3], ["location", 3]], function () {
      return { text: "نشانی زرّین: " + CFG.address + ".\nپارکینگ اختصاصی با ظرفیت محدود و ورودی بدون پله برای ویلچر در نظر گرفته شده است (همه نمایشی).", chips: ["ساعت کاری", "تماس با رستوران", "رزرو میز در چت"] };
    }],
    ["contact", [["تماس", 4], ["تلفن", 4], ["شماره", 3], ["ایمیل", 4], ["زنگ", 3], ["contact", 3], ["phone", 3]], function () {
      return { text: "راه تماس با زرّین:\n☎️ " + CFG.phone + (CFG.email ? "\n✉️ " + CFG.email : "") + "\n(شماره و نشانی خیالی و نمایشی‌اند.)", chips: ["آدرس کجاست؟", "ساعت کاری", "رزرو میز در چت"] };
    }],
    ["delivery", [["ارسال", 4], ["دلیوری", 4], ["بیرون بر", 4], ["پیک", 3], ["سفارش آنلاین", 4], ["delivery", 3]], function () {
      return { text: "زرّین یک رستوران فاین‌داینینگ حضوری است و ارسال با پیک ندارد؛ اما سفارش غذا را همین‌جا در چت می‌توانید ثبت کنید (سر میز یا بیرون‌بر نمایشی) 🍽️\nمثلاً بنویسید: «دو تا " + exampleDish() + " می‌خواهم».", chips: ["سفارش غذا", "مراسم و جشن", "رزرو میز در چت"], keepChips: true };
    }],
    ["events", [["مراسم", 4], ["جشن", 4], ["تولد", 4], ["عروسی", 4], ["سالگرد", 4], ["کیترینگ", 4], ["پذیرایی", 3], ["مهمانی", 3], ["مناسبت", 3], ["catering", 3]], function (text) {
      var n = extractGuests(text) || extractNumber(text);
      if (n) state.guests = n;
      ["تولد", "عروسی", "سالگرد", "جشن خانوادگی"].forEach(function (o) {
        if (text.indexOf(normalize(o)) !== -1) state.occasion = o;
      });
      return { text: "برای مناسبت‌های خاص در زرّین (روایت خیالی): میز شمع‌روشن ویژه، کیک اختصاصی، کارت تبریک دست‌نویس و اجرای زندهٔ پیانو در شب‌های پنجشنبه و جمعه.\n" +
        (n ? "برای " + faNum(n) + " مهمان، " + (n > 20 ? "رزرو گروهی با هماهنگی ویژه لازم است." : "از فرم رزرو با انتخاب مناسبت اقدام کنید.") + "\n" : "") +
        "در فرم رزرو، مناسبت (تولد، سالگرد، جشن خانوادگی…) را انتخاب کنید تا میزتان ویژه چیده شود.", action: ["رزرو برای مراسم", CFG.links.reserve], chips: ["رزرو میز در چت", "منو و قیمت‌ها", "ساعت کاری"] };
    }],
    ["chef", [["پیشنهاد سرآشپز", 5], ["سرآشپز", 3], ["بهترین غذا", 4], ["پرفروش", 4], ["چی پیشنهاد", 4], ["امضای", 3]], function () {
      var picks = dishes.filter(function (d) { return d.tag.indexOf("سرآشپز") !== -1; });
      var note = "";
      if (state.prefs.veg) {
        var vegPicks = dishes.filter(function (d) { return d.tag.indexOf("گیاهی") !== -1; });
        picks = vegPicks.concat(picks.filter(function (d) {
          return vegPicks.indexOf(d) === -1; })).slice(0, 6);
        note = "\n(چون غذای گیاهی می‌خورید، گزینه‌های گیاهی را اول آوردم 🌱)";
      }
      if (state.prefs.budget) {
        var under = picks.filter(function (d) { return d.price <= state.prefs.budget; });
        if (under.length) { picks = under;
          note += "\n(در بودجهٔ " + money(state.prefs.budget) + " شما)"; }
      }
      return { text: "پیشنهادهای سرآشپز زرّین ⭐\n" + listDishes(picks, 6) + note, card: dishCard("پیشنهاد سرآشپز", picks.slice(0, 6)), action: ["دیدن منوی کامل", CFG.links.menu], chips: CHIPS.menu };
    }],
    ["vegetarian", [["گیاهی", 4], ["وگن", 4], ["بدون گوشت", 4], ["vegetarian", 3]], function () {
      var veg = dishes.filter(function (d) { return d.tag.indexOf("گیاهی") !== -1; });
      return { text: "گزینه‌های گیاهی منو 🌱\n" + (veg.length ? listDishes(veg, 7) : "در منو با برچسب «گیاهی» مشخص شده‌اند.") +
        "\nسرآشپز می‌تواند بیشتر غذاها را هم با نیاز شما تطبیق دهد؛ در توضیحات رزرو بنویسید.", action: ["دیدن منو", CFG.links.menu], chips: CHIPS.menu };
    }],
    ["allergy", [["حساسیت", 4], ["گلوتن", 4], ["آجیل", 3], ["آلرژی", 4], ["بدون نمک", 3], ["رژیمی", 3]], function () {
      return { text: "برای حساسیت غذایی (گلوتن، آجیل و…) پیش از سفارش به تیم ما اطلاع دهید؛ گزینه‌های گیاهی و بدون گلوتن در منو برچسب دارند و سرآشپز بیشتر غذاها را با نیاز شما تطبیق می‌دهد. حساسیت را در توضیحات فرم رزرو هم بنویسید.", action: ["رزرو میز", CFG.links.reserve], chips: ["غذاهای گیاهی", "رزرو میز در چت"] };
    }],
    ["spicy", [["تند", 4], ["فلفل", 3]], function () {
      var hot = dishes.filter(function (d) { return d.tag.indexOf("تند") !== -1; });
      return { text: (state.prefs.spicy === "avoid"
          ? "یادم هست غذای ملایم می‌خواهید؛ بیشتر غذاهای زرّین ملایم‌اند و تندی را هنگام سفارش می‌توان حذف کرد. 🌿"
          : hot.length ? "غذای تند منو 🌶️\n" + listDishes(hot, 4) + "\nمیزان تندی را هنگام سفارش می‌توانید کم یا زیاد کنید."
          : "غذاهای زرّین عموماً ملایم‌اند؛ اگر تند دوست دارید هنگام سفارش بگویید تا سرآشپز تنظیم کند 🌶️"),
        chips: CHIPS.menu };
    }],
    ["starters", [["پیش غذا", 5], ["پیشغذا", 5], ["استارتر", 4], ["سوپ", 3], ["سالاد", 3]], function () {
      return { text: "پیش‌غذاهای زرّین 🥗\n" + listDishes(byCat("پیش‌غذا"), 7), card: dishCard("پیش‌غذاها", byCat("پیش‌غذا")), action: ["دیدن منو", CFG.links.menu], chips: CHIPS.menu };
    }],
    ["mains", [["غذای اصلی", 5], ["اصلی", 2], ["کباب", 3], ["ماهی", 3], ["استیک", 3]], function () {
      return { text: "غذاهای اصلی زرّین 🍽️\n" + listDishes(byCat("غذای اصلی"), 8), card: dishCard("غذاهای اصلی", byCat("غذای اصلی")), action: ["دیدن منو", CFG.links.menu], chips: CHIPS.menu };
    }],
    ["desserts", [["دسر", 5], ["شیرینی", 4], ["بستنی", 3], ["کیک", 3]], function () {
      return { text: "دسرهای زرّین 🍮\n" + listDishes(byCat("دسر"), 7), card: dishCard("دسرها", byCat("دسر")), action: ["دیدن منو", CFG.links.menu], chips: CHIPS.menu };
    }],
    ["drinks", [["نوشیدنی", 5], ["قهوه", 4], ["چای", 4], ["موکتل", 4], ["دوغ", 3], ["شربت", 3]], function () {
      return { text: "نوشیدنی‌های زرّین 🍹\n" + listDishes(byCat("نوشیدنی"), 7), card: dishCard("نوشیدنی‌ها", byCat("نوشیدنی")), action: ["دیدن منو", CFG.links.menu], chips: CHIPS.menu };
    }],
    ["cheapest", [["ارزان", 5], ["کمترین قیمت", 5], ["اقتصادی", 4]], function () {
      var sorted = dishes.slice().sort(function (a, b) { return a.price - b.price; });
      state.lastDish = sorted[0];
      return { text: "ارزان‌ترین گزینه‌های منو:\n" + listDishes(sorted, 3), chips: CHIPS.menu };
    }],
    ["priciest", [["گران", 5], ["بیشترین قیمت", 5], ["لوکس ترین", 4]], function () {
      var sorted = dishes.slice().sort(function (a, b) { return b.price - a.price; });
      state.lastDish = sorted[0];
      return { text: "لوکس‌ترین گزینه‌های منو ✨\n" + listDishes(sorted, 3), chips: CHIPS.menu };
    }],
    ["prices", [["قیمت", 4], ["چنده", 4], ["چقدره", 4], ["هزینه", 3], ["تعرفه", 4], ["price", 3]], function () {
      var all = priceRange(dishes), mains = priceRange(byCat("غذای اصلی"));
      return { text: "قیمت‌ها در زرّین (نمایشی، به تومان):\n• کل منو: از " + money(all[0]) + " تا " + money(all[1]) + "\n• غذاهای اصلی: از " + money(mains[0]) + " تا " + money(mains[1]) +
        (CFG.extraPriceNote ? "\n" + CFG.extraPriceNote : "") +
        "\nنام هر غذا را بپرسید تا قیمت دقیقش را بگویم؛ مثلاً «چلوکباب چنده؟»", action: ["دیدن منو و قیمت‌ها", CFG.links.menu], chips: CHIPS.menu };
    }],
    ["menu", [["منو", 4], ["غذا چی", 4], ["چی دارید", 3], ["غذاها", 3], ["menu", 3]], function () {
      var cats = ["پیش‌غذا", "غذای اصلی", "دسر", "نوشیدنی"].map(function (c) {
        return c + " (" + faNum(byCat(c).length) + " مورد)";
      }).join("، ");
      var sample = state.prefs.veg
        ? dishes.filter(function (d) { return d.tag.indexOf("گیاهی") !== -1; })
        : byCat("غذای اصلی");
      return { text: "منوی زرّین " + faNum(dishes.length) + " مورد دارد: " + cats + ".\n" +
        (state.prefs.veg ? "گزینه‌های گیاهی برای شما 🌱:\n" : "مثلاً:\n") +
        listDishes(sample, 4) +
        "\nدسته‌ای را انتخاب کنید، نام غذا را بپرسید، یا همین‌جا سفارش بدهید.", action: ["دیدن منوی کامل", CFG.links.menu], chips: CHIPS.menu };
    }],
    ["parking", [["پارکینگ", 5], ["ویلچر", 4], ["دسترسی", 3]], function () {
      return { text: "پارکینگ اختصاصی با ظرفیت محدود و ورودی بدون پله برای ویلچر در نظر گرفته شده است (نمایشی). نشانی: " + CFG.address + ".", chips: ["آدرس کجاست؟", "رزرو میز در چت"] };
    }],
    ["payment", [["پرداخت", 4], ["کارتخوان", 4], ["نقدی", 3], ["تخفیف", 4]], function () {
      return { text: "در روایت خیالی زرّین پرداخت با کارت و نقدی ممکن است و ٪۱۰ هزینهٔ خدمات در صورت‌حساب محاسبه می‌شود؛ تخفیف ویژه‌ای در این دمو تعریف نشده است. قیمت‌ها کاملاً نمایشی‌اند.", chips: ["منو و قیمت‌ها", "رزرو میز در چت"] };
    }],
    ["kids", [["بچه", 4], ["کودک", 4], ["خانوادگی", 3]], function () {
      return { text: "زرّین برای جشن‌های خانوادگی هم میز ویژه می‌چیند؛ تعداد مهمان و مناسبت را در فرم رزرو انتخاب کنید. صندلی کودک را در توضیحات رزرو درخواست کنید (نمایشی).", action: ["رزرو میز", CFG.links.reserve], chips: ["مراسم و جشن", "رزرو میز در چت"] };
    }],
    ["music", [["موسیقی", 4], ["پیانو", 4], ["اجرای زنده", 4]], function () {
      return { text: "در شب‌های پنجشنبه و جمعه اجرای زندهٔ پیانو در زرّین برقرار است 🎹 برای آن شب‌ها رزرو زودهنگام پیشنهاد می‌شود.", action: ["رزرو میز", CFG.links.reserve], chips: ["رزرو میز در چت", "ساعت کاری"] };
    }],
    ["wifi", [["وای فای", 4], ["اینترنت", 3], ["wifi", 4]], function () {
      return { text: "در روایت خیالی زرّین اینترنت بی‌سیم برای مهمانان فراهم است؛ رمز را هنگام ورود از میزبان بپرسید.", chips: ["رزرو میز در چت", "ساعت کاری"] };
    }],
    ["handoff", [["پشتیبانی انسانی", 6], ["با انسان", 5], ["اپراتور", 5], ["آدم واقعی", 5], ["کسی جواب بده", 5]], function () {
      return handoffAnswer();
    }],
    ["budget", [["بودجه", 5], ["پیشنهاد میدی", 5], ["پیشنهاد می دهی", 5], ["چی بخورم", 5], ["تا سقف", 4]], function (text) {
      var budget = parseAmountFa(text) || state.prefs.budget;
      if (budget) { state.prefs.budget = budget; savePrefs(); }
      if (budget) {
        var under = dishes.filter(function (d) { return d.price <= budget; })
                          .sort(function (a, b) { return b.price - a.price; }).slice(0, 4);
        if (under.length) {
          state.lastDish = under[0];
          return { text: "در بودجهٔ " + money(budget) + " این گزینه‌ها را پیشنهاد می‌دهم: 🍽️\n" + listDishes(under, 4),
            card: dishCard("پیشنهاد در بودجهٔ شما", under),
            action: ["دیدن منوی کامل", CFG.links.menu], chips: CHIPS.menu };
        }
        return { text: "در منو گزینه‌ای زیر " + money(budget) + " نیست؛ ارزان‌ترین‌ها را ببینید:",
          chips: ["ارزان‌ترین غذا", "منو و قیمت‌ها"] };
      }
      return { text: "بودجه‌تان را بگویید تا از منو پیشنهاد بدهم؛ مثلاً: «تا ۵۰۰ هزار تومان چه غذایی پیشنهاد می‌دهی؟»",
        chips: ["تا ۵۰۰ هزار تومان چه غذایی پیشنهاد می‌دهی؟", "ارزان‌ترین غذا"] };
    }],
    ["order", [["سفارش غذا", 6], ["سفارش می دهم", 6], ["سفارش بدم", 6],
               ["سفارش بده", 5], ["ثبت سفارش", 6], ["سفارش", 4],
               ["غذا می خواهم", 5], ["گرسنه", 4]], function (text) {
      return orderAnswer(text);
    }],
    ["cart", [["سبدم", 5], ["سبد سفارش", 5], ["سبد چیه", 5]], function (text) {
      return orderAnswer(text);
    }],
    ["logreport", [["گزارش پرسش", 6], ["پرسش های بی پاسخ", 6],
                   ["گزارش چت", 6], ["بی پاسخ ها", 5]], function () {
      return logReportAnswer();
    }],
    ["forget", [["فراموش کن", 6], ["حافظه رو پاک", 6], ["حافظه ات رو پاک", 6],
                ["سلیقه رو پاک", 6], ["پاک کن حافظه", 6]], function () {
      state.prefs = { veg: false, spicy: "", budget: null };
      state.guests = null; state.occasion = "";
      savePrefs();
      return { text: "حافظهٔ سلیقه‌تان پاک شد؛ دیگر تعداد مهمان، گیاهی/تند بودن و بودجه را به خاطر نمی‌سپارم. 🧹", chips: CHIPS.start };
    }],
    ["prefs", [["سلیقه من", 5], ["چی یادت هست", 5], ["درباره من چی", 5]], function () {
      var summary = prefsSummary();
      return { text: summary
          ? "این‌ها را از سلیقه‌تان به خاطر سپرده‌ام: " + summary +
            "\nبرای پاک کردنش بنویسید «حافظه‌ات رو پاک کن»."
          : "هنوز سلیقه‌ای از شما به خاطر نسپرده‌ام؛ مثلاً بگویید «گیاهخوارم»، «غذای تند دوست دارم» یا «بودجه‌ام ۵۰۰ هزار تومان است».",
        chips: CHIPS.start };
    }],
    ["dress", [["لباس", 3], ["پوشش", 3], ["رسمی", 2]], function () {
      return { text: "پوشش پیشنهادی زرّین «شیک و راحت» (smart casual) است؛ کت‌وشلوار الزامی نیست، اما فضای رستوران رسمی و شمع‌روشن است 🕯️", chips: ["رزرو میز در چت", "مراسم و جشن"] };
    }]
  ];

  /* ---------- In-chat reservation flow ---------- */
  var RESERVE_STEPS = ["name", "phone", "date", "time", "guests", "occasion"];
  var STEP_QUESTIONS = {
    name: ["نام و نام خانوادگی‌تان را بنویسید:", []],
    phone: ["شمارهٔ موبایل‌تان را بنویسید (مثل ۰۹۱۲۳۴۵۶۷۸۹):", []],
    date: ["برای چه روزی میز می‌خواهید؟ (امروز، فردا، پنجشنبه، یا مثلاً ۱۲ دی)",
           ["امروز", "فردا", "پس‌فردا", "پنجشنبه", "جمعه"]],
    time: ["چه ساعتی؟ زرّین هر شب ۱۸ تا ۲۳ باز است و آخرین رزرو ساعت ۲۲:۰۰ است.",
           ["۱۸:۰۰", "۱۹:۰۰", "۲۰:۰۰", "۲۱:۰۰", "۲۲:۰۰"]],
    guests: ["چند نفر هستید؟", ["۲ نفر", "۴ نفر", "۶ نفر", "۸ نفر"]],
    occasion: ["مناسبت خاصی دارید؟ اگر نه، «بدون مناسبت» را بزنید.",
               ["تولد", "سالگرد", "جشن خانوادگی", "بدون مناسبت"]]
  };
  function extractReserveFields(text, raw, data) {
    var phone = text.replace(/\s/g, "").match(/(?:98)?(09\d{9}|9\d{9})/);
    if (phone && !data.phone)
      data.phone = phone[1].length === 10 ? "0" + phone[1] : phone[1];
    if (!data.name) {
      var nm = String(raw || "").match(/(?:اسمم|نامم|به نام|من)\s+([^\d،,؟?]{2,40}?)(?:\s+هستم|\s+است|$)/);
      if (nm && !/(گیاهخوار|گرسنه|تند|مشتری|مهمان)/.test(normalize(nm[1])))
        data.name = nm[1].trim();
    }
    if (!data.dateISO) {
      var d = parseDateFa(text);
      if (d) { data.dateISO = d.iso; data.dateLabel = d.label; }
    }
    if (!data.time) {
      var t = extractTime(text);
      if (t) {
        var hour = t.hour;
        if (hour >= 5 && hour < 12) hour += 12;   /* «ساعت ۸» در رستوران شبانه = ۲۰ */
        if (hour >= 18 && (hour < 22 || (hour === 22 && t.minute === 0))) {
          data.time = (hour < 10 ? "0" : "") + hour + ":" +
                      (t.minute < 10 ? "0" : "") + t.minute;
          data.timeLabel = faNum(hour) + ":" +
            String(t.minute).padStart(2, "0").replace(/\d/g, function (x) { return "۰۱۲۳۴۵۶۷۸۹"[x]; });
        } else data.timeError = t.label;
      }
    }
    if (!data.guests) {
      var g = extractGuests(text);
      if (g) data.guests = g;
      else if (/من و (همسرم|دوستم|خانمم|شوهرم)/.test(text)) data.guests = 2;
    }
    if (!data.occasion) {
      ["تولد", "عروسی", "سالگرد", "جشن خانوادگی", "جلسه کاری"].forEach(function (o) {
        if (text.indexOf(normalize(o)) !== -1) data.occasion = o;
      });
    }
    return data;
  }
  function reserveSummaryCard(data, badge) {
    var rows = [["نام", data.name || "—"], ["موبایل", data.phone || "—"],
      ["تاریخ", data.dateLabel || data.dateISO || "—"],
      ["ساعت", data.timeLabel || data.time || "—"],
      ["مهمان", data.guests ? faNum(data.guests) + " نفر" : "—"]];
    if (data.occasion) rows.push(["مناسبت", data.occasion]);
    return { title: "رزرو میز زرّین", badge: badge || "بررسی نهایی", rows: rows };
  }
  function reserveNextQuestion(prefix) {
    var flow = state.flow, data = flow.data;
    for (var i = 0; i < RESERVE_STEPS.length; i++) {
      var step = RESERVE_STEPS[i];
      var filled = step === "date" ? data.dateISO
        : step === "occasion" ? (data.occasion || data.occasionAsked)
        : data[step];
      if (!filled) {
        flow.step = step;
        var q = STEP_QUESTIONS[step];
        return { intent: "reserve-flow", flowStart: true, keepChips: true,
          text: (prefix ? prefix + "\n" : "") +
            "رزرو میز — گام " + faNum(i + 1) + " از " + faNum(RESERVE_STEPS.length) +
            "\n" + q[0] + "\n(هر وقت خواستید «انصراف» بنویسید.)",
          chips: q[1].concat(["انصراف"]) };
      }
    }
    flow.step = "summary";
    return { intent: "reserve-flow", flowStart: true, keepChips: true,
      text: (prefix ? prefix + "\n" : "") +
        "همه‌چیز آماده است؛ لطفاً بررسی کنید و اگر درست است «تأیید رزرو» را بزنید: 🕯️",
      card: reserveSummaryCard(data),
      chips: ["تأیید رزرو", "ویرایش", "انصراف"] };
  }
  function startReserve(text, raw) {
    var data = { name: "", phone: "", dateISO: "", dateLabel: "", time: "",
                 timeLabel: "", guests: state.guests || null,
                 occasion: state.occasion || "", occasionAsked: !!state.occasion };
    extractReserveFields(text, raw, data);
    if (data.guests && data.guests > 20) {
      return { intent: "reserve",
        text: "برای گروه‌های بالای ۲۰ نفر (شما " + faNum(data.guests) + " نفر گفتید) رزرو گروهی و مراسم با هماهنگی ویژه انجام می‌شود؛ از فرم رزرو اقدام کنید یا با پشتیبانی انسانی صحبت کنید.",
        action: ["رفتن به فرم رزرو", CFG.links.reserve],
        chips: ["مراسم و جشن", "صحبت با پشتیبانی انسانی"] };
    }
    state.flow = { type: "reserve", step: "", data: data };
    return reserveNextQuestion("حتماً؛ همین‌جا در چت میزتان را رزرو می‌کنم. 🕯️");
  }
  function confirmReserve() {
    var data = state.flow.data;
    var payload = { name: data.name, phone: data.phone, date: data.dateISO,
                    time: data.time, guests: data.guests,
                    occasion: data.occasion || "" };
    if (CFG.reserveUrl) {
      return { intent: "reserve-flow", keepChips: true,
        text: "در حال ثبت رزرو…",
        submit: { kind: "reserve", url: CFG.reserveUrl, payload: payload,
          success: function (resp) {
            state.lastReservation = { code: resp.code, data: data };
            state.flow = null;
            return { text: "رزرو شما ثبت شد! 🎉 کد رزرو: " + resp.code +
                "\nمنتظرتان هستیم؛ برای لغو تا ۴ ساعت پیش از رزرو خبر دهید.",
              card: reserveSummaryCard(data, "تأیید شد ✓ · " + resp.code),
              actions: resp.confirmation_url
                ? [{ label: "مشاهدهٔ صفحهٔ تأیید رزرو", href: resp.confirmation_url }] : [],
              chips: ["سفارش غذا", "منو و قیمت‌ها", "ساعت کاری"] };
          },
          failure: function (msg) {
            return { text: "ثبت رزرو انجام نشد: " + msg +
                "\nاطلاعات‌تان سر جایش است؛ دوباره «تأیید رزرو» را بزنید یا «ویرایش» کنید.",
              card: reserveSummaryCard(data),
              chips: ["تأیید رزرو", "ویرایش", "انصراف"], keepChips: true };
          } },
        chips: [] };
    }
    /* Static demo: honest local confirmation, nothing is really booked. */
    var code = "ZR-DEMO-" + Math.random().toString(36).slice(2, 6).toUpperCase();
    state.lastReservation = { code: code, data: data, demo: true };
    state.flow = null;
    var saved = storageGet("zarrin-demo-reservations") || [];
    saved.push({ code: code, payload: payload, at: new Date().toISOString() });
    storageSet("zarrin-demo-reservations", saved.slice(-20));
    return { intent: "reserve-flow",
      text: "رزرو نمایشی شما در چت کامل شد! 🎉 کد نمایشی: " + code +
        "\nتوجه: این نسخهٔ ثابت دموی نمایشی است؛ میز واقعی رزرو نشد و اطلاعات فقط در مرورگر شما ذخیره شد.",
      card: reserveSummaryCard(data, "نمایشی · " + code),
      chips: ["سفارش غذا", "منو و قیمت‌ها", "ساعت کاری"] };
  }
  function reserveFlowAnswer(text, raw) {
    var flow = state.flow, data = flow.data;
    if (/(^| )(انصراف|بیخیال|پشیمون|لغو کن)( |$)/.test(text)) {
      state.flow = null;
      return { intent: "reserve-flow",
        text: "رزرو نیمه‌کاره لغو شد؛ هر وقت خواستید دوباره «رزرو میز در چت» را بزنید. 🙏",
        chips: CHIPS.start };
    }
    if (flow.step === "summary") {
      if (/(تایید|ثبت کن|اوکی|حله|باشه|اره|درسته)/.test(text)) return confirmReserve();
      if (/(ویرایش|اصلاح|تغییر)/.test(text)) {
        var fieldMap0 = { "نام": "name", "موبایل": "phone", "تاریخ": "date",
                          "ساعت": "time", "تعداد": "guests", "مهمان": "guests" };
        for (var k0 in fieldMap0) {
          if (text.indexOf(k0) !== -1) {
            var f0 = fieldMap0[k0];
            if (f0 === "date") { data.dateISO = ""; data.dateLabel = ""; }
            else data[f0] = f0 === "guests" ? null : "";
            return reserveNextQuestion("");
          }
        }
        flow.step = "edit";
        return { intent: "reserve-flow", keepChips: true,
          text: "کدام بخش را ویرایش کنم؟",
          chips: ["ویرایش نام", "ویرایش موبایل", "ویرایش تاریخ",
                  "ویرایش ساعت", "ویرایش تعداد مهمان", "انصراف"] };
      }
      return reserveNextQuestion("برای ثبت، «تأیید رزرو» را بزنید.");
    }
    if (flow.step === "edit") {
      var fieldMap = { "نام": "name", "موبایل": "phone", "تاریخ": "date",
                       "ساعت": "time", "تعداد": "guests", "مهمان": "guests" };
      for (var key in fieldMap) {
        if (text.indexOf(key) !== -1) {
          var f = fieldMap[key];
          if (f === "date") { data.dateISO = ""; data.dateLabel = ""; }
          else data[f] = f === "guests" ? null : "";
          return reserveNextQuestion("");
        }
      }
      return { intent: "reserve-flow", keepChips: true,
        text: "کدام بخش؟ نام، موبایل، تاریخ، ساعت یا تعداد مهمان؟",
        chips: ["ویرایش نام", "ویرایش موبایل", "ویرایش تاریخ",
                "ویرایش ساعت", "ویرایش تعداد مهمان", "انصراف"] };
    }
    /* A clear unrelated question mid-flow: answer it, keep the flow. */
    var before = JSON.stringify(data);
    extractReserveFields(text, raw, data);
    if (flow.step === "name" && !data.name) {
      var candidate = String(raw || "").trim()
        .replace(/^(اسمم|نامم|من)\s+/, "").replace(/\s+(هستم|است)$/, "");
      if (/^[\u0600-\u06FFa-zA-Z ]{2,40}$/.test(candidate) &&
          !/(ساعت|منو|قیمت|آدرس|رزرو|سلام)/.test(normalize(candidate)))
        data.name = candidate;
    }
    if (flow.step === "occasion" && /(بدون مناسبت|ندارم|نه|هیچی)/.test(text))
      data.occasionAsked = true;
    if (flow.step === "guests" && !data.guests) {
      var bare = text.match(/^(?:^|\s)(\d{1,2}|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده|یازده|دوازده)(?:\s|$)/);
      if (bare) data.guests = /^\d+$/.test(bare[1]) ? +bare[1] : NUM_WORDS[bare[1]];
    }
    if (data.guests && data.guests > 20) {
      data.guests = null;
      return reserveNextQuestion("رزرو چتی حداکثر برای ۲۰ نفر است؛ برای گروه بزرگ‌تر از فرم رزرو یا پشتیبانی انسانی اقدام کنید.");
    }
    if (data.dateISO) {
      var todayIso = makeDate(new Date()).iso;
      if (data.dateISO < todayIso) {
        data.dateISO = ""; data.dateLabel = "";
        return reserveNextQuestion("این تاریخ گذشته است؛ یک روز آینده انتخاب کنید:");
      }
    }
    if (data.timeError && !data.time) {
      var te = data.timeError; delete data.timeError;
      return reserveNextQuestion("ساعت " + te + " خارج از ساعت کاری زرّین (۱۸ تا ۲۳، آخرین رزرو ۲۲:۰۰) است.");
    }
    if (JSON.stringify(data) === before) {
      var scored = scoreIntents(text);
      if (scored[0] && scored[0].score >= 4 &&
          ["reserve", "cancel"].indexOf(scored[0].intent[0]) === -1) {
        var other = scored[0].intent[2](text);
        other.intent = scored[0].intent[0];
        other.text += "\n———\nرزرو شما نیمه‌کاره است؛ برای ادامه پاسخ پرسش بالا را بدهید یا «انصراف» بنویسید.";
        var cont = reserveNextQuestion("");
        other.chips = cont.chips; other.keepChips = true;
        return other;
      }
      var hints = { name: "نام را متوجه نشدم؛ نام و نام خانوادگی را بنویسید:",
        phone: "شمارهٔ موبایل معتبر نیست؛ ۱۱ رقم با ۰۹ بنویسید (مثل ۰۹۱۲۳۴۵۶۷۸۹):",
        date: "تاریخ را متوجه نشدم؛ مثلاً «فردا»، «پنجشنبه» یا «۱۲ دی» بنویسید:",
        time: "ساعت را متوجه نشدم؛ مثلاً «ساعت ۸ شب» یا «۲۰:۳۰» بنویسید:",
        guests: "تعداد مهمان را متوجه نشدم؛ مثلاً «۴ نفر» بنویسید:",
        occasion: "مناسبت را انتخاب کنید یا «بدون مناسبت» را بزنید:" };
      return reserveNextQuestion(hints[flow.step] || "");
    }
    return reserveNextQuestion("");
  }

  /* ---------- In-chat food ordering ---------- */
  function cartTotals() {
    var subtotal = state.cart.reduce(function (a, i) { return a + i.price * i.qty; }, 0);
    var service = Math.round(subtotal * 0.10);
    return { subtotal: subtotal, service: service, total: subtotal + service };
  }
  function cartCard(badge) {
    var t = cartTotals();
    var rows = state.cart.map(function (i) {
      return [i.name + " × " + faNum(i.qty), money(i.price * i.qty)];
    });
    rows.push(["جمع اقلام", money(t.subtotal)]);
    rows.push(["هزینهٔ خدمات (٪۱۰ نمایشی)", money(t.service)]);
    rows.push(["قابل پرداخت", money(t.total)]);
    return { title: "سبد سفارش زرّین", badge: badge || faNum(state.cart.length) + " قلم",
             rows: rows };
  }
  function exampleDish() {
    var mains = byCat("غذای اصلی");
    return (mains[0] || dishes[0] || { name: "غذای اصلی" }).name;
  }
  function cartReply(prefix) {
    if (!state.cart.length)
      return { intent: "order", keepChips: true,
        text: (prefix ? prefix + "\n" : "") +
          "سبدتان خالی است. چه غذایی میل دارید؟ نام غذا را بنویسید؛ مثلاً «دو تا " + exampleDish() + " می‌خواهم».",
        chips: CHIPS.orderCats };
    return { intent: "order", keepChips: true,
      text: (prefix ? prefix + "\n" : "") +
        "سبد سفارش شما: 🧺\nغذا اضافه کنید، یا «تأیید سفارش» را بزنید.",
      card: cartCard(), chips: CHIPS.cart };
  }
  function addToCart(items) {
    var added = [];
    items.forEach(function (it) {
      var existing = state.cart.filter(function (c) { return c.name === it.dish.name; })[0];
      if (existing) existing.qty = Math.min(20, existing.qty + it.qty);
      else state.cart.push({ name: it.dish.name, price: it.dish.price, qty: it.qty });
      state.lastDish = it.dish;
      added.push(it.dish.name + " × " + faNum(it.qty));
    });
    return added;
  }
  function confirmOrder() {
    if (!state.cart.length) return cartReply("");
    var t = cartTotals(), items = state.cart.slice();
    var payload = { items: items.map(function (i) {
      return { name: i.name, qty: i.qty, price: i.price }; }) };
    if (CFG.orderUrl) {
      return { intent: "order", keepChips: true, text: "در حال ثبت سفارش…",
        submit: { kind: "order", url: CFG.orderUrl, payload: payload,
          success: function (resp) {
            state.lastOrder = { code: resp.code, total: resp.total };
            state.cart = []; state.stage = "";
            return { text: "سفارش شما ثبت شد! 🎉 کد سفارش: " + resp.code +
                "\nمبلغ قابل پرداخت: " + money(resp.total) +
                " (پرداخت سر میز؛ این سایت دموی نمایشی است.)",
              card: { title: "سفارش زرّین", badge: "ثبت شد ✓ · " + resp.code,
                rows: items.map(function (i) {
                  return [i.name + " × " + faNum(i.qty), money(i.price * i.qty)]; })
                  .concat([["قابل پرداخت", money(resp.total)]]) },
              chips: ["رزرو میز در چت", "منو و قیمت‌ها", "ساعت کاری"] };
          },
          failure: function (msg) {
            return { text: "ثبت سفارش انجام نشد: " + msg +
                "\nسبدتان سر جایش است؛ دوباره «تأیید سفارش» را بزنید.",
              card: cartCard(), chips: CHIPS.cart, keepChips: true };
          } },
        chips: [] };
    }
    var code = "ZR-ORD-DEMO-" + Math.random().toString(36).slice(2, 6).toUpperCase();
    state.lastOrder = { code: code, total: t.total, demo: true };
    var saved = storageGet("zarrin-demo-orders") || [];
    saved.push({ code: code, items: payload.items, total: t.total,
                 at: new Date().toISOString() });
    storageSet("zarrin-demo-orders", saved.slice(-20));
    var card = cartCard("نمایشی · " + code);
    state.cart = []; state.stage = "";
    return { intent: "order",
      text: "سفارش نمایشی شما کامل شد! 🎉 کد نمایشی: " + code +
        "\nمبلغ: " + money(t.total) +
        "\nتوجه: این نسخهٔ ثابت دموی نمایشی است؛ سفارش واقعی ثبت نشد و فقط در مرورگر شما ذخیره شد.",
      card: card, chips: ["رزرو میز در چت", "منو و قیمت‌ها", "ساعت کاری"] };
  }
  function orderAnswer(text) {
    state.stage = "order";
    if (/(تایید سفارش|ثبت سفارش|ثبتش کن|همینا|همین ها)/.test(text) &&
        !findAllDishes(text).length)
      return confirmOrder();
    if (/خالی کردن سبد|سبد رو خالی|همه رو حذف/.test(text)) {
      state.cart = []; return cartReply("سبد خالی شد.");
    }
    if (/حذف آخرین/.test(text)) {
      var removed = state.cart.pop();
      return cartReply(removed ? "«" + removed.name + "» از سبد حذف شد." : "");
    }
    if (/حذف/.test(text)) {
      var target = findDish(text);
      if (target) {
        state.cart = state.cart.filter(function (c) { return c.name !== target.name; });
        return cartReply("«" + target.name + "» از سبد حذف شد.");
      }
    }
    if (/(سبدم|سبد سفارش|سبد چیه)/.test(text)) return cartReply("");
    if (/افزودن غذای دیگر|غذای دیگر|یه چیز دیگه|یک چیز دیگر/.test(text))
      return { intent: "order", keepChips: true,
        text: "از کدام دسته؟ یا مستقیم نام غذا را بنویسید (مثلاً «باقلوای پسته‌ای»).",
        chips: CHIPS.orderCats };
    var items = findAllDishes(text);
    if (items.length) {
      var added = addToCart(items);
      return cartReply("اضافه شد: " + added.join("، ") + " ✅");
    }
    return cartReply(state.cart.length ? "" :
      "سفارش غذا همین‌جا در چت انجام می‌شود 🍽️" +
      (state.prefs.veg ? "\nچون غذای گیاهی می‌خورید، گزینه‌های گیاهی را پیشنهاد می‌دهم." : ""));
  }
  function logReportAnswer() {
    var un = unansweredLog();
    var lines = ["گزارش پرسش‌های پشتیبانی زرّین",
      "کل پرسش‌ها: " + faNum(state.log.length),
      "بی‌پاسخ: " + faNum(un.length)];
    un.slice(-5).forEach(function (e) { lines.push("• بی‌پاسخ: " + e.q); });
    var report = lines.join("\n");
    return { intent: "logreport",
      text: report + "\n" + (CFG.logUrl
        ? "در این نسخهٔ جنگو، پرسش‌ها و بی‌پاسخ‌ها روی سرور هم ثبت می‌شوند (پنل مدیریت ← گزارش چت)."
        : "در نسخهٔ ثابت، این گزارش در مرورگر شما (localStorage) نگه داشته می‌شود."),
      card: { title: "گزارش پرسش‌ها", badge: faNum(un.length) + " بی‌پاسخ",
        rows: [["کل پرسش‌ها", faNum(state.log.length)],
               ["پاسخ‌داده‌شده", faNum(state.log.length - un.length)],
               ["بی‌پاسخ", faNum(un.length)]] },
      actions: [{ label: "کپی گزارش", copy: report }],
      chips: CHIPS.start };
  }

  function handoffSummary() {
    var topics = state.askedIntents.map(function (id) {
      return INTENT_LABELS[id] ? INTENT_LABELS[id][0] : id;
    }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    var lines = ["خلاصهٔ گفت‌وگو با پشتیبانی زرّین"];
    if (topics.length) lines.push("موضوع‌ها: " + topics.join("، "));
    if (state.lastDish) lines.push("آخرین غذا: " + state.lastDish.name +
      " (" + money(state.lastDish.price) + ")");
    if (state.guests) lines.push("تعداد مهمان: " + faNum(state.guests) + " نفر");
    if (state.occasion) lines.push("مناسبت: " + state.occasion);
    var prefs = prefsSummary();
    if (prefs) lines.push("سلیقه: " + prefs);
    if (state.cart.length) lines.push("سبد سفارش: " + state.cart.map(function (i) {
      return i.name + " × " + faNum(i.qty); }).join("، ") +
      " — جمع " + money(cartTotals().total));
    if (state.flow && state.flow.type === "reserve")
      lines.push("رزرو نیمه‌کاره: " + JSON.stringify(state.flow.data));
    if (state.lastReservation)
      lines.push("آخرین رزرو: " + state.lastReservation.code +
        (state.lastReservation.demo ? " (نمایشی)" : ""));
    if (state.lastOrder)
      lines.push("آخرین سفارش: " + state.lastOrder.code + " — " +
        money(state.lastOrder.total) + (state.lastOrder.demo ? " (نمایشی)" : ""));
    var un = unansweredLog();
    if (un.length) lines.push("پرسش‌های بی‌پاسخ: " + faNum(un.length) +
      " (آخرین: " + un[un.length - 1].q + ")");
    if (state.lastUserText) lines.push("آخرین پرسش: " + state.lastUserText);
    return lines.join("\n");
  }
  function handoffAnswer() {
    var summary = handoffSummary();
    return { text: "حتماً؛ شما را به پشتیبانی انسانی وصل می‌کنم. 🙋\n" +
        "تلفن زرّین: " + CFG.phone + (CFG.email ? " · ایمیل: " + CFG.email : "") +
        " (" + CFG.hours + ")\n" +
        "خلاصهٔ گفت‌وگوی‌مان آماده است؛ با دکمهٔ زیر کپی کنید و برای اپراتور بفرستید تا دوباره توضیح ندهید.",
      card: { title: "خلاصه برای اپراتور انسانی", badge: "تحویل به انسان",
              rows: summary.split("\n").slice(1).map(function (l) {
                var i = l.indexOf(":"); return i > -1 ? [l.slice(0, i), l.slice(i + 1).trim()] : [l, ""];
              }) },
      actions: [{ label: "کپی خلاصهٔ گفت‌وگو", copy: summary },
                { label: "رفتن به فرم رزرو", href: CFG.links.reserve }],
      chips: ["رزرو میز در چت", "ساعت کاری"] };
  }

  var MENU_FAMILY = ["menu", "prices", "chef", "vegetarian", "spicy", "starters",
    "mains", "desserts", "drinks", "cheapest", "priciest", "allergy", "budget"];
  function scoreIntents(text) {
    var tokens = text.split(" "), compactQ = text.replace(/\s+/g, "");
    return INTENTS.map(function (intent) {
      var score = 0;
      intent[1].forEach(function (kw) {
        var nk = normalize(kw[0]);
        if (!nk) return;
        if (text.indexOf(nk) !== -1) score += kw[1];
        else if (nk.indexOf(" ") > -1 && compactQ.indexOf(nk.replace(/\s+/g, "")) > -1)
          score += kw[1] * 0.8;              /* پیشغذا / ساعتکاری بدون فاصله */
        else if (nk.indexOf(" ") === -1 && fuzzyHas(tokens, nk))
          score += Math.min(kw[1] * 0.7, 3); /* غلط تایپی: رزروو، منوی؟ */
      });
      return { intent: intent, score: score };
    }).sort(function (a, b) { return b.score - a.score; });
  }
  function remember(id) {
    state.lastIntent = id;
    if (id && state.askedIntents.indexOf(id) === -1) state.askedIntents.push(id);
  }
  function dishAnswer(dish) {
    state.lastDish = dish;
    return { intent: "dish",
      text: dish.name + " در دستهٔ «" + dish.cat + "» است و قیمت نمایشی آن " +
        money(dish.price) + " است" + (dish.tag ? " (" + dish.tag + ")" : "") + ".",
      card: { title: dish.name, badge: dish.tag || dish.cat,
              rows: [["دسته", dish.cat], ["قیمت", money(dish.price)]] },
      action: ["دیدن منو", CFG.links.menu],
      actions: [{ label: "رزرو میز", href: CFG.links.reserve },
                { label: "کپی نام غذا", copy: dish.name }],
      chips: ["پیشنهاد سرآشپز", "غذاهای گیاهی", "رزرو میز در چت"] };
  }
  function singleAnswer(text, raw) {
    /* Follow-up about the last dish: «قیمتش چنده؟» */
    if (state.lastDish && /(قیمتش|چنده|چقدره|اون|این یکی)/.test(text) &&
        text.length < 24 && !findDish(text) &&
        scoreIntents(text)[0].score < 3)
      return dishAnswer(state.lastDish);
    /* Cheaper / similar follow-up on the remembered dish. */
    if (state.lastDish && /(ارزان تر|ارزون تر|ارزانتر|مشابه|دیگه چی)/.test(text)) {
      var cur = state.lastDish;
      var alts = dishes.filter(function (d) {
        return d.price < cur.price && d.name !== cur.name;
      }).sort(function (a, b) { return b.price - a.price; }).slice(0, 3);
      if (alts.length) {
        state.lastDish = alts[0];
        return { intent: "cheaper",
          text: "ارزان‌تر از «" + cur.name + "» این‌ها را داریم: 💡\n" + listDishes(alts, 3),
          card: dishCard("گزینه‌های ارزان‌تر", alts), chips: CHIPS.menu };
      }
    }
    /* Ordering: stage-aware dish mentions + explicit order phrasing. */
    if (state.stage === "order" &&
        (findAllDishes(text).length || /(تایید سفارش|حذف|سبد|افزودن)/.test(text)))
      return orderAnswer(text);
    var orderItems = findAllDishes(text);
    if (orderItems.length &&
        (/(می خواهم|میخوام|بده|بیار|سفارش|لطفا|می خورم|اضافه کن)/.test(text) ||
         /(^|\s)(\d+|یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه|ده)\s*(تا|عدد|پرس)(\s|$)/.test(text)) &&
        !/(قیمت|چنده|چقدر)/.test(text))
      return orderAnswer(text);
    /* Guests / time follow-ups lean on the reservation context. */
    var guests = extractGuests(text), time = extractTime(text);
    if ((guests || time) && text.split(" ").length <= 6 &&
        !/(تولد|عروسی|مراسم|جشن)/.test(text)) {
      var reserve = INTENTS.filter(function (i) { return i[0] === "reserve"; })[0];
      var rr = reserve[2](text); rr.intent = "reserve"; return rr;
    }
    /* Budget phrasing: «تا ۵۰۰ هزار چی داری؟» */
    if (parseAmountFa(text) && /(تا|زیر|حداکثر|سقف)/.test(text) &&
        /(چی|چه|پیشنهاد|داری|دارید|بخورم)/.test(text)) {
      var b = INTENTS.filter(function (i) { return i[0] === "budget"; })[0];
      var br = b[2](text); br.intent = "budget"; return br;
    }
    var dish = findDish(text);
    var asksPrice = /(قیمت|چنده|چقدر|هزینه)/.test(text);
    if (dish && (asksPrice || text.split(" ").length <= 4)) return dishAnswer(dish);

    var scored = scoreIntents(text), best = scored[0], second = scored[1];
    if (best && best.score >= 3) {
      var social = ["greeting", "thanks", "bye"];
      if (second && second.score >= 3 && second.score >= best.score * 0.75 &&
          text.split(" ").length <= 6 &&
          social.indexOf(best.intent[0]) === -1 &&
          social.indexOf(second.intent[0]) === -1 &&
          !(MENU_FAMILY.indexOf(best.intent[0]) > -1 &&
            MENU_FAMILY.indexOf(second.intent[0]) > -1) &&
          INTENT_LABELS[best.intent[0]] && INTENT_LABELS[second.intent[0]]) {
        return { intent: "clarify", clarify: true,
          text: "برای اینکه دقیق جواب بدهم: منظورتان «" + INTENT_LABELS[best.intent[0]][0] +
                "» است یا «" + INTENT_LABELS[second.intent[0]][0] + "»؟ 🤔",
          chips: [INTENT_LABELS[best.intent[0]][1], INTENT_LABELS[second.intent[0]][1]] };
      }
      if (dish) state.lastDish = dish;
      var r = best.intent[2](text, raw);
      if (!r.intent) r.intent = best.intent[0];
      return r;
    }
    if (dish) return dishAnswer(dish);
    return null;
  }
  function fallbackAnswer() {
    state.fallbackCount++;
    return { intent: "fallback", answered: false,
      text: state.fallbackCount >= 3
        ? "برای این مورد پاسخ آماده‌ای ندارم؛ اگر مایل باشید خلاصهٔ گفت‌وگو را برای پشتیبانی انسانی آماده می‌کنم:"
        : "این را دقیق متوجه نشدم 🙏 من دربارهٔ منو و قیمت‌ها، رزرو میز، ساعت کاری، نشانی و تماس، مراسم و جشن، ارسال و غذاهای گیاهی پاسخ می‌دهم.\nیکی از گزینه‌های زیر را انتخاب کنید یا پرسش را ساده‌تر بنویسید.",
      chips: state.fallbackCount >= 3
        ? ["صحبت با پشتیبانی انسانی"].concat(CHIPS.fallback) : CHIPS.fallback };
  }
  function answer(rawText) {
    var raw = String(rawText == null ? "" : rawText), note = "";
    if (raw.length > 1200) {
      note = "پیام‌تان طولانی بود؛ بخش اولش را بررسی کردم. اگر جواب کامل نبود، پرسش را کوتاه‌تر بپرسید. 📝\n";
      raw = raw.slice(0, 1200);
    }
    var text0 = normalize(raw);
    if (!text0) {
      if (/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(raw))
        return finishAnswer(raw, { intent: "emoji",
          text: /😡|😠|👎/.test(raw)
            ? "متأسفم که تجربه‌تان خوب نبوده 🙏 موضوع را بنویسید (مثلاً رزرو یا منو) تا سریع راهنمایی کنم؛ یا «پشتیبانی انسانی» را بزنید."
            : "😊 ممنون! دربارهٔ منو، رزرو میز یا ساعت کاری پرسشی دارید؟ بنویسید یا یکی از گزینه‌ها را انتخاب کنید.",
          chips: CHIPS.start });
      return finishAnswer(raw, { intent: "empty", answered: false,
        text: "پرسش‌تان را بنویسید؛ مثلاً «ساعت کاری چنده؟» یا «رزرو میز می‌خواهم».",
        chips: CHIPS.start });
    }
    state.lastUserText = raw.trim();
    var text = expandSynonyms(text0);
    var newPrefs = detectPrefs(text);

    /* Active reservation flow consumes the message first. */
    if (state.flow && state.flow.type === "reserve")
      return finishAnswer(raw, withNote(reserveFlowAnswer(text, raw), note));

    /* A single ordering sentence («دو تا چلوکباب و یک دوغ می‌خواهم»)
       must not be clause-split on «و». */
    if (!/[؟?؛;]/.test(raw) && findAllDishes(text).length &&
        /(سفارش|می خواهم|میخوام|اضافه کن)/.test(text)) {
      var orderRes = singleAnswer(text, raw);
      if (orderRes) {
        remember(orderRes.intent); state.fallbackCount = 0;
        return finishAnswer(raw, withNote(orderRes, note));
      }
    }
    /* Multi-question: split by ؟ ؛ and markers, answer part by part. */
    var rawClauses = raw.split(/[؟?؛;\n]+/).map(function (c) { return c.trim(); })
      .filter(function (c) { return normalize(c).split(" ").length >= 2; });
    var clauses = [];
    rawClauses.forEach(function (c) {
      expandSynonyms(normalize(c))
        .split(/\s+(?:راستی|ضمنا|یه سوال دیگه|یک سوال دیگر|همچنین|و هم)\s+/)
        .forEach(function (part) {
          if (part.trim().split(" ").length >= 2)
            clauses.push({ text: part.trim(), raw: c });
        });
    });
    if (clauses.length < 2) {
      var andParts = text.split(/\s+و\s+/).filter(function (c) {
        return c.trim().split(" ").length >= 2;
      });
      if (andParts.length >= 2)
        clauses = andParts.map(function (c) { return { text: c.trim(), raw: raw }; });
    }
    if (clauses.length >= 2) {
      var parts = [], seen = {};
      clauses.forEach(function (c) {
        var r = singleAnswer(c.text, c.raw);
        if (r && !r.clarify && !seen[r.intent]) { seen[r.intent] = true; parts.push(r); }
      });
      var substantive = parts.filter(function (r) {
        return ["greeting", "thanks", "bye", "ack"].indexOf(r.intent) === -1;
      });
      if (substantive.length >= 2 || (substantive.length === 1 && parts.length >= 2 &&
          substantive[0].flowStart)) {
        parts = substantive.slice(0, 4);
        state.fallbackCount = 0;
        parts.forEach(function (r) { remember(r.intent); });
        var actions = [], chips = [], flowPart = null;
        parts.forEach(function (r) {
          if (r.flowStart || r.keepChips) flowPart = r;
          var acts = (r.actions || []).concat(r.action ? [{ label: r.action[0], href: r.action[1] }] : []);
          acts.forEach(function (a) {
            if (!actions.some(function (x) { return x.label === a.label; })) actions.push(a);
          });
          (r.chips || []).forEach(function (c) { if (chips.indexOf(c) === -1) chips.push(c); });
        });
        var cardPart = parts.filter(function (r) { return r.card; })[0];
        return finishAnswer(raw, {
          intent: parts.map(function (r) { return r.intent; }).join("+"),
          text: note + parts.map(function (r, i) {
            return faNum(i + 1) + ") " + r.text; }).join("\n———\n"),
          card: cardPart && cardPart.card, actions: actions.slice(0, 4),
          submit: flowPart && flowPart.submit,
          keepChips: !!(flowPart && flowPart.keepChips),
          chips: flowPart && flowPart.keepChips ? flowPart.chips
            : (chips.length ? chips.slice(0, 6) : CHIPS.start) });
      }
    }
    var res = singleAnswer(text, raw);
    if (!res) {
      if (newPrefs.length)
        return finishAnswer(raw, { intent: "prefs",
          text: note + "یادم سپردم: " + newPrefs.join("، ") + " 📌\n" +
            "از این به بعد پیشنهادها را با سلیقه‌تان هماهنگ می‌کنم. منو را ببینید یا همین‌جا سفارش بدهید.",
          chips: ["پیشنهاد سرآشپز", "منو و قیمت‌ها", "سفارش غذا", "رزرو میز در چت"] });
      if (/^[a-z0-9 ]+$/.test(text) && text.replace(/\s/g, "").length >= 8 &&
          !/[aeiou]/.test(text.replace(/\s/g, "")))
        return finishAnswer(raw, { intent: "gibberish", answered: false,
          text: note + "این پیام را متوجه نشدم 🙏 اگر پرسش‌تان فارسی است همان را بنویسید؛ مثلاً «ساعت کاری چنده؟» یا یکی از گزینه‌های زیر را انتخاب کنید.",
          chips: CHIPS.fallback });
      var fb = fallbackAnswer();
      if (note) fb.text = note + fb.text;
      return finishAnswer(raw, fb);
    }
    if (!res.clarify) { remember(res.intent); state.fallbackCount = 0; }
    if (newPrefs.length && res.intent !== "prefs" && !res.flowStart)
      res.text += "\n📌 یادم سپردم: " + newPrefs.join("، ");
    return finishAnswer(raw, withNote(res, note));
  }
  function withNote(res, note) {
    if (note && res.text.indexOf(note) !== 0) res.text = note + res.text;
    return res;
  }
  function finishAnswer(raw, res) {
    res.logEntry = recordLog(raw, res.intent, res.answered !== false);
    return res;
  }

  /* ---------- Widget wiring ---------- */
  function init() {
    var fab = document.getElementById("zarrinChatBtn");
    var panel = document.getElementById("zarrinChatPanel");
    if (!fab || !panel) return;
    var log = document.getElementById("zarrinChatLog");
    var chipsEl = document.getElementById("zarrinChatChips");
    var form = document.getElementById("zarrinChatForm");
    var input = document.getElementById("zarrinChatInput");
    var closeBtn = document.getElementById("zarrinChatClose");
    var rootEl = document.querySelector(".zc-root");
    var statusEl = panel.querySelector(".zc-head p");
    var statusOrig = statusEl ? statusEl.textContent : "";
    var feedbackUrl = CFG.feedbackUrl ||
      (rootEl && rootEl.getAttribute("data-feedback-url")) || "";
    ["reserve", "order", "log"].forEach(function (kind) {
      var url = CFG[kind + "Url"] ||
        (rootEl && rootEl.getAttribute("data-" + kind + "-url")) || "";
      CFG[kind + "Url"] = url;
    });
    var themeBtn = document.getElementById("zarrinChatTheme");
    function applyTheme(theme, save) {
      document.documentElement.setAttribute("data-theme", theme);
      if (themeBtn) {
        themeBtn.textContent = theme === "light" ? "🌙" : "☀️";
        themeBtn.setAttribute("aria-label",
          theme === "light" ? "حالت تیره" : "حالت روشن");
        themeBtn.setAttribute("aria-pressed", theme === "light" ? "true" : "false");
      }
      if (save) { try { localStorage.setItem("zarrin-theme", theme); } catch (e) {} }
    }
    var savedTheme = null;
    try { savedTheme = localStorage.getItem("zarrin-theme"); } catch (e) {}
    applyTheme(savedTheme === "light" ? "light" : "dark", false);
    if (themeBtn) themeBtn.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "light"
        ? "dark" : "light";
      applyTheme(next, true);
    });
    window.addEventListener("storage", function (e) {
      if (e.key === "zarrin-theme")
        applyTheme(e.newValue === "light" ? "light" : "dark", false);
    });
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var queue = Promise.resolve();
    function setStatus(text) { if (statusEl) statusEl.textContent = text; }
    function timeNow() {
      try { return new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }); }
      catch (e) { return ""; }
    }
    function copyText(text, btn) {
      var done = function () { if (btn) btn.textContent = "کپی شد ✓"; };
      if (navigator.clipboard && navigator.clipboard.writeText)
        navigator.clipboard.writeText(text).then(done, done);
      else {
        try {
          var ta = document.createElement("textarea");
          ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
          document.body.appendChild(ta); ta.select();
          document.execCommand("copy"); ta.remove();
        } catch (e) { /* clipboard unavailable */ }
        done();
      }
    }
    function renderCard(card) {
      var box = document.createElement("span"); box.className = "zc-card";
      var head = document.createElement("span"); head.className = "zc-card-head";
      var title = document.createElement("b"); title.textContent = card.title;
      head.appendChild(title);
      if (card.badge) {
        var badge = document.createElement("i"); badge.textContent = card.badge;
        head.appendChild(badge);
      }
      box.appendChild(head);
      (card.rows || []).forEach(function (row) {
        var line = document.createElement("span"); line.className = "zc-card-row";
        var k = document.createElement("span"); k.textContent = row[0];
        var v = document.createElement("b"); v.textContent = row[1];
        line.appendChild(k); line.appendChild(v); box.appendChild(line);
      });
      return box;
    }

    function scrollLog() {
      try {
        log.scrollTo({ top: log.scrollHeight,
                       behavior: reduced ? "auto" : "smooth" });
      } catch (e) { log.scrollTop = log.scrollHeight; }
    }
    function addMsg(text, who, action, card, actions) {
      var div = document.createElement("div");
      div.className = "zc-msg " + who;
      div.appendChild(document.createTextNode(text));
      if (card) div.appendChild(renderCard(card));
      var acts = (actions || []).concat(
        action ? [{ label: action[0], href: action[1] }] : []);
      if (acts.length) {
        var box = document.createElement("span"); box.className = "zc-actions";
        acts.forEach(function (a) {
          if (a.copy) {
            var b = document.createElement("button");
            b.type = "button"; b.className = "zc-action"; b.textContent = a.label;
            b.addEventListener("click", function () { copyText(a.copy, b); });
            box.appendChild(b);
          } else {
            var link = document.createElement("a");
            link.className = "zc-action"; link.href = a.href; link.textContent = a.label;
            box.appendChild(link);
          }
        });
        div.appendChild(box);
      }
      var meta = document.createElement("span");
      meta.className = "zc-meta";
      meta.textContent = timeNow() + (who === "user" ? " · ✓ ارسال شد" : "");
      div.appendChild(meta);
      log.appendChild(div); scrollLog();
      return div;
    }
    function renderChips(chips, keepChips) {
      chipsEl.innerHTML = "";
      var items = (chips || []).slice();
      if (!keepChips) {
        var fresh = items.filter(function (c) {
          return state.askedQuestions.indexOf(normalize(c)) === -1;
        });
        if (fresh.length >= 2) items = fresh;
        if ((state.fallbackCount > 0 || state.turnCount >= 4) &&
            items.indexOf("صحبت با پشتیبانی انسانی") === -1)
          items = items.slice(0, 6).concat(["صحبت با پشتیبانی انسانی"]);
      }
      items.slice(0, 7).forEach(function (label, i) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "zc-chip"; b.textContent = label;
        if (!reduced) b.style.animationDelay = (i * 45) + "ms";
        b.addEventListener("click", function () { send(label); });
        chipsEl.appendChild(b);
      });
    }
    function showRating() {
      if (state.ratingShown) return;
      state.ratingShown = true;
      var row = document.createElement("div");
      row.className = "zc-rating";
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", "امتیاز رضایت از پشتیبانی");
      var label = document.createElement("span");
      label.textContent = "پاسخ‌ها چقدر کمک‌تان کرد؟";
      row.appendChild(label);
      [1, 2, 3, 4, 5].forEach(function (n) {
        var b = document.createElement("button");
        b.type = "button"; b.textContent = "★";
        b.setAttribute("aria-label", "امتیاز " + n.toLocaleString("fa-IR") + " از ۵");
        b.addEventListener("click", function () { submitRating(n, row); });
        row.appendChild(b);
      });
      log.appendChild(row); scrollLog();
    }
    function submitRating(n, row) {
      try {
        localStorage.setItem("zarrin-support-rating",
          JSON.stringify({ rating: n, intent: state.lastIntent, at: new Date().toISOString() }));
      } catch (e) { /* private mode */ }
      if (feedbackUrl && window.fetch) {
        var tokenEl = panel.querySelector("[name=csrfmiddlewaretoken]");
        fetch(feedbackUrl, {
          method: "POST", credentials: "same-origin",
          headers: { "Content-Type": "application/json",
                     "X-CSRFToken": tokenEl ? tokenEl.value : "" },
          body: JSON.stringify({ rating: n, intent: state.lastIntent || "" })
        }).catch(function () { /* rating already kept locally */ });
      }
      row.innerHTML = "";
      var thanks = document.createElement("span");
      thanks.textContent = n >= 4 ? "ممنون از امتیازتان! 🌹"
        : "ممنون که گفتید؛ برای جبران، پشتیبانی انسانی در خدمتم. 🙏";
      row.appendChild(thanks);
      if (n <= 2) renderChips(["صحبت با پشتیبانی انسانی", "رزرو میز در چت", "تماس با رستوران"]);
      scrollLog();
    }
    function csrfToken() {
      var tokenEl = panel.querySelector("[name=csrfmiddlewaretoken]");
      return tokenEl ? tokenEl.value : "";
    }
    function postLog(reply) {
      if (!CFG.logUrl || !window.fetch || !reply.logEntry) return;
      fetch(CFG.logUrl, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken() },
        body: JSON.stringify({ question: reply.logEntry.q,
          intent: reply.logEntry.intent, answered: reply.logEntry.answered })
      }).catch(function () { /* local log already kept */ });
    }
    function submitToServer(submit) {
      return fetch(submit.url, {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken() },
        body: JSON.stringify(submit.payload)
      }).then(function (resp) {
        return resp.json().catch(function () { return {}; }).then(function (data) {
          if (resp.ok && data.ok) return submit.success(data);
          return submit.failure(data.error || "خطای سرور (" + resp.status + ")");
        });
      }).catch(function () {
        return submit.failure("اتصال به سرور برقرار نشد");
      });
    }
    function send(text) {
      var clean = String(text || "").trim();
      if (!clean) { input.focus(); setStatus("پرسش‌تان را بنویسید…"); return; }
      state.askedQuestions.push(normalize(clean));
      var userMsg = addMsg(clean, "user");
      queue = queue.then(function () {
        return new Promise(function (resolve) {
          setStatus("در حال نوشتن…");
          var meta = userMsg.querySelector(".zc-meta");
          if (meta) meta.textContent = timeNow() + " · ✓✓ دیده شد";
          var typing = document.createElement("div");
          typing.className = "zc-msg bot zc-typing";
          typing.setAttribute("role", "status");
          typing.setAttribute("aria-label", "پشتیبانی در حال نوشتن است");
          typing.innerHTML = "<span></span><span></span><span></span>";
          log.appendChild(typing); scrollLog();
          setTimeout(function () {
            typing.remove();
            var reply = answer(clean);
            state.turnCount++;
            postLog(reply);
            var done = function (finalReply) {
              addMsg(finalReply.text, "bot", finalReply.action,
                     finalReply.card, finalReply.actions);
              renderChips(finalReply.chips || CHIPS.start, finalReply.keepChips);
              setStatus(statusOrig);
              if (!state.flow && state.stage !== "order" &&
                  (state.turnCount >= 3 || reply.intent === "bye" || reply.intent === "thanks"))
                setTimeout(showRating, reduced ? 0 : 500);
              resolve();
            };
            if (reply.submit && window.fetch) {
              var pending = addMsg(reply.text, "bot");
              submitToServer(reply.submit).then(function (result) {
                pending.remove();
                done(result);
              });
            } else done(reply);
          }, reduced ? 60 : 650 + Math.random() * 350);
        });
      });
    }
    function open() {
      panel.hidden = false;
      panel.classList.remove("zc-closing");
      fab.setAttribute("aria-expanded", "true");
      if (!state.greeted) {
        state.greeted = true;
        addMsg("سلام، به زرّین خوش آمدید 🕯️\nمن دستیار قانون‌محور زرّین هستم (بدون هوش مصنوعی). رزرو میز و سفارش غذا را همین‌جا در چت انجام می‌دهم؛ دربارهٔ منو، قیمت‌ها، ساعت کاری یا مراسم هم بپرسید.", "bot");
        renderChips(CHIPS.start);
      }
      input.focus();
    }
    function close() {
      fab.setAttribute("aria-expanded", "false");
      if (reduced) { panel.hidden = true; }
      else {
        panel.classList.add("zc-closing");
        setTimeout(function () {
          panel.hidden = true; panel.classList.remove("zc-closing");
        }, 220);
      }
      fab.focus();
    }
    fab.addEventListener("click", function () { panel.hidden ? open() : close(); });
    closeBtn.addEventListener("click", close);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.hidden) close();
      if (e.key === "Tab" && !panel.hidden) {
        var focusables = Array.prototype.filter.call(
          panel.querySelectorAll("button, a[href], input"),
          function (el) { return !el.disabled && el.offsetParent !== null; });
        if (!focusables.length) return;
        var first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      send(input.value);
      input.value = "";
      input.focus();
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { normalize: normalize, answer: answer, state: state,
                       expandSynonyms: expandSynonyms, parseDateFa: parseDateFa,
                       extractTime: extractTime, findAllDishes: findAllDishes,
                       cartTotals: cartTotals, CFG: CFG };
  }
})();
