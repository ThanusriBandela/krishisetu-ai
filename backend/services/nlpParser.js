// Rule-based extraction of crop / operation / acres / date from what a farmer said or typed.
// Used on its own, and as the fallback when no LLM key is configured (see routes/nlp.js).
// Speech engines usually return numbers as digits, so digits work in every language;
// number *words* are only understood for English and Hindi.

const DIGIT_BASES = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];

export function normalizeDigits(s) {
  return [...s]
    .map((ch) => {
      const c = ch.codePointAt(0);
      for (const b of DIGIT_BASES) if (c >= b && c <= b + 9) return String(c - b);
      return ch;
    })
    .join("");
}

const CROP_WORDS = {
  Paddy: ["paddy", "rice", "dhan", "dhaan", "chawal", "धान", "चावल", "भात", "ਝੋਨਾ", "ਝੋਨੇ", "వరి", "ధాన్యం", "ধান", "ડાંગર", "நெல்", "ಭತ್ತ", "നെല്ല്", "നെൽ", "ଧାନ"],
  Wheat: ["wheat", "gehu", "gehun", "genhu", "गेहूं", "गेहूँ", "गहू", "ਕਣਕ", "గోధుమ", "গম", "ઘઉં", "கோதுமை", "ಗೋಧಿ", "ഗോതമ്പ്", "ଗହମ"],
  Mustard: ["mustard", "sarson", "sarso", "सरसों", "सरसो", "मोहरी", "ਸਰ੍ਹੋਂ", "ਸਰੋਂ", "ఆవాలు", "ఆవ", "সরিষা", "સરસવ", "கடுகு", "ಸಾಸಿವೆ", "കടുക്", "ସୋରିଷ"],
  Maize: ["maize", "corn", "makka", "makki", "मक्का", "मक्की", "मका", "ਮੱਕੀ", "మొక్కజొన్న", "ভুট্টা", "મકાઈ", "மக்காச்சோளம்", "ಮೆಕ್ಕೆಜೋಳ", "ചോളം", "ମକା"],
  Sugarcane: ["sugarcane", "sugar cane", "ganna", "गन्ना", "ऊस", "ਗੰਨਾ", "చెరకు", "আখ", "શેરડી", "கரும்பு", "ಕಬ್ಬು", "കരിമ്പ്", "ଆଖୁ"],
  Cotton: ["cotton", "kapas", "कपास", "कापूस", "ਕਪਾਹ", "పత్తి", "তুলা", "કપાસ", "பருத்தி", "ಹತ್ತಿ", "പരുത്തി", "କପା"],
};

const OP_WORDS = {
  Harvesting: ["harvest", "harvester", "combine", "katai", "kataai", "kaatna", "कटाई", "काटना", "कटाव", "ਕਟਾਈ", "కోత", "কাটা", "कापणी", "લણણી", "அறுவடை", "ಕೊಯ್ಲು", "വിളവെടുപ്പ്", "ଅମଳ", "କଟାଇ"],
  Sowing: ["sow", "sowing", "seeding", "drill", "buwai", "bwai", "bua", "बुवाई", "बोना", "बीज", "ਬਿਜਾਈ", "విత్తన", "বপন", "पेरणी", "વાવણી", "விதைப்பு", "ಬಿತ್ತನೆ", "വിതയ്ക്കൽ", "ବୁଣା"],
};

const isLatin = (w) => /^[a-z ]+$/.test(w);
function hasWord(text, w) {
  if (isLatin(w)) return new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(text);
  return text.includes(w);
}
function findKey(text, dict) {
  let best = null;
  let bestPos = Infinity;
  for (const [key, words] of Object.entries(dict)) {
    for (const w of words) {
      if (!hasWord(text, w)) continue;
      const pos = text.indexOf(w);
      if (pos < bestPos) { best = key; bestPos = pos; } // whichever is mentioned first
    }
  }
  return best;
}

