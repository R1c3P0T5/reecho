import { cn } from "cn"
import { type ReactNode, type SyntheticEvent, useRef, useState } from "react"

import { RelationLines } from "@/components/relation-lines"
import type { Relation } from "@/finding-routes"
import { useElementRects } from "@/hooks/use-element-rects"

type Props = {
  relations: Relation[]
  /** The finding whose lines stand out while no other is hovered or focused. */
  selected?: number
  /** Those that lines lead to only faintly. */
  closed: ReadonlySet<number>
  /** The findings, each in an element with its number in `data-number`. */
  children: ReactNode
}

function numberAt({ target }: SyntheticEvent) {
  const item = (target as Element).closest<HTMLElement>("[data-number]")
  return item ? Number(item.dataset.number) : undefined
}

/** Draws the relations beside the findings. The pointer changes only the lines: long texts are slow to render. */
export function RelatedFindings({
  relations,
  selected,
  closed,
  children,
}: Props) {
  const area = useRef<HTMLDivElement>(null)
  const boxes = useElementRects(area, relations)
  const [hovered, setHovered] = useState<number>()
  const [focused, setFocused] = useState<number>()

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the events come from the findings
    <div
      ref={area}
      onPointerOver={(event) => setHovered(numberAt(event))}
      onPointerLeave={() => setHovered(undefined)}
      onFocus={(event) => setFocused(numberAt(event))}
      onBlur={() => setFocused(undefined)}
      className={cn("relative", relations.length > 0 && "md:pl-14")}
    >
      {children}
      {relations.length > 0 && (
        <div className="max-md:hidden">
          <RelationLines
            relations={relations}
            boxes={boxes}
            subject={hovered ?? focused ?? selected}
            closed={closed}
          />
        </div>
      )}
    </div>
  )
}
