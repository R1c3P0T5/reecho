export type Size = { width: number; height: number }

/** A node to place. Every premise must be one of the items, without cycles. */
export type Item = { id: string; premises: string[]; height: number }

export type Box = Size & { x: number; y: number }

/** `from` led to `to`. */
export type Link = { from: string; to: string }

/** One piece of a line, which several links can share. */
export type Wire = { key: string; path: string; links: Link[] }
export type Dot = { key: string; x: number; y: number; links: Link[] }
export type Arrow = { key: string; x: number; y: number; links: Link[] }

export type Layout = Size & {
  boxes: Map<string, Box>
  wires: Wire[]
  /** Where lines join or part. Lines that only cross have none. */
  dots: Dot[]
  arrows: Arrow[]
}

/** An item, or the place where a line passes a column that it has no end in. */
type Vertex = {
  id: string
  column: number
  height: number
  isPass: boolean
  into: Edge[]
  out: Edge[]
  y: number
}

type Edge = { from: Vertex; to: Vertex; links: Link[] }

const passHeight = 2
/** Between unrelated lines, across and down: dots stay apart at the smallest readable scale. */
const laneWidth = 16
const rowGap = 12
/** Leaves room for a line between two that pass a column. */
const nodeGap = 2 * rowGap
/** From a node to the first lane, and from the last lane to the next node with its arrowhead. */
const laneStart = 16
const laneEnd = 24
const minChannel = 48

const middle = ({ y, height }: Vertex) => y + Math.round(height / 2)

/**
 * Places the items in columns from left to right, each one column after the last of its premises.
 * Items in `last` share the last column. Every line arrives in the middle of the height of its target.
 */
export function layoutMap(
  items: Item[],
  last: ReadonlySet<string>,
  nodeWidth: number
): Layout {
  const columns = columnsOf(items, last)
  sortColumns(columns)
  columns.forEach((column, index) => {
    place(column)
    if (index > 0) separate(column, columns[index - 1])
  })
  // A line that passes a column can reach above or below every node.
  const vertices = columns.flat()
  const top = Math.min(...vertices.map(({ y }) => y))
  for (const vertex of vertices) vertex.y -= top
  let bottom = Math.max(...vertices.map(({ y, height }) => y + height))

  const boxes = new Map<string, Box>()
  const wires: Wire[] = []
  const dots: Dot[] = []
  const arrows: Arrow[] = []
  let x = 0
  columns.forEach((column, index) => {
    for (const { id, y, height, isPass } of column) {
      if (!isPass) boxes.set(id, { x, y, width: nodeWidth, height })
    }
    const next = columns[index + 1]
    if (!next) return
    const channel = route(column, next, x, x + nodeWidth)
    wires.push(...channel.wires)
    dots.push(...channel.dots)
    arrows.push(...channel.arrows)
    bottom = Math.max(bottom, channel.bottom)
    x += nodeWidth + channel.width
  })

  return {
    width: x + nodeWidth,
    height: bottom,
    boxes,
    wires,
    dots,
    arrows,
  }
}

/** Sorts the items and the passes of long lines into columns, and links them. */
function columnsOf(items: Item[], last: ReadonlySet<string>) {
  const byId = new Map(items.map((item) => [item.id, item]))
  const depths = new Map<string, number>()
  const depthOf = (item: Item): number => {
    let depth = depths.get(item.id)
    if (depth === undefined) {
      depth = item.premises.reduce(
        (most, id) => Math.max(most, depthOf(byId.get(id) as Item) + 1),
        0
      )
      depths.set(item.id, depth)
    }
    return depth
  }
  let end = 0
  for (const item of items) {
    if (!last.has(item.id)) end = Math.max(end, depthOf(item))
  }
  if (last.size > 0) {
    for (const id of last) depths.set(id, end + 1)
    end++
  }

  const columns: Vertex[][] = Array.from({ length: end + 1 }, () => [])
  const vertices = new Map<string, Vertex>()
  const add = (
    id: string,
    column: number,
    height: number,
    isPass: boolean
  ): Vertex => {
    const vertex = { id, column, height, isPass, into: [], out: [], y: 0 }
    vertices.set(id, vertex)
    columns[column].push(vertex)
    return vertex
  }
  for (const item of items) add(item.id, depthOf(item), item.height, false)

  const edges = new Map<string, Edge>()
  const connect = (from: Vertex, to: Vertex, link: Link) => {
    const key = `${from.id}>${to.id}`
    const edge = edges.get(key)
    if (edge) return edge.links.push(link)
    const added = { from, to, links: [link] }
    edges.set(key, added)
    from.out.push(added)
    to.into.push(added)
  }
  for (const item of items) {
    const target = vertices.get(item.id) as Vertex
    for (const premise of item.premises) {
      const link = { from: premise, to: item.id }
      let previous = vertices.get(premise) as Vertex
      // All lines from one node pass a column at one place.
      for (let at = previous.column + 1; at < target.column; at++) {
        const id = `${premise}@${at}`
        const pass = vertices.get(id) ?? add(id, at, passHeight, true)
        connect(previous, pass, link)
        previous = pass
      }
      connect(previous, target, link)
    }
  }
  return columns
}

