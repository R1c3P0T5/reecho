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

/** An item, or the place where a line passes a layer that it has no end in. */
type Vertex = {
  id: string
  layer: number
  width: number
  height: number
  isPass: boolean
  into: Edge[]
  out: Edge[]
  x: number
}

type Edge = { from: Vertex; to: Vertex; links: Link[] }

const passWidth = 2
/** Between unrelated lines, across and down: dots stay apart at the smallest readable scale. */
const laneSpacing = 16
const trackGap = 12
/** Leaves room for a line between two that pass a layer. */
const nodeGap = 2 * trackGap
/** From a node to the first lane, and from the last lane to the next node with its arrowhead. */
const laneStart = 16
const laneEnd = 24
const minLayerGap = 48

const middle = ({ x, width }: Vertex) => x + Math.round(width / 2)

/**
 * Places the items in layers from top to bottom, each one layer below the last of its premises.
 * Items in `last` share the last layer. Every line arrives at the middle of the top of its target.
 */
export function layoutMap(
  items: Item[],
  last: ReadonlySet<string>,
  nodeWidth: number
): Layout {
  const layers = layersOf(items, last, nodeWidth)
  sortLayers(layers)
  layers.forEach((layer, index) => {
    place(layer)
    if (index > 0) separate(layer, layers[index - 1])
  })
  // A line that passes a layer can reach left or right of every node.
  const vertices = layers.flat()
  const left = Math.min(...vertices.map(({ x }) => x))
  for (const vertex of vertices) vertex.x -= left
  let right = Math.max(...vertices.map(({ x, width }) => x + width))

  const boxes = new Map<string, Box>()
  const wires: Wire[] = []
  const dots: Dot[] = []
  const arrows: Arrow[] = []
  let y = 0
  let layerHeight = 0
  layers.forEach((layer, index) => {
    for (const { id, x, width, height, isPass } of layer) {
      if (!isPass) boxes.set(id, { x, y, width, height })
    }
    layerHeight = Math.max(...layer.map(({ height }) => height))
    const next = layers[index + 1]
    if (!next) return
    const between = route(layer, next, y, y + layerHeight)
    wires.push(...between.wires)
    dots.push(...between.dots)
    arrows.push(...between.arrows)
    right = Math.max(right, between.right)
    y += layerHeight + between.height
  })

  return {
    width: right,
    height: y + layerHeight,
    boxes,
    wires,
    dots,
    arrows,
  }
}

/** Sorts the items and the passes of long lines into layers, and links them. */
function layersOf(items: Item[], last: ReadonlySet<string>, nodeWidth: number) {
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

  const layers: Vertex[][] = Array.from({ length: end + 1 }, () => [])
  const vertices = new Map<string, Vertex>()
  const add = (
    id: string,
    layer: number,
    width: number,
    height: number,
    isPass: boolean
  ): Vertex => {
    const vertex = { id, layer, width, height, isPass, into: [], out: [], x: 0 }
    vertices.set(id, vertex)
    layers[layer].push(vertex)
    return vertex
  }
  for (const item of items) {
    add(item.id, depthOf(item), nodeWidth, item.height, false)
  }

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
      // All lines from one node pass a layer at one place.
      for (let at = previous.layer + 1; at < target.layer; at++) {
        const id = `${premise}@${at}`
        const pass = vertices.get(id) ?? add(id, at, passWidth, 0, true)
        connect(previous, pass, link)
        previous = pass
      }
      connect(previous, target, link)
    }
  }
  return layers
}

