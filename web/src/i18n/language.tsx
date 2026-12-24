import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useState,
} from "react"

import { en } from "@/i18n/en"
import { zhTW } from "@/i18n/zh-tw"

const texts = { "zh-TW": zhTW, en }

export type Language = keyof typeof texts

function browserLanguage(): Language {
  for (const tag of navigator.languages) {
    if (/^zh\b/i.test(tag)) return "zh-TW"
    if (/^en\b/i.test(tag)) return "en"
  }
  return "en"
}

const LanguageContext = createContext<Language>("en")

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language] = useState(browserLanguage)

  useLayoutEffect(() => {
    document.documentElement.lang = language
  }, [language])

  return <LanguageContext value={language}>{children}</LanguageContext>
}

export const useText = () => texts[useContext(LanguageContext)]
