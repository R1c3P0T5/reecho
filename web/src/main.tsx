import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router"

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
      {/* A transition would show a new address too late for the focus to reach it. */}
      <BrowserRouter useTransitions={false}>
        <App />
      </BrowserRouter>
    </LanguageProvider>
  </StrictMode>
)
