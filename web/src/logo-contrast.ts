/** Enough for the average of a logo. */
const sampleSide = 64

/** The mean contrast below which a picture cannot be made out. */
const minContrast = 1.8

/** Whether the picture is transparent and too close to the surface behind the element to be seen. */
export function isLostOn(picture: CanvasImageSource, element: Element) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = sampleSide
  const context = canvas.getContext("2d", { willReadFrequently: true })
  if (!context) return false
  context.drawImage(picture, 0, 0, sampleSide, sampleSide)
  const { data } = context.getImageData(0, 0, sampleSide, sampleSide)

  const behind = surfaceLuminance(context, element)
  let isTransparent = false
  let contrasts = 0
  let visible = 0
  for (let at = 0; at < data.length; at += 4) {
    const alpha = data[at + 3] / 255
    if (alpha < 0.98) isTransparent = true
    contrasts += alpha * contrast(luminance(data, at), behind)
    visible += alpha
  }
  return isTransparent && visible > 0 && contrasts / visible < minContrast
}

/** Paints the nearest background, because a computed color can be in any notation. */
function surfaceLuminance(context: CanvasRenderingContext2D, element: Element) {
  for (let at = element.parentElement; at; at = at.parentElement) {
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = getComputedStyle(at).backgroundColor
    context.fillRect(0, 0, 1, 1)
    const { data } = context.getImageData(0, 0, 1, 1)
    if (data[3] > 0) return luminance(data, 0)
  }
  return 1
}

/** The relative luminance of WCAG. */
function luminance(data: Uint8ClampedArray, at: number) {
  const linear = (value: number) => {
    const share = value / 255
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  }
  return (
    0.2126 * linear(data[at]) +
    0.7152 * linear(data[at + 1]) +
    0.0722 * linear(data[at + 2])
  )
}

const contrast = (one: number, other: number) =>
  (Math.max(one, other) + 0.05) / (Math.min(one, other) + 0.05)