const NUM_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20, "twenty five": 25, thirty: 30, fifty: 50, half: 0.5,
  ek: 1, do: 2, teen: 3, char: 4, paanch: 5, panch: 5, chhe: 6, chhah: 6, saat: 7, aath: 8, nau: 9, das: 10,
  gyarah: 11, barah: 12, pandrah: 15, bees: 20, pachchis: 25, tees: 30, pachas: 50, dedh: 1.5, dhai: 2.5, aadha: 0.5,
  एक: 1, दो: 2, तीन: 3, चार: 4, पांच: 5, पाँच: 5, छह: 6, छः: 6, छे: 6, सात: 7, आठ: 8, नौ: 9, दस: 10,
  ग्यारह: 11, बारह: 12, पंद्रह: 15, बीस: 20, पच्चीस: 25, तीस: 30, पचास: 50, डेढ़: 1.5, डेढ: 1.5, ढाई: 2.5, आधा: 0.5,
};
const ACRE_UNITS = "acres?|acker|ekad|ekar|एकड़|एकड|एकर|ਏਕੜ|ఎకరా(?:ల|లు|ం)?|একর|એકર|ஏக்கர்|ಎಕರೆ|ഏക്കർ|ଏକର";
const HECTARE_UNITS = "hectares?|हेक्टेयर|हेक्टर";
const NUM = "(\\d+(?:\\.\\d+)?|" + Object.keys(NUM_WORDS).sort((a, b) => b.length - a.length).join("|") + ")";
const NB = "(?<![\\p{L}\\p{M}\\d])"; // not preceded by a letter/digit
const NA = "(?![\\p{L}\\p{M}])";

function extractAcres(text) {
  for (const [units, factor] of [[ACRE_UNITS, 1], [HECTARE_UNITS, 2.471]]) {
    const re = new RegExp(`${NB}${NUM}\\s*(?:${units})${NA}`, "iu");
    const m = text.match(re);
    if (m) {
      const raw = m[1].toLowerCase();
      const n = /^\d/.test(raw) ? parseFloat(raw) : NUM_WORDS[raw];
      if (n > 0) return { acres: Math.round(n * factor * 10) / 10, matched: m[0] };
    }
  }
  return { acres: null, matched: null };
}

const MONTHS = {
  1: ["january", "jan", "janwari", "जनवरी"], 2: ["february", "feb", "farwari", "फरवरी"],
  3: ["march", "mar", "मार्च"], 4: ["april", "apr", "aprail", "अप्रैल", "अप्रेल"],
  5: ["may", "mai", "मई"], 6: ["june", "jun", "जून"], 7: ["july", "jul", "julai", "जुलाई"],
  8: ["august", "aug", "agast", "agust", "अगस्त"], 9: ["september", "sept", "sep", "sitambar", "सितंबर", "सितम्बर"],
  10: ["october", "oct", "aktubar", "अक्टूबर", "अक्तूबर"], 11: ["november", "nov", "navambar", "नवंबर", "नवम्बर"],
  12: ["december", "dec", "disambar", "दिसंबर", "दिसम्बर"],
};
const MONTH_LIST = Object.entries(MONTHS).flatMap(([n, ws]) => ws.map((w) => [w, Number(n)])).sort((a, b) => b[0].length - a[0].length);
const MONTH_ALT = MONTH_LIST.map(([w]) => w).join("|");
const monthNum = (w) => MONTH_LIST.find(([x]) => x === w.toLowerCase())[1];

