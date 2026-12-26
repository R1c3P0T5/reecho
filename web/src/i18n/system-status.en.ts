import type { CTFdFailureReason, ProblemType } from "@/api"

const reasons: Record<CTFdFailureReason, string> = {
  credential_rejected: "CTFd rejected the credential",
  forbidden: "CTFd does not allow the account to read the challenges",
  redirected: "the address leads to another page",
  rate_limited: "CTFd limits the requests",
  server_error: "CTFd reported a server error",
  unexpected_response: "the address does not respond as CTFd does",
  too_large: "the answer of CTFd is too large",
  unreachable: "CTFd cannot be reached",
  address_not_allowed: "the address is not allowed",
  key_unavailable: "the server cannot read the credential",
  internal_error: "Reecho failed to sync",
}

const jobs: Record<string, string> = { platform_sync: "CTFd sync" }

const problemTitles: Record<ProblemType, string> = {
  low_space: "Little disk space",
  unusable_key: "Stored credentials cannot be opened",
  failing_sync: "CTFd sync keeps failing",
  stopped_job: "A background job has stopped",
  no_recent_backup: "No recent backup",
  single_administrator: "Only one system administrator",
  insecure_cookie: "Session cookies are sent over plain HTTP",
}

export const systemStatusEn = {
  title: "Status",
  detail: "Problems and facts of this server.",
  problems: "Problems",
  noProblems: "No problems.",
  problemTitles,
  lowSpace: (free: string, reserved: string) =>
    `${free} is free. Files are refused below ${reserved}.`,
  diskFull: "The disk or quota is full. Files are refused.",
  freeSpace: "Free disk space on the server.",
  unusableKey: (count: number) =>
    `The server key does not open ${count} stored CTFd ${count === 1 ? "credential" : "credentials"}.`,
  restoreKey:
    "Put back the server.key that sealed them, then restart the server.",
  failingSync: (team: string, reason: string) => `${team}: ${reason}.`,
  askCaptain: "Ask a captain of the team to check the CTFd connection.",
  readLog: "The log of the server process has the cause.",
  stoppedJob: "The CTFd connections are no longer synced.",
  restart: "Restart the server.",
  noBackup: "No complete backup.",
  oldBackup: (days: number) => `The last backup is ${days} days old.`,
  runBackup: "Run “reecho backup <directory>” on the server.",
  singleAdministrator:
    "Nobody else can manage the server if that account is lost.",
  addAdministrator: "Make a second account a system administrator.",
  insecureCookie: "Anyone on the network can read a session and take it over.",
  useHttps: "Serve over HTTPS and start without --insecure-cookie.",
  server: "Server",
  version: "Version",
  startedAt: "Started",
  flags: "Flags",
  disk: "Free disk space",
  diskOf: (free: string, total: string) => `${free} of ${total}`,
  unknown: "Unknown",
  database: "Database",
  files: "Files",
  lastBackup: "Last backup",
  never: "None",
  jobsTitle: "Background jobs",
  jobs,
  running: "Running",
  stopped: "Stopped",
  lastRun: "Last run",
  log: "Warnings and errors",
  logDetail:
    "The latest 100 since the start. Names, addresses and causes are left out; the log of the server process has them.",
  noLines: "No warnings or errors since the start.",
  warning: "Warning",
  error: "Error",
  reasons,
}
