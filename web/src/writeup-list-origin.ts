/** The history state of a writeup that was opened from the list of its competition. */
export type ListOrigin = {
  /** The filter of the list. */
  search: string
  /** Where the list is in the history of the tab, once known. */
  index?: number
}

/** Where the page is in the history of the tab, which the router counts. */
export const historyIndex = (): number => history.state?.idx ?? 0