const iso = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
function validDate(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
const addDays = (today, n) => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
// the next date on/after today with this day+month (rolls into next year if it already passed)
function upcoming(today, m, d) {
  const y = Number(today.slice(0, 4));
  for (const yy of [y, y + 1, y + 2]) if (validDate(yy, m, d) && iso(yy, m, d) >= today) return iso(yy, m, d);
  return null;
}

function extractDate(text, today) {
  let m;
  if ((m = text.match(/(\d{4})-(\d{1,2})-(\d{1,2})/))) {
    const [y, mo, d] = [+m[1], +m[2], +m[3]];
    if (validDate(y, mo, d)) return { date: iso(y, mo, d), how: "exact" };
  }
  if ((m = text.match(/(?<!\d)(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?(?!\d)/))) {
    const [d, mo] = [+m[1], +m[2]];
    let y = m[3] ? +m[3] : null;
    if (y !== null && y < 100) y += 2000;
    if (y !== null && validDate(y, mo, d)) return { date: iso(y, mo, d), how: "exact" };
    if (y === null) { const u = upcoming(today, mo, d); if (u) return { date: u, how: "exact" }; }
  }
  const dm = new RegExp(`${NB}(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:of\\s+)?(${MONTH_ALT})${NA}`, "iu");
  const md = new RegExp(`${NB}(${MONTH_ALT})\\s*(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)`, "iu");
  if ((m = text.match(dm))) { const u = upcoming(today, monthNum(m[2]), +m[1]); if (u) return { date: u, how: "exact" }; }
  if ((m = text.match(md))) { const u = upcoming(today, monthNum(m[1]), +m[2]); if (u) return { date: u, how: "exact" }; }

  // relative expressions
  if (/\b(day after tomorrow)\b|\bparso\b|परसों|परसो/i.test(text)) return { date: addDays(today, 2), how: "relative" };
  if (/\btomorrow\b|\bkal\b|(?<![\p{L}])कल(?![\p{L}])/iu.test(text)) return { date: addDays(today, 1), how: "relative" };
  if (/\btoday\b|\baaj\b|(?<![\p{L}])आज(?![\p{L}])/iu.test(text)) return { date: today, how: "relative" };
  if ((m = text.match(/(?:in\s+)?(\d{1,3})\s*(?:days?|din|दिन|दिनों)(?:\s*(?:later|baad|बाद|mein|me|में|मे))?/i)))
    return { date: addDays(today, +m[1]), how: "relative" };
  if (/next week|agle hafte|agle saptah|अगले\s*(?:हफ्ते|हफ़्ते|सप्ताह)/i.test(text)) return { date: addDays(today, 7), how: "relative" };

  // "25 tarikh" / "25 तारीख" -> that day of this month (or next if already past)
  if ((m = text.match(/(\d{1,2})\s*(?:tarikh|tareekh|तारीख|तारीख़|तारिख)/i))) {
    const d = +m[1];
    const [y, mo] = [+today.slice(0, 4), +today.slice(5, 7)];
    for (let i = 0; i < 3; i++) {
      const mm = ((mo - 1 + i) % 12) + 1;
      const yy = y + Math.floor((mo - 1 + i) / 12);
      if (validDate(yy, mm, d) && iso(yy, mm, d) >= today) return { date: iso(yy, mm, d), how: "day-only" };
    }
  }
  // Fallback for other languages: a lone number 1-31 left after removing the acreage is probably the day.
  const lone = [...text.matchAll(/(?<![\d.])(\d{1,2})(?![\d.])/g)].map((x) => +x[1]).filter((n) => n >= 1 && n <= 31);
  const monthMentioned = new RegExp(`${NB}(${MONTH_ALT})${NA}`, "iu").test(text);
  if (lone.length === 1 && !monthMentioned) {
    const d = lone[0];
    const [y, mo] = [+today.slice(0, 4), +today.slice(5, 7)];
    for (let i = 0; i < 3; i++) {
      const mm = ((mo - 1 + i) % 12) + 1;
      const yy = y + Math.floor((mo - 1 + i) / 12);
      if (validDate(yy, mm, d) && iso(yy, mm, d) >= today) return { date: iso(yy, mm, d), how: "day-only" };
    }
  }
  return { date: null, how: null };
}

export function todayIso(now = new Date()) {
  // Use India time so "today" matches the farmer's calendar
  return new Date(now.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

export function parseRequestText(rawText, today = todayIso()) {
  const text = normalizeDigits(String(rawText || "").normalize("NFC")).toLowerCase();
  const crop = findKey(text, CROP_WORDS);
  const operation = findKey(text, OP_WORDS);
  const { acres, matched } = extractAcres(text);
  const rest = matched ? text.replace(matched, " ") : text;
  const { date, how } = extractDate(rest, today);
  const missing = [];
  if (!crop) missing.push("crop");
  if (!acres) missing.push("acres");
  if (!date) missing.push("date");
  return { crop, operation, landAcres: acres, requiredDate: date, dateGuess: how === "day-only", missing, engine: "rules" };
}
