import { CSPProvider } from "@base-ui/react/csp-provider"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createBrowserRouter } from "react-router"
import { RouterProvider } from "react-router/dom"

import { App } from "@/app"
import { RenderFailure } from "@/components/render-failure"
import { LanguageProvider } from "@/i18n/language"
import "@/index.css"

const root = document.getElementById("root")
if (!root) {
  throw new Error("missing #root")
}

// Only a router of this kind can hold a navigation back.
const router = createBrowserRouter([
  { path: "*", element: <App />, errorElement: <RenderFailure /> },
])

createRoot(root).render(
  <StrictMode>
    <LanguageProvider>
      {/* The content security policy refuses style elements. */}
      <CSPProvider disableStyleElements>
        {/* A transition would show a new address too late for the focus to reach it. */}
        <RouterProvider router={router} useTransitions={false} />
      </CSPProvider>
    </LanguageProvider>
  </StrictMode>
)