/** Orders each column by where its neighbors are, to cross fewer lines. */
function sortColumns(columns: Vertex[][]) {
  const places = new Map<Vertex, number>()
  const notePlaces = (column: Vertex[]) =>
    column.forEach((vertex, at) => {
      places.set(vertex, (at + 0.5) / column.length)
    })
  columns.forEach(notePlaces)

  const sortBy = (
    column: Vertex[],
    neighbors: (vertex: Vertex) => Vertex[]
  ) => {
    const rank = new Map(
      column.map((vertex) => {
        const near = neighbors(vertex)
        const sum = near.reduce(
          (total, each) => total + (places.get(each) as number),
          0
        )
        return [
          vertex,
          near.length ? sum / near.length : (places.get(vertex) as number),
        ]
      })
    )
    column.sort((a, b) => (rank.get(a) as number) - (rank.get(b) as number))
    notePlaces(column)
  }
  for (let round = 0; round < 4; round++) {
    for (const column of columns.slice(1)) {
      sortBy(column, (vertex) => vertex.into.map(({ from }) => from))
    }
    for (const column of columns.slice(0, -1).reverse()) {
      sortBy(column, (vertex) => vertex.out.map(({ to }) => to))
    }
  }
  // The last look is at the premises, which the arrows come from.
  for (const column of columns.slice(1)) {
    sortBy(column, (vertex) => vertex.into.map(({ from }) => from))
  }
}

/**
 * Gives each vertex of a column a height close to that of its premises, without overlap.
 * Neighbors that would overlap are merged into a block around their mean wish.
 */
function place(column: Vertex[]) {
  type Block = { sum: number; count: number }
  const blocks: Block[] = []
  const offsets: number[] = []
  let offset = 0
  column.forEach((vertex, at) => {
    if (at > 0) {
      offset += column[at - 1].height + nodeGap
    }
    offsets.push(offset)
    const wished = vertex.into.length
      ? vertex.into.reduce((sum, { from }) => sum + middle(from), 0) /
        vertex.into.length
      : 0
    let block = { sum: wished - vertex.height / 2 - offset, count: 1 }
    let above = blocks.at(-1)
    while (above && above.sum / above.count >= block.sum / block.count) {
      block = {
        sum: above.sum + block.sum,
        count: above.count + block.count,
      }
      blocks.pop()
      above = blocks.at(-1)
    }
    blocks.push(block)
  })
  let at = 0
  for (const { sum, count } of blocks) {
    const start = Math.round(sum / count)
    for (let each = 0; each < count; each++, at++) {
      column[at].y = start + offsets[at]
    }
  }
}

/** Whether the lines at the middles of two neighbors would read as one line without being one. */
function isTooClose(source: Vertex, target: Vertex) {
  const gap = Math.abs(middle(source) - middle(target))
  if (gap >= rowGap || source.out.length === 0) return false
  const isOneLine =
    gap === 0 &&
    source.out.some(({ to }) => to === target) &&
    (source.out.length === 1 || target.into.length === 1)
  return !isOneLine
}

/** Moves vertices down until none is too close to one of the column before. */
function separate(column: Vertex[], previous: Vertex[]) {
  let floor = Number.NEGATIVE_INFINITY
  for (const vertex of column) {
    vertex.y = Math.max(vertex.y, floor)
    while (previous.some((source) => isTooClose(source, vertex))) vertex.y++
    floor = vertex.y + vertex.height + nodeGap
  }
}

/** The vertical piece where the lines of one source part, or those of one target join. */
type Trunk = {
  key: string
  /** The height at its own vertex. */
  own: number
  ins: Set<number>
  outs: Set<number>
  links: Link[]
  lane: number
}

const lowest = ({ ins, outs }: Trunk) => Math.min(...ins, ...outs)
const highest = ({ ins, outs }: Trunk) => Math.max(...ins, ...outs)

/** The free height nearest to `near`, on the side of `toward` if there is one before it. */
function freeRow(near: number, toward: number, taken: number[]) {
  const isFree = (y: number) =>
    y > 0 && taken.every((other) => Math.abs(other - y) >= rowGap)
  const sign = Math.sign(toward - near) || 1
  for (let step = rowGap; step < Math.abs(toward - near); step++) {
    if (isFree(near + sign * step)) return near + sign * step
  }
  for (let step = rowGap; ; step++) {
    if (isFree(near + sign * step)) return near + sign * step
    if (isFree(near - sign * step)) return near - sign * step
  }
}