/** Orders each layer by where its neighbors are, to cross fewer lines. */
function sortLayers(layers: Vertex[][]) {
  const places = new Map<Vertex, number>()
  const notePlaces = (layer: Vertex[]) =>
    layer.forEach((vertex, at) => {
      places.set(vertex, (at + 0.5) / layer.length)
    })
  layers.forEach(notePlaces)

  const sortBy = (layer: Vertex[], neighbors: (vertex: Vertex) => Vertex[]) => {
    const rank = new Map(
      layer.map((vertex) => {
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
    layer.sort((a, b) => (rank.get(a) as number) - (rank.get(b) as number))
    notePlaces(layer)
  }
  for (let round = 0; round < 4; round++) {
    for (const layer of layers.slice(1)) {
      sortBy(layer, (vertex) => vertex.into.map(({ from }) => from))
    }
    for (const layer of layers.slice(0, -1).reverse()) {
      sortBy(layer, (vertex) => vertex.out.map(({ to }) => to))
    }
  }
  // The last look is at the premises, which the arrows come from.
  for (const layer of layers.slice(1)) {
    sortBy(layer, (vertex) => vertex.into.map(({ from }) => from))
  }
}

/**
 * Puts each vertex of a layer close to below its premises, without overlap.
 * Neighbors that would overlap are merged into a block around their mean wish.
 */
function place(layer: Vertex[]) {
  type Block = { sum: number; count: number }
  const blocks: Block[] = []
  const offsets: number[] = []
  let offset = 0
  layer.forEach((vertex, at) => {
    if (at > 0) {
      offset += layer[at - 1].width + nodeGap
    }
    offsets.push(offset)
    const wished = vertex.into.length
      ? vertex.into.reduce((sum, { from }) => sum + middle(from), 0) /
        vertex.into.length
      : 0
    let block = { sum: wished - vertex.width / 2 - offset, count: 1 }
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
      layer[at].x = start + offsets[at]
    }
  }
}

/** Whether the lines at the middles of two neighbors would read as one line without being one. */
function isTooClose(source: Vertex, target: Vertex) {
  const gap = Math.abs(middle(source) - middle(target))
  if (gap >= trackGap || source.out.length === 0) return false
  const isOneLine =
    gap === 0 &&
    source.out.some(({ to }) => to === target) &&
    (source.out.length === 1 || target.into.length === 1)
  return !isOneLine
}

/** Moves vertices right until none is too close to one of the layer above. */
function separate(layer: Vertex[], previous: Vertex[]) {
  let floor = Number.NEGATIVE_INFINITY
  for (const vertex of layer) {
    vertex.x = Math.max(vertex.x, floor)
    while (previous.some((source) => isTooClose(source, vertex))) vertex.x++
    floor = vertex.x + vertex.width + nodeGap
  }
}

/** The horizontal piece where the lines of one source part, or those of one target join. */
type Trunk = {
  key: string
  /** Where its own vertex is. */
  own: number
  ins: Set<number>
  outs: Set<number>
  links: Link[]
  lane: number
}

const leftmost = ({ ins, outs }: Trunk) => Math.min(...ins, ...outs)
const rightmost = ({ ins, outs }: Trunk) => Math.max(...ins, ...outs)

/** The free place for a line down nearest to `near`, on the side of `toward` if there is one before it. */
function freeTrack(near: number, toward: number, taken: number[]) {
  const isFree = (x: number) =>
    x > 0 && taken.every((other) => Math.abs(other - x) >= trackGap)
  const sign = Math.sign(toward - near) || 1
  for (let step = trackGap; step < Math.abs(toward - near); step++) {
    if (isFree(near + sign * step)) return near + sign * step
  }
  for (let step = trackGap; ; step++) {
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
    const isRightward =
      rightmost(trunk) - trunk.own > trunk.own - leftmost(trunk)
    return (isRightward ? -trunk.own : trunk.own) * direction
  }
  const lanes: Trunk[][] = []
  const bent = trunks.filter((trunk) => leftmost(trunk) !== rightmost(trunk))
  for (const trunk of bent.sort((a, b) => order(a) - order(b))) {
    const meets = (other: Trunk) =>
      leftmost(other) - trackGap < rightmost(trunk) &&
      leftmost(trunk) - trackGap < rightmost(other)
    const lane = lanes.findLastIndex((taken) => taken.some(meets)) + 1
    lanes[lane] ??= []
    lanes[lane].push(trunk)
    trunk.lane = first + lane
  }
  return first + lanes.length
}

/**
 * Draws the lines between two neighboring layers. The trunks of sources are above those of targets,
 * and a line that needs both runs between them on a track of its own, so that no two lines can be confused.
 */
function route(
  sources: Vertex[],
  targets: Vertex[],
  top: number,
  bottom: number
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
  let right = 0
  const lines = sources.flatMap(({ out }) =>
    out.map(({ from, to, links }) => {
      const [start, end] = [middle(from), middle(to)]
      const isJoining = to.into.length > 1
      const isParting = from.out.length > 1 || (!isJoining && start !== end)
      let track = isParting ? end : start
      if (from.out.length > 1 && isJoining && straight.get(to) !== from) {
        track = freeTrack(end, start, taken)
        taken.push(track)
        right = Math.max(right, track + 1)
      }
      const departure = isParting ? trunkOf(departures, from) : undefined
      departure?.ins.add(start)
      departure?.outs.add(track)
      departure?.links.push(...links)
      const arrival = isJoining ? trunkOf(arrivals, to) : undefined
      arrival?.ins.add(track)
      arrival?.outs.add(end)
      arrival?.links.push(...links)
      return { from, to, links, start, track, end, departure, arrival }
    })
  )

  const firstArrival = assignLanes([...departures.values()], 0, 1)
  const count = assignLanes([...arrivals.values()], firstArrival, -1)
  const height = Math.max(
    minLayerGap,
    count ? laneStart + (count - 1) * laneSpacing + laneEnd : 0
  )
  const laneY = ({ lane }: Trunk) =>
    bottom + laneStart + lane * laneSpacing + 0.5
  const edge = bottom + height

  const wires: Wire[] = lines.map((line) => {
    const { from, to, start, track, end, departure, arrival } = line
    // A pass has no height, so its line goes through the whole layer.
    let path = `M${start} ${top + from.height}`
    if (departure && track !== start) path += `V${laneY(departure)}H${track}`
    if (arrival && end !== track) path += `V${laneY(arrival)}H${end}`
    return {
      key: `${from.id}>${to.id}`,
      path: `${path}V${edge}`,
      links: line.links,
    }
  })

  const dots: Dot[] = []
  for (const trunk of [...departures.values(), ...arrivals.values()]) {
    const [low, high] = [leftmost(trunk), rightmost(trunk)]
    if (low === high) continue
    for (const x of new Set([...trunk.ins, ...trunk.outs])) {
      const arms =
        Number(x > low) +
        Number(x < high) +
        Number(trunk.ins.has(x)) +
        Number(trunk.outs.has(x))
      if (arms < 3) continue
      const y = laneY(trunk)
      dots.push({ key: `${trunk.key} ${x} ${y}`, x, y, links: trunk.links })
    }
  }

  const arrows: Arrow[] = targets
    .filter(({ isPass }) => !isPass)
    .map((target) => ({
      key: target.id,
      x: middle(target),
      y: edge,
      links: target.into.flatMap(({ links }) => links),
    }))
  return { height, right, wires, dots, arrows }
}
