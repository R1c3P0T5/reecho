import { Fragment, type ReactNode } from "react"

/** Renders items that never change places. */
export function inOrder<T>(
  items: T[],
  render: (item: T, index: number) => ReactNode
) {
  return items.map((item, index) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: the position identifies the item
    <Fragment key={index}>{render(item, index)}</Fragment>
  ))
}
