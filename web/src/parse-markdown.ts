import { Lexer, type Token, Tokenizer, type Tokens } from "marked"

// Without these limits, a hostile text of 64 KiB stalls the page.
const maxDepth = 10
const maxParagraphLength = 8192
const maxCells = 3000
const maxCodeBlocks = 500
const maxSearchedLength = 1_000_000

/** A letter or digit before an underscore makes it a part of the word. */
const wordEnd = /[\p{L}\p{N}]$/u

/** Marked searches the rest of the paragraph for the partner of each sign. */
class SearchBudget {
  private searched = 0

  /** Tells whether there was any left. */
  spend(length: number) {
    if (this.searched > maxSearchedLength) return false
    this.searched += length
    return true
  }
}

/** Leaves the text as it is where the nesting is too deep, or a paragraph too long or too full of signs. */
class LimitedLexer extends Lexer {
  private depth = 0
  private budget: SearchBudget

  constructor(budget: SearchBudget) {
    const tokenizer = new LimitedTokenizer(budget)
    super({ gfm: true, breaks: true, tokenizer })
    this.budget = budget
  }

  private nest<T extends Token[]>(src: string, tokens: T, lex: () => void) {
    if (this.depth === maxDepth) return addText(src, tokens)
    this.depth++
    lex()
    this.depth--
    return tokens
  }

  override blockTokens<T extends Token[]>(
    src: string,
    tokens = [] as unknown as T,
    clipped = false
  ) {
    return this.nest(src, tokens, () => super.blockTokens(src, tokens, clipped))
  }

  override inlineTokens(src: string, tokens: Token[] = []) {
    if (src.length > maxParagraphLength) return addText(src, tokens)
    // The searches for code and links take about a twentieth of the time.
    const signs = src.match(/[`[\\<]/g)?.length ?? 0
    if (!this.budget.spend((signs * src.length) / 20)) {
      return addText(src, tokens)
    }
    return this.nest(src, tokens, () => super.inlineTokens(src, tokens))
  }
}

/** Short rows are filled up with cells, so a small table can become huge. Counts at most a few more than `maxCells`. */
function countCells(src: string, columns: number) {
  let rows = 0
  for (let end = 0; end >= 0 && rows * columns <= maxCells; rows++) {
    end = src.indexOf("\n", end + 1)
    if (src[end + 1] === "\n") break
  }
  return rows * columns
}

/** Leaves the source as it is from the table that has too many cells, and after too many blocks of code. */
class LimitedTokenizer extends Tokenizer {
  private cells = 0
  private codeBlocks = 0
  private budget: SearchBudget

  constructor(budget: SearchBudget) {
    super()
    this.budget = budget
  }

  override emStrong(src: string, maskedSrc: string, prevChar = "") {
    if (src[0] !== "*" && (src[0] !== "_" || wordEnd.test(prevChar))) return
    return this.search(src, () => super.emStrong(src, maskedSrc, prevChar))
  }

  override del(src: string, maskedSrc: string, prevChar = "") {
    if (src[0] !== "~") return
    return this.search(src, () => super.del(src, maskedSrc, prevChar))
  }

  /** A sign that finds its partner costs little. */
  private search<T>(src: string, find: () => T | undefined) {
    if (!this.budget.spend(0)) return
    const found = find()
    if (!found) this.budget.spend(src.length)
    return found
  }

  override fences(src: string) {
    return this.countCodeBlock(() => super.fences(src))
  }

  override code(src: string) {
    return this.countCodeBlock(() => super.code(src))
  }

  private countCodeBlock(read: () => Tokens.Code | undefined) {
    if (this.codeBlocks === maxCodeBlocks) return
    const block = read()
    if (block) this.codeBlocks++
    return block
  }

  override table(src: string): Tokens.Table | undefined {
    if (this.cells > maxCells) return
    const [head] = /^[^\n]*\n[ |:-]+/.exec(src) ?? []
    const columns = head && super.table(head)?.header.length
    if (!columns) return
    this.cells += countCells(src, columns)
    return this.cells > maxCells ? undefined : super.table(src)
  }
}

function addText<T extends Token[]>(text: string, tokens: T) {
  tokens.push({ type: "text", raw: text, text })
  return tokens
}

export function parseMarkdown(text: string): Token[] {
  return new LimitedLexer(new SearchBudget()).lex(text)
}
