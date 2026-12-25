import type { Arrow, Dot, Layout, Link, Wire } from "@/map-layout"

type Props = {
  layout: Layout
  /** Whether a link belongs to the line that stands out. */
  isLit: (link: Link) => boolean
  /** Whether a link leads to something closed. */
  isFaint: (link: Link) => boolean
}

const arrowPath = ({ x, y }: Arrow) => `M${x} ${y}l-7 -4v8z`
const dotPath = ({ x, y }: Dot) =>
  `M${x - 2.5} ${y}a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0`

/** The lines and arrows of the map. The list of findings says the same in text. */
export function MapWires({ layout, isLit, isFaint }: Props) {
  const stands = ({ links }: { links: Link[] }) => links.some(isLit)
  const fades = ({ links }: Wire) => links.every(isFaint)

  // Those that stand out are drawn last, on top. One path for many lines is quick to draw.
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0"
      width={layout.width}
      height={layout.height}
    >
      {[false, true].map((lit) => {
        const own = <Item extends { links: Link[] }>(items: Item[]) =>
          items.filter((item) => stands(item) === lit)
        const wires = own(layout.wires)
        const pathsOf = (faint: boolean) =>
          wires
            .filter((wire) => fades(wire) === faint)
            .map(({ path }) => path)
            .join("")
        return (
          <g
            key={String(lit)}
            className={lit ? "text-foreground" : "text-input"}
            // Heights are whole pixels, where a horizontal line blurs over two.
            transform="translate(0 0.5)"
          >
            <g fill="none" stroke="currentColor" strokeWidth={lit ? 2 : 1}>
              <path d={pathsOf(false)} />
              <path d={pathsOf(true)} strokeDasharray="2 3" />
            </g>
            <path
              fill="currentColor"
              d={[
                ...own(layout.arrows).map(arrowPath),
                ...own(layout.dots).map(dotPath),
              ].join("")}
            />
          </g>
        )
      })}
    </svg>
  )
}
