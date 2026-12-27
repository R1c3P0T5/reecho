import { type ReactNode, useContext, useState } from "react"

import type { AttachmentVersion } from "@/api"
import { EagerPictures } from "@/hooks/use-eager-pictures"

export type ImageSize = Pick<
  NonNullable<AttachmentVersion["image"]>,
  "width" | "height"
>

type Props = {
  /** Where this server serves the picture. */
  src: string
  size: ImageSize
  /** What the picture shows. */
  alt: string
  /** As in CSS. */
  width: number | string
  /** Stands in when the picture cannot be loaded. */
  fallback?: ReactNode
}

/** Keeps the room of the picture while it loads. */
export function StoredImage({ src, size, alt, width, fallback }: Props) {
  const [hasFailed, setHasFailed] = useState(false)
  const isEager = useContext(EagerPictures)
  if (hasFailed) return fallback
  return (
    <img
      src={src}
      alt={alt}
      loading={isEager ? "eager" : "lazy"}
      decoding="async"
      onError={() => setHasFailed(true)}
      // auto lets a photo that a browser turns upright keep its shape.
      style={{ aspectRatio: `auto ${size.width} / ${size.height}`, width }}
      className="block max-w-none print:break-inside-avoid"
    />
  )
}
