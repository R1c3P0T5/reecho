import { highlightingSettled } from "@/highlight"

// What is not there by then is printed without: a picture as a gap, code without colors.
const longestWait = 20_000

/** Opens the print dialog once the pictures and code colors of the document are there. */
export async function printWhenReady(shown: HTMLElement) {
  const pictures = [...shown.querySelectorAll("img")]
  await Promise.race([
    Promise.all([
      Promise.allSettled(pictures.map((picture) => picture.decode())),
      highlightingSettled(),
    ]),
    new Promise((resolve) => setTimeout(resolve, longestWait)),
  ])
  // The colors and stand-ins for failed pictures are rendered first.
  await new Promise((resolve) => setTimeout(resolve, 100))
  // Gone when the reader has left the preview meanwhile.
  if (shown.isConnected) window.print()
}
