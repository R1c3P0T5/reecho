let isRequested = false

/** Whether the page must load again at its address, which the router does not tell its routes. */
export const isPageReloadRequested = () => isRequested

export function requestPageReload() {
  isRequested = true
}

export function endPageReload() {
  isRequested = false
}