/** The nearest source that parts, whose line can run straight into the target unless another is level with it. */
function straightSource(target: Vertex) {
  const end = middle(target)
  const sources = target.into.map(({ from }) => from)
  if (sources.some((source) => middle(source) === end)) return undefined
  const away = (source: Vertex) => Math.abs(middle(source) - end)
  return sources
    .filter(({ out }) => out.length > 1)
    .sort((a, b) => away(a) - away(b))
    .at(0)
}

/** Gives the trunks lanes from `first` on, shared where they do not meet, and returns the next free lane. */
function assignLanes(trunks: Trunk[], first: number, direction: 1 | -1) {
  // This order keeps crossings few.
  const order = (trunk: Trunk) => {
    const isDown = highest(trunk) - trunk.own > trunk.own - lowest(trunk)
    return (isDown ? -trunk.own : trunk.own) * direction
  }
  const lanes: Trunk[][] = []
  const bent = trunks.filter((trunk) => lowest(trunk) !== highest(trunk))
  for (const trunk of bent.sort((a, b) => order(a) - order(b))) {
    const meets = (other: Trunk) =>
      lowest(other) - rowGap < highest(trunk) &&
      lowest(trunk) - rowGap < highest(other)
    const lane = lanes.findLastIndex((taken) => taken.some(meets)) + 1
    lanes[lane] ??= []
    lanes[lane].push(trunk)
    trunk.lane = first + lane
  }
  return first + lanes.length
}

/**
 * Draws the lines between two neighboring columns. The trunks of sources are left of those of targets,
 * and a line that needs both runs between them on a row of its own, so that no two lines can be confused.
 */
function route(
  sources: Vertex[],
  targets: Vertex[],
  left: number,
  right: number
) {
  const taken = [
    ...sources.filter(({ out }) => out.length > 0),
    ...targets,
  ].map(middle)
  const departures = new Map<Vertex, Trunk>()
  const arrivals = new Map<Vertex, Trunk>()
  const trunkOf = (trunks: Map<Vertex, Trunk>, vertex: Vertex) => {
    let trunk = trunks.get(vertex)
    if (!trunk) {
      const own = middle(vertex)
      const [ins, outs] = [new Set<number>(), new Set<number>()]
      trunk = { key: vertex.id, own, ins, outs, links: [], lane: 0 }
      trunks.set(vertex, trunk)
    }
    return trunk
  }

  const straight = new Map(
    targets.map((target) => [target, straightSource(target)])
  )
  let bottom = 0
  const lines = sources.flatMap(({ out }) =>
    out.map(({ from, to, links }) => {
      const [start, end] = [middle(from), middle(to)]
      const isJoining = to.into.length > 1
      const isParting = from.out.length > 1 || (!isJoining && start !== end)
      let row = isParting ? end : start
      if (from.out.length > 1 && isJoining && straight.get(to) !== from) {
        row = freeRow(end, start, taken)
        taken.push(row)
        bottom = Math.max(bottom, row + 1)
      }
      const departure = isParting ? trunkOf(departures, from) : undefined
      departure?.ins.add(start)
      departure?.outs.add(row)
      departure?.links.push(...links)
      const arrival = isJoining ? trunkOf(arrivals, to) : undefined
      arrival?.ins.add(row)
      arrival?.outs.add(end)
      arrival?.links.push(...links)
      return { from, to, links, start, row, end, departure, arrival }
    })
  )

  const firstArrival = assignLanes([...departures.values()], 0, 1)
  const count = assignLanes([...arrivals.values()], firstArrival, -1)
  const width = Math.max(
    minChannel,
    count ? laneStart + (count - 1) * laneWidth + laneEnd : 0
  )
  const laneX = ({ lane }: Trunk) => right + laneStart + lane * laneWidth + 0.5
  const edge = right + width

  const wires: Wire[] = lines.map((line) => {
    const { from, to, start, row, end, departure, arrival } = line
    let path = `M${from.isPass ? left : right} ${start}`
    if (departure && row !== start) path += `H${laneX(departure)}V${row}`
    if (arrival && end !== row) path += `H${laneX(arrival)}V${end}`
    return {
      key: `${from.id}>${to.id}`,
      path: `${path}H${edge}`,
      links: line.links,
    }
  })

  const dots: Dot[] = []
  for (const trunk of [...departures.values(), ...arrivals.values()]) {
    const [low, high] = [lowest(trunk), highest(trunk)]
    if (low === high) continue
    for (const y of new Set([...trunk.ins, ...trunk.outs])) {
      const arms =
        Number(y > low) +
        Number(y < high) +
        Number(trunk.ins.has(y)) +
        Number(trunk.outs.has(y))
      if (arms < 3) continue
      const x = laneX(trunk)
      dots.push({ key: `${trunk.key} ${x} ${y}`, x, y, links: trunk.links })
    }
  }

  const arrows: Arrow[] = targets
    .filter(({ isPass }) => !isPass)
    .map((target) => ({
      key: target.id,
      x: edge,
      y: middle(target),
      links: target.into.flatMap(({ links }) => links),
    }))
  return { width, bottom, wires, dots, arrows }
}
