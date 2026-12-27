import { maxWriteupBytes } from "@/api"

export const writeupEn = {
  title: "Writeup",
  heading: (challenge: string) => `Writeup: ${challenge}`,
  none: "No writeup yet.",
  read: "Read",
  version: (version: number) => `Version ${version}`,
  write: "Write",
  writeNew: "Write writeup",
  incompleteSolves: (count: number) => `${count} solved, not complete`,
  noneCollected: "No writeups for solved challenges yet.",
  readSaved: "Read writeup",
  continueWriting: "Continue writeup",
  complete: "Complete",
  markComplete: "Mark as complete",
  markingComplete: "Marking…",
  notMarked:
    "A newer version was saved meanwhile, so it was not marked. Read it, then mark it again.",
  reopen: "Reopen",
  reopening: "Reopening…",
  missing: "Enter some text.",
  present: "Saved version",
  open: "Open the writeup",
  savedMeanwhile: (name: string) =>
    `${name} saved a new version while you were writing. Your text stays as it is.`,
  // Keys are server error codes.
  errors: {
    invalid_writeup: `The writeup cannot be empty and can be at most ${maxWriteupBytes / 1024} KiB.`,
    not_text: "This file is not text, so its content cannot be inserted.",
    challenge_unsolved: "The challenge is no longer solved.",
    writeup_author_assigned: "Another member is the writer now.",
  },
  pasteHint: (keys: string) =>
    `Press ${keys} to paste a screenshot, or drop files. Drop a .md with its images to import it.`,
  dropNow: "Drop to upload or import.",
  import: {
    hasText: "The writeup already has text",
    replace: "Replace text",
    append: "Append",
    chooseFiles: "Choose files",
    oneDocument: "Import one .md at a time.",
    unreadable: (name: string) =>
      `${name} was not imported: it is not UTF-8 text, or it is larger than 1 MiB.`,
    skipped: (count: number) =>
      count === 1
        ? "A file that the text does not name was not uploaded."
        : `${count} files that the text does not name were not uploaded.`,
    missing: (count: number) =>
      count === 1
        ? "A file is missing. Drop it here."
        : `${count} files are missing. Drop them here.`,
  },
  insert: "Insert",
  insertNamed: (name: string) => `Insert ${name}`,
  insertContent: "Insert content",
  insertContentOf: (name: string) => `Insert the content of ${name}`,
  showClosed: (count: number) => `Show ${count} closed`,
  hideClosed: "Hide closed",
  copy: "Copy as Markdown",
  versions: "Versions",
  versionOf: (version: number, latest: number) =>
    `Version ${version} of ${latest}, not the current one`,
  current: "Current version",
  restore: "Restore this version",
  restoring: "Restoring…",
  notRestored:
    "A newer version was saved meanwhile, so nothing was restored. Read it, then restore again.",
  notCopied: "Could not copy. The text is selected below; copy it manually.",
  list: {
    title: "Writeups",
    tabs: { challenges: "Challenges", preview: "Preview" },
    download: "Download zip",
    print: "Print",
    preparingPrint: "Preparing…",
    printTitle: (competition: string) => `${competition} writeups`,
    writer: "Writer",
    writerIs: (name: string) => `Writer: ${name}`,
    noWriter: "No writer",
    writerOf: (challenge: string, writer: string) => `${writer}, ${challenge}`,
    defaultWriter: "Return to default",
    writerNotChanged: "Writer not changed.",
    contents: "Contents",
    filter: "Filter challenges",
    filters: {
      solved: "Solved",
      left_to_me: "Mine to write",
      all: "All",
    },
    groups: {
      missing: "Not written",
      writing: "In progress",
      complete: "Complete",
      unsolved: "Unsolved",
    },
    columns: {
      category: "Category",
      challenge: "Challenge",
      points: "Points",
      writer: "Writer",
      lastEdit: "Last edit",
    },
    completed: "Complete",
    byClientsOnly: "By clients only",
    unassigned: "Unassigned",
    assignToMe: "Assign to me",
    assignToMeOf: (challenge: string) => `Assign to me, ${challenge}`,
    actionOf: (action: string, challenge: string) => `${action}, ${challenge}`,
    nothingSolved: "No solved challenges yet.",
    nothingLeftToMe: "Nothing left for me to write.",
    unsolvedNotListed: (count: number) => `${count} unsolved, not listed`,
  },
}
