/** Twice the size of the largest place that shows a picture, for dense screens. */
const storedSide = 256

const acceptedTypes = ["image/png", "image/jpeg", "image/gif"]

/**
 * Cuts the middle square of the picture and shrinks it, so that a list of members stays light.
 * The new file holds no metadata, such as where a photo was taken.
 * A file that the browser cannot read stays as it is, and the server tells what is wrong with it.
 */
export async function preparePicture(file: File) {
  if (!acceptedTypes.includes(file.type)) return file
  const picture = await createImageBitmap(file).catch(() => undefined)
  if (!picture) return file
  const side = Math.min(picture.width, picture.height)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = Math.min(storedSide, side)
  const context = canvas.getContext("2d")
  if (context) context.imageSmoothingQuality = "high"
  context?.drawImage(
    picture,
    (picture.width - side) / 2,
    (picture.height - side) / 2,
    side,
    side,
    0,
    0,
    canvas.width,
    canvas.height
  )
  picture.close()
  const type = file.type === "image/jpeg" ? "image/jpeg" : "image/png"
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, type, 0.9)
  )
  return blob ? new File([blob], file.name, { type }) : file
}
