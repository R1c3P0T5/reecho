import type { KeyboardEvent, ReactNode } from "react"

import { ClaimBlock } from "@/components/claim-block"
import { lineTop, TimeRow } from "@/components/time-row"
import { type TimeScale, useTimeScale } from "@/hooks/use-time-scale"
import { packLines } from "@/pack-lines"
import type { TimedClaim } from "@/timed-claim"

const leastWidth = 4
/** A finger hits it. */
const leastTargetWidth = 24
/** From here on, a title is readable inside its block. */
const readableTitleWidth = 160
/** For the time left and enough of the title behind a short block. */
const leastOutsideSpace = 160
const timeLeftSpace = 128
/** An ended block that goes on longer behind the start of the next one keeps its own line. */
const mostCutTime = 20 * 60_000
const cutGap = 2

type Props = {
  label: ReactNode
  /** Names whose work it is to a screen reader. */
  actorName: string
  /** The oldest first. */
  claims: TimedClaim[]
  /** Stands on lines of its own, below the claims. */
  clientClaims?: TimedClaim[]
  /** Stands behind the present, where no work of the actor runs. */
  note?: ReactNode
}

/** The work of one actor. Work at the same time goes on further lines. */
export function ClaimRow({
  label,
  actorName,
  claims,
  clientClaims = [],
  note,
}: Props) {
  const scale = useTimeScale()
  const own = arrangeClaims(claims, scale)
  const ownLineCount = Math.max(1, own.lineCount)
  const clients = arrangeClaims(clientClaims, scale)
  const blocks = [
    ...own.blocks,
    ...clients.blocks.map((block) => ({
      ...block,
      line: block.line + ownLineCount,
    })),
  ]
  return (
    <TimeRow label={label} lineCount={ownLineCount + clients.lineCount}>
      {note && (
        <p
          className="absolute ml-2 whitespace-nowrap bg-background text-muted-foreground tabular-nums leading-6"
          style={{ left: scale.x(scale.present), top: lineTop(0) }}
        >
          {note}
        </p>
      )}
      {blocks.length > 0 && (
        <ul onKeyDown={moveBetweenBlocks}>
          {blocks.map(({ line, ...block }, at) => (
            <ClaimBlock
              key={block.timed.claim.id}
              {...block}
              actorName={actorName}
              top={lineTop(line)}
              isTabStop={at === blocks.length - 1}
            />
          ))}
        </ul>
      )}
    </TimeRow>
  )
}

function arrangeClaims(claims: TimedClaim[], scale: TimeScale) {
  const blocks = claims
    .filter(({ start, end }) => end > scale.from && start <= scale.until)
    .map((claim) => placeClaim(claim, scale))
  const { placed, lineCount } = packLines(
    blocks,
    (block) => [
      block.targetLeft,
      Math.max(block.targetLeft + block.targetWidth, endOf(block, scale.width)),
    ],
    cutShort
  )
  return {
    blocks: placed.map(({ item, line }) => ({ ...item, line })),
    lineCount,
  }
}

function placeClaim(
  timed: TimedClaim,
  { x, until, width: rowWidth }: TimeScale
) {
  const left = Math.max(0, x(timed.start))
  const width = Math.max(leastWidth, x(Math.min(timed.end, until)) - left)
  const isTitledOutside =
    timed.isRunning &&
    width < readableTitleWidth &&
    rowWidth - left - width > leastOutsideSpace
  const targetWidth = Math.max(leastTargetWidth, width)
  const centered = left - (targetWidth - width) / 2
  const targetLeft = Math.max(0, Math.min(centered, rowWidth - targetWidth))
  const isCut = false
  return { timed, left, width, targetLeft, targetWidth, isTitledOutside, isCut }
}

/** Ends a past block before the next one, where enough is left to press. */
function cutShort(
  block: ReturnType<typeof placeClaim>,
  next: ReturnType<typeof placeClaim>
) {
  const { timed, left } = block
  const room = next.targetLeft - cutGap - left
  if (
    timed.isRunning ||
    timed.start >= next.timed.start ||
    timed.end - next.timed.start > mostCutTime ||
    room < leastTargetWidth
  )
    return
  const width = Math.min(block.width, next.left - cutGap - left)
  const targetWidth = Math.max(leastTargetWidth, Math.min(width, room))
  return { ...block, width, targetLeft: left, targetWidth, isCut: true }
}

/** Where the text behind a block ends. */
function endOf(
  { timed, left, width, isTitledOutside }: ReturnType<typeof placeClaim>,
  rowWidth: number
) {
  if (isTitledOutside) return rowWidth
  return left + width + (timed.isRunning ? timeLeftSpace : 1)
}

/** A row is one stop for the Tab key, and the arrow keys lead through its blocks. */
function moveBetweenBlocks(event: KeyboardEvent<HTMLUListElement>) {
  const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
  if (!direction) return
  event.preventDefault()
  const blocks = [
    ...event.currentTarget.querySelectorAll<HTMLElement>("button"),
  ]
  const at = blocks.indexOf(document.activeElement as HTMLElement)
  blocks[at + direction]?.focus()
}
