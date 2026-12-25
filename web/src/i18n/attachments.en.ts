import type { AttachmentSource } from "@/api"

const titles: Record<AttachmentSource, string> = {
  challenge: "Challenge files",
  team: "Team files",
}

export const attachmentsEn = {
  titles,
  none: {
    challenge: "No files from the organizers.",
    team: "Nothing from the team yet.",
  } satisfies Record<AttachmentSource, string>,
  download: "Download",
  downloadNamed: (name: string, version: number) =>
    `Download ${name}, version ${version}`,
  versions: (count: number) =>
    count === 1 ? "1 version" : `${count} versions`,
  versionNumber: (version: number) => `Version ${version}`,
  copyHash: (name: string, version: number) =>
    `Copy SHA-256 of ${name}, version ${version}`,
  hashNotCopied: "Could not copy. The hash is selected; copy it manually.",
  ctfdTitle: "Listed on CTFd",
  ctfdNames:
    "Names only. Download these on CTFd; files with a Download button are stored here.",
}
