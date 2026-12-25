import { CSPProvider } from "@base-ui/react/csp-provider"
import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { createBrowserRouter } from "react-router"
import { RouterProvider } from "react-router/dom"

import { App } from "@/app"
import { RenderFailure } from "@/components/render-failure"
import { LanguageProvider } from "@/i18n/language"
import { appRouteId } from "@/page-answers"
import { loadPage, opensPage } from "@/page-loader"
import "@/index.css"

const root = document.getElementById("root")
if (!root) {
  throw new Error("missing #root")
}

// Only a router of this kind can hold a navigation back.
const router = createBrowserRouter(
  [
    {
      id: appRouteId,
      path: "*",
      loader: loadPage,
      shouldRevalidate: opensPage,
      element: <App />,
      errorElement: <RenderFailure />,
    },
  ],
  // The app itself asks for the first page, once it knows the user.
  { hydrationData: { loaderData: { [appRouteId]: null } } }
)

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
