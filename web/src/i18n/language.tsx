import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useState,
} from "react"

import { en } from "@/i18n/en"
import { zhTW } from "@/i18n/zh-tw"
import { storeChoice, storedChoice } from "@/stored-choice"

const texts = { "zh-TW": zhTW, en }

export type Language = keyof typeof texts
export const languages = Object.keys(texts) as Language[]

function browserLanguage(): Language {
  for (const tag of navigator.languages) {
    if (/^zh\b/i.test(tag)) return "zh-TW"
    if (/^en\b/i.test(tag)) return "en"
  }
  return "en"
}

const LanguageContext = createContext({
  language: "en" as Language,
  changeLanguage: (_: Language) => {},
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(
    () => storedChoice("language", languages) ?? browserLanguage()
  )

  useLayoutEffect(() => {
    document.documentElement.lang = language
  }, [language])

  function changeLanguage(next: Language) {
    setLanguage(next)
    storeChoice("language", next)
  }

  return (
    <LanguageContext value={{ language, changeLanguage }}>
      {children}
    </LanguageContext>
  )
}

export const useLanguage = () => useContext(LanguageContext)
export const useText = () => texts[useLanguage().language]
