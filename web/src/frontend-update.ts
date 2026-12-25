import { storeChoice, storedChoice } from "@/stored-choice"

// The names of the built files change with their content. The development server builds none.
const assetsOf = (page: Document) =>
  [
    ...page.querySelectorAll(
      'script[src^="/assets/"], link[rel="stylesheet"][href^="/assets/"]'
    ),
  ]
    .map((each) => each.getAttribute("src") ?? each.getAttribute("href"))
    .join(" ")

const checkEveryMs = 60_000
const dismissedKey = "dismissed-frontend"

const loaded = assetsOf(document)
let served = loaded
/** Covers a browser that blocks storage. */
let dismissed: string | undefined
let isWatching = false
let isChecking = false
const listeners = new Set<() => void>()

const emit = () => {
  for (const listener of listeners) listener()
}

async function check() {
  // Returning to a tab fires both focus and visibilitychange.
  if (isChecking || document.visibilityState !== "visible") return
  isChecking = true
  try {
    const response = await fetch("/", { cache: "no-store" })
    if (!response.ok) return
    const assets = assetsOf(
      new DOMParser().parseFromString(await response.text(), "text/html")
    )
    // A proxy can answer with a page of its own.
    // Two builds can answer behind one address: the loaded one withdraws nothing.
    if (!assets || assets === served || assets === loaded) return
    served = assets
    emit()
  } catch {
    // The server can be restarting. The next check asks again.
  } finally {
    isChecking = false
  }
}

function watch() {
  if (isWatching || !loaded) return
  isWatching = true
  setInterval(check, checkEveryMs)
  document.addEventListener("visibilitychange", check)
  addEventListener("focus", check)
  // Another tab has dismissed the notice.
  addEventListener("storage", ({ key }) => {
    if (key === dismissedKey) emit()
  })
  check()
}

export function subscribeToFrontendUpdate(listener: () => void) {
  listeners.add(listener)
  watch()
  return () => {
    listeners.delete(listener)
  }
}

/** Whether the server serves another frontend than this tab runs, and nobody has dismissed it. */
export const hasFrontendUpdate = () =>
  served !== loaded &&
  served !== dismissed &&
  storedChoice(dismissedKey, [served]) === undefined

export function dismissFrontendUpdate() {
  dismissed = served
  storeChoice(dismissedKey, served)
  emit()
}
