import { type FocusEvent, useLayoutEffect, useRef } from "react"

type Focused = { element: HTMLElement; row: string; control: string }

/**
 * Keeps the focus in a row that moves to another group, which renders it anew, and on a control
 * that replaces the focused one. Rows have `data-row`, and their controls `data-control`.
 */
export function useRowFocus() {
  const focused = useRef<Focused>(undefined)

  useLayoutEffect(() => {
    const last = focused.current
    if (!last || last.element.isConnected) return
    focused.current = undefined
    if (document.activeElement !== document.body) return
    const row = `[data-row="${last.row}"]`
    const next =
      document.querySelector<HTMLElement>(
        `${row} [data-control="${last.control}"]`
      ) ??
      document.querySelector<HTMLElement>(`${row} [data-control="writer"]`) ??
      document.querySelector("h1")
    next?.focus({ preventScroll: true })
  })

  return {
    onFocus: ({ target }: FocusEvent<HTMLElement>) => {
      const row = target.closest<HTMLElement>("[data-row]")?.dataset.row
      const control = target.dataset.control
      focused.current =
        row && control ? { element: target, row, control } : undefined
    },
    onBlur: ({ currentTarget, relatedTarget }: FocusEvent<HTMLElement>) => {
      // Without a next element, the focused one may be about to go.
      if (relatedTarget && !currentTarget.contains(relatedTarget)) {
        focused.current = undefined
      }
    },
  }
}
