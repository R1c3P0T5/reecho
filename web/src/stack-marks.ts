export type Stack<Item> = { line: number; left: number; items: Item[] }

/**
 * Puts marks of one width, ordered from left to right, on as few lines as possible.
 * Where the last line is taken too, the mark joins the one there.
 */
export function stackMarks<Item>(
  items: Item[],
  leftOf: (item: Item) => number,
  room: number,
  maxLines: number
) {
  const stacks: Stack<Item>[] = []
  /** The last stack of each line. */
  const lines: Stack<Item>[] = []
  for (const item of items) {
    const left = leftOf(item)
    const free = lines.findIndex((last) => last.left + room <= left)
    const line = free < 0 ? lines.length : free
    if (line < maxLines) {
      lines[line] = { line, left, items: [item] }
      stacks.push(lines[line])
    } else {
      lines[maxLines - 1].items.push(item)
    }
  }
  return { stacks, lineCount: lines.length }
}
