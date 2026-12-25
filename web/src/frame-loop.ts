/** Reads the layout and returns what to write. */
type Pass = () => () => void

const passes = new Set<Pass>()
let frame = 0

function run() {
  // Every read before the first write, so that a frame lays the page out once.
  for (const write of Array.from(passes, (read) => read())) write()
  frame = passes.size > 0 ? requestAnimationFrame(run) : 0
}

/** Runs `pass` on every frame, until the returned function is called. */
export function onEveryFrame(pass: Pass) {
  passes.add(pass)
  if (!frame) frame = requestAnimationFrame(run)
  return () => {
    passes.delete(pass)
  }
}
