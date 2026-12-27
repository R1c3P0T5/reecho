import type { CodeLanguage } from "@/code-language"

export type CodeKind =
  "comment" | "string" | "keyword" | "constant" | "function" | "deleted"

export type ColoredRange = { start: number; end: number; kind: CodeKind }

export type HighlightJob = { code: string; language: CodeLanguage }

/** What the worker sends for a job: that the grammar is loaded, then the ranges, or null on failure. */
export type HighlightAnswer = "started" | ColoredRange[] | null

// The page stalls while it lays out the spans, for 0.6 s at 64 KiB. The deadline leaves time
// for the first block of C++, which takes 1.5 s while its patterns are compiled.
const maxCodeLength = 32 * 1024
const deadline = 4000
const loadDeadline = 30_000
const maxCachedLength = 1_000_000

type Listener = (ranges: ColoredRange[]) => void

const cache = new Map<string, ColoredRange[]>()
let cachedLength = 0
const failed = new Set<string>()
const listeners = new Map<string, Set<Listener>>()
/** The jobs that wait for the worker, the oldest first. */
const queue = new Map<string, HighlightJob>()
let worker: Worker | undefined
let running: string | undefined
let timer: number | undefined
const settling: (() => void)[] = []

export const highlightKey = (code: string, language?: CodeLanguage) =>
  language && code.length <= maxCodeLength ? `${language}\n${code}` : undefined

export const cachedRanges = (key: string) => cache.get(key)

function keep(key: string, ranges: ColoredRange[]) {
  cache.set(key, ranges)
  cachedLength += key.length
  for (const oldest of cache.keys()) {
    if (cachedLength <= maxCachedLength) return
    cache.delete(oldest)
    cachedLength -= oldest.length
  }
}

function finish(ranges: ColoredRange[] | null) {
  const key = running
  if (key === undefined) return
  clearTimeout(timer)
  running = undefined
  if (ranges) {
    keep(key, ranges)
    for (const listener of listeners.get(key) ?? []) listener(ranges)
  } else failed.add(key)
  runNext()
}

/** Only the end of the worker stops a regular expression that runs. */
function abandon() {
  worker?.terminate()
  worker = undefined
  finish(null)
}

function abandonAfter(delay: number) {
  clearTimeout(timer)
  timer = window.setTimeout(abandon, delay)
}

function startWorker() {
  const started = new Worker(
    new URL("./highlight-worker.ts", import.meta.url),
    { type: "module" }
  )
  started.onmessage = ({ data }: MessageEvent<HighlightAnswer>) => {
    // An answer can still arrive from a worker that was ended.
    if (worker !== started) return
    if (data === "started") abandonAfter(deadline)
    else finish(data)
  }
  started.onerror = abandon
  return started
}

function runNext() {
  if (running !== undefined) return
  const [next] = queue
  if (!next) {
    for (const settle of settling.splice(0)) settle()
    return
  }
  const [key, job] = next
  queue.delete(key)
  running = key
  worker ??= startWorker()
  worker.postMessage(job)
  abandonAfter(loadDeadline)
}

/** Calls the listener with the colored ranges of the code, unless coloring it fails. */
export function requestRanges(
  key: string,
  job: HighlightJob,
  listener: Listener
) {
  const cached = cache.get(key)
  if (cached) listener(cached)
  if (cached || failed.has(key)) return
  const waiting = listeners.get(key) ?? new Set()
  listeners.set(key, waiting.add(listener))
  if (running !== key) queue.set(key, job)
  runNext()
  return () => {
    waiting.delete(listener)
    if (waiting.size > 0) return
    listeners.delete(key)
    queue.delete(key)
  }
}

/** Resolves when no code waits for its colors. */
export function highlightingSettled() {
  return new Promise<void>((resolve) => {
    settling.push(resolve)
    runNext()
  })
}
