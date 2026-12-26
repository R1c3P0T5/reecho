/** The grammars that code is colored with. */
const languages = [
  "asm",
  "c",
  "cpp",
  "csharp",
  "css",
  "diff",
  "docker",
  "go",
  "haskell",
  "html",
  "http",
  "ini",
  "java",
  "javascript",
  "json",
  "kotlin",
  "lua",
  "make",
  "nix",
  "perl",
  "php",
  "powershell",
  "python",
  "rust",
  "shellscript",
  "solidity",
  "sql",
  "swift",
  "toml",
  "typescript",
  "xml",
  "yaml",
] as const

export type CodeLanguage = (typeof languages)[number]

const aliases: Record<string, CodeLanguage> = {
  "c#": "csharp",
  "c++": "cpp",
  bash: "shellscript",
  cc: "cpp",
  cjs: "javascript",
  cs: "csharp",
  cxx: "cpp",
  dockerfile: "docker",
  golang: "go",
  h: "c",
  hpp: "cpp",
  hs: "haskell",
  htm: "html",
  js: "javascript",
  jsx: "javascript",
  kt: "kotlin",
  makefile: "make",
  mjs: "javascript",
  mk: "make",
  nasm: "asm",
  patch: "diff",
  pl: "perl",
  ps: "powershell",
  ps1: "powershell",
  pwsh: "powershell",
  py: "python",
  python3: "python",
  rs: "rust",
  sage: "python",
  sagemath: "python",
  sh: "shellscript",
  shell: "shellscript",
  sol: "solidity",
  svg: "xml",
  ts: "typescript",
  tsx: "typescript",
  yml: "yaml",
  zsh: "shellscript",
}

const languagesByName = new Map<string, CodeLanguage>([
  ...languages.map((language) => [language, language] as const),
  ...Object.entries(aliases),
])

/** Reads the info string of a fence, of which the first word names the language. */
export function codeLanguageOf(info = "") {
  const [name] = info.trim().split(/\s/, 1)
  return languagesByName.get(name.toLowerCase())
}
