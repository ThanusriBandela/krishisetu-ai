export const MODULES = [
  { key: "intro", minutes: 2 },
  { key: "start", minutes: 3 },
  { key: "operate", minutes: 6 },
  { key: "safety", minutes: 4 },
  { key: "maintenance", minutes: 5 },
  { key: "problems", minutes: 4 },
];
// English titles (used on the officer side); farmers see translated titles via i18n (m_<key>)
export const MODULE_TITLES = {
  intro: "Introduction", start: "How to start", operate: "How to operate",
  safety: "Safety instructions", maintenance: "Maintenance", problems: "Common problems",
};

export const CROPS = ["Paddy", "Wheat", "Mustard", "Maize", "Sugarcane", "Cotton"];
export const CROP_ICONS = { Paddy: "🌾", Wheat: "🌾", Mustard: "🌼", Maize: "🌽", Sugarcane: "🎋", Cotton: "☁️" };
export const OPERATIONS = ["Harvesting", "Sowing"];
export const MACHINE_TYPES = ["Harvester", "Seed Drill", "Maize Harvester", "Sugarcane Harvester", "Cotton Picker"];

// name = what the backend stores, native = shown to the farmer, speech = Web Speech API language code
export const LANGUAGES = [
  { name: "English", native: "English", speech: "en-IN", code: "en" },
  { name: "Hindi", native: "हिन्दी", speech: "hi-IN", code: "hi" },
  { name: "Punjabi", native: "ਪੰਜਾਬੀ", speech: "pa-IN", code: "pa" },
  { name: "Telugu", native: "తెలుగు", speech: "te-IN", code: "te" },
  { name: "Bengali", native: "বাংলা", speech: "bn-IN", code: "bn" },
  { name: "Marathi", native: "मराठी", speech: "mr-IN", code: "mr" },
  { name: "Gujarati", native: "ગુજરાતી", speech: "gu-IN", code: "gu" },
  { name: "Tamil", native: "தமிழ்", speech: "ta-IN", code: "ta" },
  { name: "Kannada", native: "ಕನ್ನಡ", speech: "kn-IN", code: "kn" },
  { name: "Malayalam", native: "മലയാളം", speech: "ml-IN", code: "ml" },
  { name: "Odia", native: "ଓଡ଼ିଆ", speech: "or-IN", code: "or" },
];
export const LANGUAGE_NAMES = LANGUAGES.map((l) => l.name);
export const speechCode = (name) => LANGUAGES.find((l) => l.name === name)?.speech || "en-IN";
