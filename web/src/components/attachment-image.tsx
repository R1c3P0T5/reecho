import { type ReactNode, useState } from "react"

import { type AttachmentVersion, attachmentImageAddress } from "@/api"

type Props = {
  attachmentId: string
  version: number
  size: NonNullable<AttachmentVersion["image"]>
  /** What the picture shows. */
  alt: string
  /** As in CSS. */
  width: number | string
  /** Stands in when the picture cannot be loaded. */
  fallback?: ReactNode
}

/** Keeps the room of the picture while it loads. */
export function AttachmentImage({
  attachmentId,
  version,
  size,
  alt,
  width,
  fallback,
}: Props) {
  const [hasFailed, setHasFailed] = useState(false)
  if (hasFailed) return fallback
  return (
    <img
      src={attachmentImageAddress(attachmentId, version)}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setHasFailed(true)}
      // auto lets a photo that a browser turns upright keep its shape.
      style={{ aspectRatio: `auto ${size.width} / ${size.height}`, width }}
      className="block max-w-none"
    />
  )
}
