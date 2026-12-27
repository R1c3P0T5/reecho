import { cn } from "cn"
import { useCallback, useState } from "react"

import {
  type Competition,
  competitionLogoAddress,
  ctftimeLogoAddress,
} from "@/api"
import { useLogoPlate } from "@/hooks/use-logo-plate"
import { initialOf } from "@/initial"

type Props = {
  competition: Pick<Competition, "id" | "logo">
  /** The size of the room, and where in it the logo stands. */
  className: string
}

/** The logo of a competition. A competition without one takes no room. */
export function CompetitionLogo({
  competition: { id, logo },
  className,
}: Props) {
  if (!logo) return null
  return (
    <LogoPicture
      key={logo}
      src={competitionLogoAddress(id, logo)}
      className={className}
    />
  )
}

type CTFtimeLogoProps = {
  teamId: string
  /** The number of the event. */
  number: number
  className: string
}

/** The logo of a CTFtime event, which the server fetches. */
export function CTFtimeLogo({ teamId, number, className }: CTFtimeLogoProps) {
  const src = ctftimeLogoAddress(teamId, number)
  return <LogoPicture key={src} src={src} className={className} />
}

/** A shadow, so that the plate moves nothing. The foreground is the opposite tone of every theme. */
const plate = "bg-foreground shadow-[0_0_0_3px] shadow-foreground"

/** Hidden until it is known whether it needs the plate. */
const lookOf = (needsPlate: boolean | undefined) =>
  cn(
    "max-h-full min-w-0 max-w-full rounded-sm object-contain",
    needsPlate === undefined && "invisible",
    needsPlate && plate
  )

type LogoPictureProps = {
  src: string
  className: string
  onFail?: () => void
}

function LogoPicture({ src, className, onFail }: LogoPictureProps) {
  const [hasFailed, setHasFailed] = useState(false)
  const [needsPlate, judge] = useLogoPlate()
  if (hasFailed) return null
  return (
    <span className={cn("flex shrink-0", className)}>
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        onLoad={({ currentTarget }) => judge(currentTarget)}
        onError={() => {
          setHasFailed(true)
          onFail?.()
        }}
        className={lookOf(needsPlate)}
      />
    </span>
  )
}

type LogoTileProps = {
  /** The name of the competition, whose first letter stands in for a logo. */
  name: string
  src: string | undefined
}

/** As wide with a logo as without one, so that names line up. */
export function LogoTile({ name, src }: LogoTileProps) {
  const [failedSrc, setFailedSrc] = useState<string>()
  if (!src || src === failedSrc) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          logoTile,
          "select-none bg-muted font-medium font-mono text-muted-foreground text-xl"
        )}
      >
        {initialOf(name)}
      </span>
    )
  }
  return (
    <LogoPicture
      key={src}
      src={src}
      onFail={() => setFailedSrc(src)}
      // A square logo keeps off the border.
      className={cn(logoTile, "overflow-hidden border px-0.5 py-1")}
    />
  )
}

/** Wider than high, as most logos are. */
const logoTile =
  "flex h-14 w-18 shrink-0 items-center justify-center rounded-md"

/** Twice the room of the logo in the edit form, for dense screens. */
const drawnWidth = 240
const drawnHeight = 96

/** Tells whether the browser could read the file. The server tells what is wrong with one. */
async function drawFile(file: File, canvas: HTMLCanvasElement) {
  const picture = await createImageBitmap(file).catch(() => undefined)
  if (!picture) return false
  const scale = Math.min(
    1,
    drawnWidth / picture.width,
    drawnHeight / picture.height
  )
  canvas.width = Math.max(1, Math.round(picture.width * scale))
  canvas.height = Math.max(1, Math.round(picture.height * scale))
  canvas.getContext("2d")?.drawImage(picture, 0, 0, canvas.width, canvas.height)
  picture.close()
  return true
}

/**
 * A file that is not uploaded yet. Drawn on a canvas, because the content
 * security policy allows no address for the content of a file.
 */
export function ChosenLogo({
  file,
  className,
}: {
  file: File
  className: string
}) {
  const [needsPlate, judge] = useLogoPlate()
  const draw = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return
      drawFile(file, canvas).then((isDrawn) => isDrawn && judge(canvas))
    },
    [file, judge]
  )
  return (
    // A canvas without a picture would take room, unlike an image.
    <span
      className={cn(
        "flex shrink-0",
        className,
        needsPlate === undefined && "hidden"
      )}
    >
      <canvas ref={draw} className={lookOf(needsPlate)} />
    </span>
  )
}
