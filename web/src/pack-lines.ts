type Placed<Item> = { item: Item; line: number }

/** Gives each item the first line where it overlaps nothing. Earlier items choose first. */
export function packLines<Item>(
  items: Item[],
  reach: (item: Item) => [start: number, end: number],
  /** Makes the last item of a line shorter, so that the next one fits behind it. */
  shorten?: (last: Item, next: Item) => Item | undefined
) {
  const lines: { endBeforeLast: number; end: number; last: number }[] = []
  const placed: Placed<Item>[] = []
  for (const item of items) {
    const [start, end] = reach(item)
    let line = 0
    for (; line < lines.length; line++) {
      const { endBeforeLast, end: lineEnd, last } = lines[line]
      if (lineEnd <= start) break
      const shorter =
        endBeforeLast <= start && shorten?.(placed[last].item, item)
      if (shorter) {
        placed[last] = { item: shorter, line }
        lines[line].end = start
        break
      }
    }
    const endBeforeLast = lines[line]?.end ?? 0
    lines[line] = { endBeforeLast, end, last: placed.length }
    placed.push({ item, line })
  }
  return { placed, lineCount: lines.length }
}
