import { useEffect, useRef } from "react"

import { drawEchoWaves } from "@/echo-waves"

const stillMoment = 7

function animate(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d")
  if (!context) return
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)")
  const darkScheme = matchMedia("(prefers-color-scheme: dark)")
  const start = performance.now()
  let frame = 0

  function draw() {
    cancelAnimationFrame(frame)
    if (!context) return
    const { clientWidth, clientHeight } = canvas
    const seconds = (performance.now() - start) / 1000
    context.fillStyle = getComputedStyle(canvas).color
    drawEchoWaves(
      context,
      clientWidth,
      clientHeight,
      reducedMotion.matches ? stillMoment : seconds
    )
    if (!reducedMotion.matches) frame = requestAnimationFrame(draw)
  }

  const resize = new ResizeObserver(() => {
    canvas.width = canvas.clientWidth * devicePixelRatio
    canvas.height = canvas.clientHeight * devicePixelRatio
    context.scale(devicePixelRatio, devicePixelRatio)
    draw()
  })
  resize.observe(canvas)
  reducedMotion.addEventListener("change", draw)
  darkScheme.addEventListener("change", draw)

  return () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
    reducedMotion.removeEventListener("change", draw)
    darkScheme.removeEventListener("change", draw)
  }
}

export function LoginBackground() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => (canvas.current ? animate(canvas.current) : undefined), [])
  return (
    <div
      aria-hidden="true"
      className="mask-[radial-gradient(330px_238px_at_50%_46%,transparent_66%,black)] -z-10 fixed inset-0 bg-[radial-gradient(circle,--alpha(var(--foreground)/13%)_0.9px,transparent_1.2px)] bg-size-[16px_16px]"
    >
      <canvas ref={canvas} className="size-full" />
    </div>
  )
}
