import { cn } from "cn"
import { useCallback } from "react"

import { avatarClass } from "@/avatar"

/** The server tells what is wrong with a file that the browser cannot read. */
async function drawFile(file: File, canvas: HTMLCanvasElement) {
  const picture = await createImageBitmap(file).catch(() => undefined)
  if (!picture) return
  canvas.width = picture.width
  canvas.height = picture.height
  canvas.getContext("2d")?.drawImage(picture, 0, 0)
  picture.close()
}

type Props = { userId: string; file: File; className?: string }

/**
 * A picture that is not uploaded yet. Drawn on a canvas, because the content
 * security policy allows no address for the content of a file.
 */
export function ChosenPicture({ userId, file, className }: Props) {
  const draw = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (canvas) drawFile(file, canvas)
    },
    [file]
  )
  return (
    <span
      aria-hidden="true"
      className={cn(avatarClass(userId), "rounded-full", className)}
    >
      <canvas ref={draw} width={1} height={1} className="size-full" />
    </span>
  )
}
