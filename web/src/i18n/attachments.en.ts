import {
  type AttachmentSource,
  maxAttachmentBytes,
  maxAttachmentNameLength,
  maxAttachmentVersions,
  maxTeamAttachmentBytes,
  maxUploadsOfUser,
  type NotStoredReason,
} from "@/api"

const fileLimit = `${maxAttachmentBytes / 1024 ** 2} MiB`
const teamLimit = `${maxTeamAttachmentBytes / 1024 ** 3} GiB`

const titles: Record<AttachmentSource, string> = {
  challenge: "Challenge files",
  team: "Team files",
}

export const attachmentsEn = {
  titles,
  upload: "Upload",
  onSave: "new version on save",
  newVersion: "New version",
  chooseFile: "Choose file",
  addFiles: "Add files",
  remove: "Remove",
  removeNamed: (name: string) => `Remove ${name}`,
  undoNamed: (name: string) => `Undo the new file of ${name}`,
  uploadTo: {
    challenge: "Upload challenge files",
    team: "Upload team files",
  } satisfies Record<AttachmentSource, string>,
  dropHint: (limit: string) =>
    `Or drop files here, up to ${limit} each. A file with the same name becomes a new version.`,
  dropNow: {
    challenge: "Drop to upload to challenge files.",
    team: (limit: string) =>
      `Drop to upload to team files, up to ${limit} each.`,
  },
  addsVersion: "Becomes a new version of the file with this name.",
  waiting: "Waiting",
  uploading: (percent: number) => `Uploading, ${percent}%`,
  progressOf: (name: string) => `Upload of ${name}`,
  cancelNamed: (name: string) => `Cancel the upload of ${name}`,
  retryNamed: (name: string) => `Try uploading ${name} again`,
  dismiss: "Dismiss",
  dismissNamed: (name: string) => `Dismiss ${name}`,
  unchanged: "Not added: the current version has the same content.",
  unchangedNamed: (name: string) =>
    `${name} not added: the current version has the same content.`,
  added: (name: string, version: number) =>
    version === 1 ? `${name} added.` : `${name}: version ${version} added.`,
  connectionLost: "Connection lost. Try again.",
  unreadable:
    "The file has changed or no longer exists since you selected it. Select it again.",
  folder: "Folders cannot be uploaded. Pack it into one file first.",
  notUploaded: (count: number) =>
    count === 1
      ? "A file was not uploaded"
      : `${count} files were not uploaded`,
  leave: {
    title: "Leave while files upload?",
    consequence:
      "Uploads continue, and you are notified if one fails. Closing or reloading the tab stops them.",
    stay: "Stay",
    leave: "Leave",
  },
  // Keys are server error codes.
  errors: {
    file_too_large: `The file is larger than ${fileLimit}.`,
    quota_exceeded: `No storage left: the files of a team can take ${teamLimit} together.`,
    file_name_taken:
      "A file with this name already exists. Delete that file first, then restore this one.",
    file_named_by_writeup:
      "The current writeup of this challenge refers to the file. Remove the reference first.",
    organizer_file_not_deletable:
      "A file from the organizers cannot be deleted.",
    too_many_attachment_versions: `This challenge has reached the limit of ${maxAttachmentVersions} file versions.`,
    too_many_uploads: `Your account has ${maxUploadsOfUser} uploads in progress already, in other tabs or through clients. Try again when one ends.`,
    invalid_attachment_name: `Reecho cannot store this file name. Use 1 to ${maxAttachmentNameLength} characters, without slashes, backslashes, line breaks or control characters.`,
    request_timeout: "The upload stalled or took over an hour. Try again.",
    bad_request: "The upload arrived incomplete. Try again.",
    unauthenticated: "Your session has ended. Log in, then try again.",
    internal_server_error:
      "The server could not store the file. Try again, or ask its administrator to look at the log.",
  },
  download: "Download",
  deleteNamed: (name: string) => `Delete ${name}`,
  deletedFiles: {
    title: "Deleted files",
    summary: (days: number) =>
      `Deleted by {actor}, permanently deleted in ${days === 1 ? "1 day" : `${days} days`}`,
    deletedAt: "Deleted",
    purgedAt: "Permanently deleted",
    restored: (name: string) => `${name} has been restored.`,
    gone: (name: string) => `${name} can no longer be restored.`,
    purge: "Delete permanently now",
    purging: "Deleting…",
    purgeTitle: "Delete this file permanently?",
    purgeConsequence:
      "All its versions are permanently deleted for the whole team. This cannot be undone.",
  },
  downloadNamed: (name: string, version: number) =>
    `Download ${name}, version ${version}`,
  versions: (count: number) => `${count} versions`,
  versionNumber: (version: number) => `Version ${version}`,
  copyHash: (name: string, version: number) =>
    `Copy SHA-256 of ${name}, version ${version}`,
  hashNotCopied: "Could not copy. The hash is selected; copy it manually.",
  openCTFd: "Open CTFd",
  notStored: {
    join: (sentences: string[]) => sentences.join(" "),
    outdated: (reason: string) =>
      `CTFd has a newer version; ${reason[0].toLowerCase()}${reason.slice(1)}`,
    wasOutdated: (reason: string) =>
      `CTFd had a newer version; ${reason[0].toLowerCase()}${reason.slice(1)}`,
    reasons: {
      pending: "Not downloaded yet",
      too_large: `Larger than ${fileLimit}`,
      quota_exceeded: `Team storage full (${teamLimit})`,
      too_many_versions: `Version limit reached (${maxAttachmentVersions})`,
      address_not_allowed: "Address not allowed",
      download_failed: "Download failed",
    } satisfies Record<NotStoredReason, string>,
    sync: {
      before: "",
      link: "Sync",
      after: " with CTFd to download what is pending or failed.",
    },
    upload:
      "A file downloaded from CTFd can be uploaded to this challenge under the same name.",
    uploadCopy:
      "A copy of a file can be uploaded to this challenge under the same name.",
    download: "Files over a limit can only be downloaded on CTFd.",
  },
}
