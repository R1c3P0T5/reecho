type Placed<Item> = { item: Item; line: number }

/** Gives each item the first line where it overlaps nothing. Earlier items choose first. */
export function packLines<Item>(
  items: Item[],
  reach: (item: Item) => [start: number, end: number]
) {
  const ends: number[] = []
  const placed: Placed<Item>[] = items.map((item) => {
    const [start, end] = reach(item)
    const free = ends.findIndex((lineEnd) => lineEnd <= start)
    const line = free < 0 ? ends.length : free
    ends[line] = end
    return { item, line }
  })
  return { placed, lineCount: ends.length }
}
