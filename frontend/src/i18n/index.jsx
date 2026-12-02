import { useCallback } from "react";
import { STRINGS } from "./strings.js";
import { useAppState } from "../state.jsx";

export function translate(language, key) {
  return STRINGS[language]?.[key] ?? STRINGS.English[key] ?? key;
}

// const t = useT();  t("reqTitle")  -> text in the logged-in farmer's language
export function useT() {
  const { user } = useAppState();
  const lang = user?.language || "English";
  return useCallback((key) => translate(lang, key), [lang]);
}
