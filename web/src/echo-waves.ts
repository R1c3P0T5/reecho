// Fractions of the width and height, in calling order.
const stations = [
  { x: 0.16, y: 0.14 },
  { x: 0.86, y: 0.72 },
  { x: 0.1, y: 0.62 },
  { x: 0.66, y: 0.1 },
  { x: 0.34, y: 0.88 },
  { x: 0.92, y: 0.28 },
  { x: 0.62, y: 0.92 },
]

const secondsBetweenCalls = 9
const pixelsPerSecond = 85
const echoReach = 230

// The unlit dots are a CSS background with the same spacing.
const dotSpacing = 16
const dotRadius = 0.9
// A front narrower than two dots looks jagged and flickers.
const waveFront = 34
const waveTail = 80

const brightnessSteps = 24

type Wave = { x: number; y: number; radius: number; strength: number }

function wavesAt(seconds: number, width: number, height: number) {
  const callReach = Math.hypot(width, height) * 0.7
  const places = stations.map(({ x, y }) => ({ x: x * width, y: y * height }))
  const waves: Wave[] = []
  const latest = Math.floor(seconds / secondsBetweenCalls)

  for (let call = latest; call >= 0; call--) {
    const radius = (seconds - call * secondsBetweenCalls) * pixelsPerSecond
    if (radius > callReach + echoReach) break
    const caller = places[call % places.length]
    const strength = 0.85 * Math.max(0, 1 - radius / callReach) ** 0.7
    waves.push({ ...caller, radius, strength })

    for (const place of places) {
      if (place === caller) continue
      const distance = Math.hypot(place.x - caller.x, place.y - caller.y)
      const echoRadius = radius - distance
      if (distance > callReach || echoRadius < 0 || echoRadius > echoReach)
        continue
      waves.push({
        ...place,
        radius: echoRadius,
        strength: 0.8 * (1 - echoRadius / echoReach),
      })
    }
  }
  return waves
}

function brightnessAt(x: number, y: number, waves: Wave[]) {
  let brightness = 0
  for (const wave of waves) {
    // Math.hypot() is several times slower.
    const distance = Math.sqrt((x - wave.x) ** 2 + (y - wave.y) ** 2)
    const behind = wave.radius - distance
    const thickness = behind < 0 ? waveFront : waveTail
    if (Math.abs(behind) > 2 * thickness) continue
    brightness += wave.strength * Math.exp(-2 * (behind / thickness) ** 2)
  }
  return Math.min(1, brightness)
}

export function drawEchoWaves(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  seconds: number
) {
  const waves = wavesAt(seconds, width, height)
  // One path per brightness is far cheaper than one per dot.
  const paths = Array.from({ length: brightnessSteps + 1 }, () => new Path2D())

  for (let y = dotSpacing / 2; y < height; y += dotSpacing) {
    for (let x = dotSpacing / 2; x < width; x += dotSpacing) {
      const step = Math.round(brightnessAt(x, y, waves) * brightnessSteps)
      if (step === 0) continue
      paths[step].moveTo(x + dotRadius, y)
      paths[step].arc(x, y, dotRadius, 0, 2 * Math.PI)
    }
  }

  context.clearRect(0, 0, width, height)
  paths.forEach((path, step) => {
    context.globalAlpha = 0.7 * (step / brightnessSteps)
    context.fill(path)
  })
}
