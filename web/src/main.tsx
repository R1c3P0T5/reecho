import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import { App } from "@/app"
import { LanguageProvider } from "@/i18n/language"
import "@/index.css"

const root = document.getElementById("root")
if (!root) {
  throw new Error("missing #root")
}

createRoot(root).render(
  <StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </StrictMode>
)
