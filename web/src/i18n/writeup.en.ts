import { maxWriteupBytes } from "@/api"

export const writeupEn = {
  title: "Writeup",
  heading: (challenge: string) => `Writeup: ${challenge}`,
  none: "Nobody has written it yet.",
  read: "Read",
  version: (version: number) => `Version ${version}`,
  write: "Write",
  missing: "Write something first.",
  present: "Saved version",
  open: "Open the writeup",
  savedMeanwhile: (name: string) =>
    `${name} saved a new version while you were writing. Your text stays as it is.`,
  // Keys are server error codes.
  errors: {
    invalid_writeup: `The writeup needs something to read and at most ${maxWriteupBytes / 1024} KiB.`,
  },
  copy: "Copy as Markdown",
  notCopied: "Could not copy. The text is selected below; copy it manually.",
}
