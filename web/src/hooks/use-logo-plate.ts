import { useLayoutEffect, useState } from "react"
import { flushSync } from "react-dom"

import { isLostOn } from "@/logo-contrast"

type Picture = HTMLImageElement | HTMLCanvasElement

const darkScheme = matchMedia("(prefers-color-scheme: dark)")

/** Judges a picture once it is drawn, and again with every theme. Undefined until then. */
export function useLogoPlate() {
  const [picture, setPicture] = useState<Picture>()
  const [needsPlate, setNeedsPlate] = useState<boolean>()

  useLayoutEffect(() => {
    if (!picture) return
    const judge = () => setNeedsPlate(isLostOn(picture, picture))
    // Before the paint that shows the new theme.
    const judgeAtOnce = () => flushSync(judge)
    const theme = new MutationObserver(judgeAtOnce)
    theme.observe(document.documentElement, {
      attributeFilter: ["data-theme"],
    })
    darkScheme.addEventListener("change", judgeAtOnce)
    judge()
    return () => {
      theme.disconnect()
      darkScheme.removeEventListener("change", judgeAtOnce)
    }
  }, [picture])

  return [needsPlate, setPicture] as const
}
