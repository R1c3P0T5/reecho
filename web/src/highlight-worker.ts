import { createHighlighterCore, type LanguageInput } from "@shikijs/core"
import { createJavaScriptRegexEngine } from "@shikijs/engine-javascript"

import type { CodeLanguage } from "@/code-language"
import type { CodeKind, ColoredRange, HighlightJob } from "@/highlight"

const grammars: Record<CodeLanguage, LanguageInput> = {
  asm: () => import("@shikijs/langs/asm"),
  c: () => import("@shikijs/langs/c"),
  cpp: () => import("@shikijs/langs/cpp"),
  csharp: () => import("@shikijs/langs/csharp"),
  css: () => import("@shikijs/langs/css"),
  diff: () => import("@shikijs/langs/diff"),
  docker: () => import("@shikijs/langs/docker"),
  go: () => import("@shikijs/langs/go"),
  haskell: () => import("@shikijs/langs/haskell"),
  html: () => import("@shikijs/langs/html"),
  http: () => import("@shikijs/langs/http"),
  ini: () => import("@shikijs/langs/ini"),
  java: () => import("@shikijs/langs/java"),
  javascript: () => import("@shikijs/langs/javascript"),
  json: () => import("@shikijs/langs/json"),
  kotlin: () => import("@shikijs/langs/kotlin"),
  lua: () => import("@shikijs/langs/lua"),
  make: () => import("@shikijs/langs/make"),
  nix: () => import("@shikijs/langs/nix"),
  perl: () => import("@shikijs/langs/perl"),
  php: () => import("@shikijs/langs/php"),
  powershell: () => import("@shikijs/langs/powershell"),
  python: () => import("@shikijs/langs/python"),
  rust: () => import("@shikijs/langs/rust"),
  shellscript: () => import("@shikijs/langs/shellscript"),
  solidity: () => import("@shikijs/langs/solidity"),
  sql: () => import("@shikijs/langs/sql"),
  swift: () => import("@shikijs/langs/swift"),
  toml: () => import("@shikijs/langs/toml"),
  typescript: () => import("@shikijs/langs/typescript"),
  xml: () => import("@shikijs/langs/xml"),
  yaml: () => import("@shikijs/langs/yaml"),
}

/** The scopes of each kind. A scope without a kind ends the color of the text around it. */
const scopes: [CodeKind | undefined, string[]][] = [
  ["comment", ["comment", "punctuation.definition.comment"]],
  ["string", ["string", "storage.type.string", "markup.inserted"]],
  [
    "keyword",
    [
      "keyword",
      "storage",
      "entity.name.tag",
      "keyword.operator.expression",
      "keyword.operator.logical.python",
      "keyword.operator.new",
      "keyword.operator.word.mnemonic",
      "meta.diff.range",
    ],
  ],
  [
    "constant",
    [
      "constant",
      "support.constant",
      "storage.type.number",
      "keyword.other.unit",
    ],
  ],
  [
    "function",
    [
      "entity.name.function",
      "support.function",
      "support.type.property-name",
      "entity.name.tag.yaml",
      "entity.other.attribute-name",
    ],
  ],
  ["deleted", ["markup.deleted"]],
  [undefined, ["keyword.operator", "meta.embedded", "meta.interpolation"]],
]

// A theme can only tell colors, so each kind has one that stands for it.
const colorOf = (index: number) => `#${String(index + 1).padStart(6, "0")}`
const kindsByColor = new Map(scopes.map(([kind], i) => [colorOf(i), kind]))

const highlighter = createHighlighterCore({
  themes: [
    {
      name: "kinds",
      type: "dark",
      settings: [
        { settings: { foreground: "#000000", background: "#ffffff" } },
        ...scopes.map(([, scope], i) => ({
          scope,
          settings: { foreground: colorOf(i) },
        })),
      ],
    },
  ],
  langs: [],
  engine: createJavaScriptRegexEngine(),
})

/** A character beyond U+FFFF takes two places, and each half alone would not be seen as hidden. */
const wholeCharacter = (code: string, at: number) =>
  /[\uDC00-\uDFFF]/.test(code.charAt(at)) ? at + 1 : at

async function colorRanges({ code, language }: HighlightJob) {
  const shiki = await highlighter
  await shiki.loadLanguage(grammars[language])
  postMessage("started")
  const lines = shiki.codeToTokensBase(code, {
    lang: language,
    theme: "kinds",
    tokenizeMaxLineLength: 2000,
    // The deadline is the limit. This one would cut a line short, and the cut result would be cached.
    tokenizeTimeLimit: 0,
  })
  const ranges: ColoredRange[] = []
  for (const { content, offset, color = "" } of lines.flat()) {
    const kind = kindsByColor.get(color)
    if (!kind) continue
    const start = wholeCharacter(code, offset)
    const end = wholeCharacter(code, offset + content.length)
    const last = ranges.at(-1)
    if (last?.kind === kind && last.end === start) last.end = end
    else ranges.push({ start, end, kind })
  }
  return ranges
}

addEventListener("message", async ({ data }: MessageEvent<HighlightJob>) => {
  try {
    postMessage(await colorRanges(data))
  } catch {
    postMessage(null)
  }
})
