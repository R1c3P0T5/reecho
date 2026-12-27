import {
  type AnnouncementsFailureReason,
  type Challenge,
  type CTFdSyncResult,
  maxApiTokensOfMember,
  maxCommentBytes,
  maxDescriptionBytes,
  maxFindingBodyBytes,
  maxInviteUses,
  maxPoints,
  maxSyncMinutes,
  minPasswordLength,
} from "@/api"
import { announcementsEn } from "@/i18n/announcements.en"
import { attachmentsEn } from "@/i18n/attachments.en"
import { challengeVersionsEn } from "@/i18n/challenge-versions.en"
import { ctftimeEn } from "@/i18n/ctftime.en"
import { systemStatusEn } from "@/i18n/system-status.en"
import { writeupEn } from "@/i18n/writeup.en"

export const en = {
  loading: "Loading",
  retry: "Try again",
  skipToContent: "Skip to content",
  logIn: "Log in",
  loggingIn: "Logging in",
  logInTo: (host: string) => `Log in to ${host}`,
  logOut: "Log out",
  logOutFailed: "Could not log out.",
  frontendUpdated: "Reecho has been updated.",
  reload: "Reload",
  reloadRefused:
    "Not reloaded, because unsent input or an upload would be lost.",
  sessionEnded: "Your session has ended. Log in again.",
  sessionFailed: "Could not open Reecho",
  name: "Name",
  nameMissing: "Enter your name.",
  passwordMissing: "Enter your password.",
  currentPasswordMissing: "Enter your current password.",
  passwordTooShort: `Use at least ${minPasswordLength} characters.`,
  password: "Password",
  currentPassword: "Current password",
  newPassword: "New password",
  newPasswordHint: `At least ${minPasswordLength} characters.`,
  showPassword: (label: string) => `Show ${label.toLowerCase()}`,
  hidePassword: (label: string) => `Hide ${label.toLowerCase()}`,
  saving: "Saving",
  requiredChange: {
    title: "Set a new password",
    reason: "This password is temporary. Replace it to continue.",
    submit: "Save and continue",
  },
  noResponse: (host: string) =>
    `No response from ${host}. Check that Reecho is running.`,
  unexpectedResponse: (httpStatus: number) =>
    `Unexpected response, HTTP ${httpStatus}. Check the Reecho or proxy log.`,
  // Keys are server error codes.
  errors: {
    ...announcementsEn.errors,
    ...writeupEn.errors,
    ...attachmentsEn.errors,
    ...ctftimeEn.errors,
    session_not_kept:
      "The browser did not keep the login session. Open Reecho over HTTPS and log in there.",
    wrong_credentials: "Wrong name or password.",
    wrong_password: "The current password is wrong.",
    invalid_password: `The password is too short or too long. Use at least ${minPasswordLength} characters and at most 1024 bytes.`,
    password_reused: "Choose a password that differs from the current one.",
    invalid_title:
      "Use 1 to 64 characters. At least one must be visible, and none may be a control character.",
    invalid_handle:
      "Use 1 to 32 letters, digits, dots, dashes or underscores, and not just one or two dots.",
    handle_taken: "This URL name is taken. Choose another one.",
    version_conflict:
      "Someone else has changed this. Copy what you want to keep, then close this and open it again.",
    invalid_token_expiry: "The token must expire in the future.",
    token_limit_reached: `You already have ${maxApiTokensOfMember} active API tokens in this team. Revoke one first.`,
    competition_not_found: "The team no longer has this competition.",
    invalid_team_size: "Enter a whole number from 1 to 10000.",
    invalid_weight: "Enter a number from 0 to 100 with at most two decimals.",
    invalid_flag_format:
      "Use at most 100 characters, without line breaks or control characters.",
    invalid_website:
      "Enter an address that starts with https:// or http://, without spaces or a user name, of at most 2000 characters.",
    invalid_ctftime_url:
      "Enter the address of an event, like https://ctftime.org/event/1234.",
    invalid_links:
      "Use at most 64 characters for a name. An address starts with https:// or http://, has no spaces or user name, and at most 2000 characters.",
    invalid_profile_links:
      "At most 4 links, each a different address that starts with https:// or http://, without spaces or a user name.",
    invalid_discord_name:
      "A Discord user name has 2 to 32 letters a-z, digits, underscores and periods, without two periods in a row.",
    invalid_bio:
      "A bio can have at most 160 characters and no control characters.",
    invalid_picture:
      "The picture must be a PNG, JPEG or still GIF of at most 1024 pixels on a side.",
    picture_too_large: "A picture can have at most 2 MiB.",
    invalid_logo:
      "The logo must be a PNG, JPEG or still GIF of at most 40 megapixels.",
    logo_too_large: "A logo can have at most 2 MiB.",
    invalid_times: "The end must be after the start.",
    action_not_allowed: "Only a captain of the team can do this.",
    own_account: "Use the account page for your own account.",
    last_administrator:
      "The server needs a system administrator. Make another account one first.",
    account_disabled: "This account is disabled.",
    unusable_reset_link: "This link no longer works.",
    last_captain:
      "A team needs at least one captain. Make another member captain first, or delete the team.",
    invalid_invite_limits: `Use a number from 1 to ${maxInviteUses}, and an expiry within 30 days.`,
    unusable_invite:
      "This invite no longer works. Ask a captain of the team for a new one.",
    already_logged_in: "You are already logged in.",
    already_member: "You are already in this team.",
    name_taken: "This name is taken. Choose another one.",
    invalid_name:
      "Use 1 to 32 letters, digits, dots, dashes or underscores, and not just one or two dots.",
    not_found: "It no longer exists, or you are no longer in the team.",
    too_many_requests: "Too many attempts. Wait a minute, then try again.",
    busy: "The server is busy. Try again in a moment.",
    server_stopping:
      "The server is shutting down. Try again when it is back up.",
    disk_space_low:
      "The server is low on disk space and takes no files for now. Ask its administrator to free disk space. Text is still saved.",
    disk_full:
      "Not saved: the disk of the server is full. Keep a copy of your text, and ask the administrator to free disk space.",
    invalid_platform_url:
      "Enter a web address, such as ctf.example.com, without a user name.",
    invalid_platform_credential:
      "Copy the value alone, without spaces, quotes, commas or semicolons.",
    invalid_sync_interval: `Enter a whole number from 1 to ${maxSyncMinutes}.`,
    platform_connection_not_found:
      "The connection has been removed. Reload the page to see the current state.",
    platform_sync_running: "A sync is already running. Try again in a moment.",
    too_many_platform_syncs:
      "The server is syncing other competitions. Try again in a minute.",
    platform_connection_changed:
      "The connection to CTFd changed during the sync, which then stopped. Sync again.",
    platform_connection_replaced:
      "Not saved: the connection changed while you were here. Read the notice above, then save again.",
    managed_by_platform:
      "CTFd manages this challenge now, so its details come from CTFd and cannot be edited here.",
    managed_challenge_not_deletable:
      "CTFd manages this challenge now, so it cannot be deleted. Close it instead.",
    server_key_missing:
      "The server lacks the key that protects credentials. Ask its administrator to restore server.key in the data directory.",
    already_managed_by_platform:
      "CTFd already manages this challenge. Reload the page to see the current state.",
    platform_challenge_not_found:
      "The challenge from CTFd is no longer here. Sync again, then check the list.",
    platform_duplicate_in_use:
      "Someone has already worked on the challenge from CTFd, and Reecho does not merge the two. Keep that one, and close or delete this one.",
    platform_credential_rejected:
      "CTFd, or a proxy in front of it, rejected the credential. Check that it is complete and has not expired, or create a new one.",
    platform_forbidden:
      "CTFd does not allow the account to read the challenges. That is normal before the start and after the end; while the competition runs, check the account on CTFd.",
    platform_team_required:
      "The account has no team on CTFd, which shows the challenges only to teams. Join a team there, then connect again.",
    platform_redirected:
      "The address leads to another page. Check that CTFd is set up there and that the account has joined a team.",
    platform_rate_limited:
      "CTFd limits the number of requests. Wait a few minutes, or use a longer interval.",
    platform_server_error:
      "CTFd reported a server error. Try again later, and tell the organizers if it stays that way.",
    platform_unexpected_response:
      "The address does not respond as CTFd does. Check that it is the front page of the CTFd.",
    platform_too_large:
      "The response of CTFd is larger than Reecho reads. Tell the administrator of the server.",
    platform_unreachable:
      "Reecho cannot reach the address. Check the spelling and that CTFd is running.",
    platform_address_not_allowed:
      "The server does not connect to this address. Ask the administrator of the server to allow its network with --platform-network.",
    platform_key_unavailable:
      "The server cannot read the stored credential. A captain can enter it again; if that fails, ask the administrator of the server to restore server.key.",
    platform_internal_error:
      "Reecho itself failed to sync. Ask the administrator of the server to look at its log.",
    invalid_challenge_name:
      "Use 1 to 100 characters. At least one must be visible, and none may be a control character.",
    invalid_category: "Use at most 100 characters and no control characters.",
    invalid_author: "Use at most 200 characters and no control characters.",
    invalid_points: `Enter a whole number from 0 to ${maxPoints}, or leave it empty.`,
    invalid_connection: "Use at most 500 characters and no control characters.",
    invalid_description: `The description is longer than ${maxDescriptionBytes / 1024} KiB.`,
    others_working:
      "Others are working on this challenge. End your own work, or ask them or a captain.",
    state_changed:
      "Someone else moved this challenge first. Check where it is now, then try again.",
    invalid_finding_title:
      "Use 1 to 200 characters. At least one must be visible, and none may be a control character.",
    invalid_finding_body: `The text is longer than ${maxFindingBodyBytes / 1024} KiB.`,
    invalid_flag:
      "Use 1 to 1,000 characters. At least one must be visible, and none may be a control character.",
    flag_limit_reached:
      "This challenge has reached the flag limit: 100 to check, or 1,000 in all.",
    invalid_flag_note: "Use up to 500 characters for the note.",
    flag_changed:
      "Someone else has changed the status of this flag. Review it.",
    invalid_based_on: "Choose earlier findings of this challenge.",
    too_many_findings: "This challenge has reached the limit of 500 findings.",
    finding_not_open:
      "Someone judged this finding while you were editing. Only an open finding can be edited, so reopen it first.",
    verdict_note_required: "Enter a reason.",
    invalid_verdict_note:
      "Use at most 500 characters and no control characters.",
    invalid_verdict: "The finding has this status already.",
    undo_not_allowed:
      "Undo is possible only within 10 minutes, before the finding changes or gets a comment.",
    invalid_duplicate: "Choose another finding that is not a duplicate itself.",
    too_many_comments:
      "This challenge has reached the limit of 2,000 comments.",
    too_many_mentions: "Mention at most 10 members.",
    invalid_comment: `Enter some visible text, at most ${maxCommentBytes / 1024} KiB.`,
    finding_not_found: "There is no such finding on this challenge.",
    invalid_claim_note: "Use at most 200 characters and no control characters.",
    invalid_claim_result:
      "Use at most 200 characters and no control characters.",
    invalid_claim_minutes: "Choose from 5 minutes to 4 hours.",
    challenge_finished: "This challenge is already solved or closed.",
    invalid_team_claim_minutes: "Enter from 15 to 1440 minutes.",
    claim_ended: "This work has ended. Start work again to continue.",
    invalid_state_note: "Use at most 200 characters and no control characters.",
    state_note_required: "Enter a reason.",
    forbidden:
      "The server took this for a request from another site. Check that the proxy keeps the Host header.",
  },
  nameUnchanged: "Same as your current name. Enter a new one.",
  changeName: "Change name",
  nameChangeEffect:
    "This is your login name. Past activity will show the new name, and others can take the old one.",
  changePassword: "Change password",
  passwordChangeEffect: "Changing it logs you out everywhere else.",
  apiTokensKept: "API tokens keep working.",
  reviewApiTokens: "Review API tokens",
  passwordChanged: "Password changed. You are logged out everywhere else.",
  close: "Close",
  menu: "Menu",
  openMenu: "Open menu",
  account: "Account",
  accountOf: (user: string) => `Account of ${user}`,
  role: "Role on this server",
  administrator: "System administrator",
  user: "User",
  settings: "Settings",
  settingsGroups: { personal: "Personal", system: "System" },
  preferences: "Preferences",
  apiTokensPage: "API tokens",
  apiTokensNeedTeam: "API tokens need a team.",
  mainNavigation: "Main",
  pageNotFound: {
    title: "Page not found",
    detail:
      "There is no page at this URL, or it belongs to a team that you are not in.",
  },
  noEvents: "No entries yet.",
  showOlderEvents: "Show older",
  systemStatus: systemStatusEn,
  forgottenPassword:
    "A system administrator can make a link to reset a forgotten password.",
  users: {
    title: "Users",
    you: " (you)",
    administrator: "System administrator",
    disabled: "Disabled",
    noTeam: "No team",
    columns: {
      name: "Name",
      teams: "Teams",
      invitedBy: "Invited by",
      created: "Created",
      lastLogin: "Last login",
      actions: "Actions",
    },
    neverLoggedIn: "Never logged in",
    yourPassword: "Your password",
    resetLink: {
      action: "Password reset link",
      title: "Create a password reset link?",
      consequence:
        "It works once, for one hour, and ends an earlier link. Using it logs the account out everywhere; its API tokens stay.",
      confirm: "Create link",
      pending: "Creating",
      createdTitle: "Password reset link",
      created: "Send it to the user. It is shown only once.",
      link: "Link",
    },
    disable: {
      action: "Disable",
      title: "Disable this account?",
      consequence:
        "It is logged out, cannot log in, and its API tokens stop working until it is enabled again.",
      onlyCaptainOf: (teams: string) => `It is the only captain of ${teams}.`,
      pending: "Disabling",
    },
    enable: {
      action: "Enable",
      title: "Enable this account?",
      consequence: "It can log in again, and its API tokens work again.",
      pending: "Enabling",
    },
    addAdministrator: {
      action: "Make administrator",
      title: "Make this account a system administrator?",
      consequence:
        "It can manage every account on this server, including yours.",
      pending: "Saving",
    },
    removeAdministrator: {
      action: "Remove administrator",
      title: "Remove the system administrator role?",
      consequence: "It can no longer manage this server.",
      pending: "Removing",
    },
    revokeApiTokens: {
      action: "Revoke API tokens",
      title: "Revoke every API token of this account?",
      consequence:
        "Its clients lose access at once in every team, and their work on challenges ends. What they wrote stays.",
      pending: "Revoking",
    },
  },
  resetPassword: {
    title: "Reset password",
    detail: "Choose a new password for this account.",
    submit: "Set password",
    pending: "Saving",
    doneTitle: "Password changed",
    done: "Log in with the new password.",
    logIn: "Log in",
    missingTitle: "Open the reset link again",
    missing:
      "This page does not keep the link, and reloading does not restore it. Open the whole link that you were sent.",
    unusableTitle: "This link does not work",
    unusable:
      "It has expired, was used or was replaced. Ask a system administrator for a new one.",
  },
  systemLog: {
    title: "System log",
    detail:
      "What happened to the accounts on this server and which teams were deleted, restored or permanently deleted. Accounts appear under their current names. Each client address is cleared after 180 days, and commands on the server have none. Changes inside a team are in the activity of that team, and errors of the program are on the status page.",
    filter: "Show",
    filters: {
      all: "All",
      failed_logins: "Failed logins",
      account_changes: "Accounts",
      team_changes: "Teams",
    },
    address: "Client address",
    // {actor}, {subject}, {inviter}, {from} and {to} stand for names.
    sentences: {
      backedUp: "A backup of the server was made",
      accountCreated: "The account {subject} was created on the server",
      signedUp: "{subject} signed up, invited by {inviter}",
      loggedIn: "{subject} logged in",
      loginRefused: "Login as {subject} refused: wrong password",
      disabledLoginRefused: "Login as {subject} refused: account disabled",
      unknownLoginRefused: "Login refused: no account had the name entered",
      loggedOut: "{subject} logged out",
      sessionEnded: "{subject} logged out another of their devices",
      passwordChanged: "{subject} changed their password",
      passwordChangeRefused:
        "Password change by {subject} refused: wrong current password",
      passwordReset: "The password of {subject} was reset on the server",
      renamed: "{from} changed their name to {to}",
      profileChanged: "{subject} changed their profile",
      passwordResetByLink: "{subject} reset their password with a link",
      resetLinkCreated: "A password reset link was made for {subject}",
      accountDisabled: "The account {subject} was disabled",
      accountEnabled: "The account {subject} was enabled",
      administratorAdded: "{subject} was made a system administrator",
      administratorRemoved: "{subject} is no longer a system administrator",
      apiTokensRevoked: "Every API token of {subject} was revoked",
      accountChangeRefused:
        "Change to the account {subject} refused: wrong password",
      renameRefused: "Name change by {subject} refused: wrong password",
      teamDeleted:
        "{actor} deleted the team {team} (URL name {handle}). Members: {members}. Competitions: {competitions}.",
      teamRestored:
        "{actor} restored the team {team} (URL name {handle}). Members: {members}. Competitions: {competitions}.",
      teamPurged:
        "The deleted team {team} (URL name {handle}) was permanently deleted. Members: {members}. Competitions: {competitions}.",
      unknownAbout: "Unrecognized event, about {subject}",
      unknown: "Unrecognized event",
      nowNamed: ", now {subject}",
      doneBy: " (by {actor})",
    },
  },
  sessions: {
    title: "Logged-in devices",
    current: "This device",
    loggedIn: "Logged in",
    browserOnSystem: (browser: string, system: string) =>
      `${browser} on ${system}`,
    unknownBrowserOnSystem: (system: string) =>
      `Unrecognized browser on ${system}`,
    unknownDevice: "Unrecognized device",
    noOthers: "No other device is logged in.",
    deviceSince: (device: string, time: string) =>
      `${device}, logged in ${time}`,
    ending: "Logging out",
    deviceCount: (count: number) =>
      `${count} ${count === 1 ? "device" : "devices"}`,
    end: {
      title: "Log out this device?",
      consequence: "It must log in again to use Reecho.",
    },
    endOthers: {
      button: "Log out all others",
      title: (count: number): string =>
        count === 1
          ? "Log out the other device?"
          : "Log out all other devices?",
      consequence: (count: number) =>
        `${count === 1 ? "It" : "Each of them"} must log in again. This device stays logged in.`,
    },
  },
  language: "Language",
  sidebar: {
    label: "Sidebar",
    expanded: "Always expanded",
    hover: "Expand on hover",
    collapsed: "Always collapsed",
    expand: "Expand sidebar",
    collapse: "Collapse sidebar",
    triggers: { button: "With a button", hover: "On hover" },
  },
  recentCompetitions: "Recent competitions",
  toHome: "Go to the home page",
  noCompetitions: "No competitions yet.",
  phase: {
    unscheduled: "No start time",
    upcoming: "Upcoming",
    running: "Running",
    over: "Ended",
  },
  solvedOf: (solved: number, total: number) => `${solved} / ${total} solved`,
  starts: "Starts",
  ends: "Ends",
  noTeam: {
    title: "No team yet",
    detail:
      "Competitions belong to a team. Create one, or open an invite link from the captain of an existing team.",
  },
  cancel: "Cancel",
  create: "Create",
  creating: "Creating",
  newTeam: "New team",
  teamName: "Team name",
  teamNameMissing: "Enter a team name.",
  handle: "URL name",
  handleRule: "1 to 32 letters, digits, dots, dashes or underscores.",
  handleMissing: "Enter a URL name.",
  teamUrl: (handle: string) => `URLs of the team start with /teams/${handle}.`,
  competitionUrl: (path: string) => `The URL of the competition is ${path}.`,
  changedCompetitionUrl: (path: string) =>
    `The URL of the competition is ${path}. If you change this, links with the old name stop working.`,
  changedTeamUrl: (handle: string) =>
    `URLs of the team start with /teams/${handle}. If you change this, old links stop working.`,
  save: "Save",
  edit: "Edit",
  actionsFor: (name: string) => `Actions for ${name}`,
  ctfd: {
    origin: {
      from: "From CTFd",
      open: "Open on CTFd",
      locked: "Locked on CTFd",
      missing: "No longer listed on CTFd",
    },
    title: "CTFd connection",
    none: {
      title: "This competition is not connected to CTFd.",
      benefit:
        "A connection keeps the challenges up to date: name, category, points, text and hints, and whether they are solved. It also adds the announcements of the organizers.",
      askCaptain: "A captain of the team can set it up.",
      connect: "Connect to CTFd",
    },
    serverKeyMissing: {
      title: "The server cannot store or use CTFd credentials.",
      remedy:
        "It has lost the key that seals them. Its administrator has to restore server.key in the data directory and restart Reecho. If the file cannot be recovered, every CTFd connection on the server has to be removed first, so that a new key can be made.",
    },
    changedElsewhere: (url: string) =>
      `Someone else changed the connection, which now goes to ${url}. Saving replaces it with what is in this form.`,
    removedElsewhere:
      "Someone else removed the connection. Saving connects again with what is in this form.",
    sync: "Sync",
    syncNow: "Sync now",
    syncing: "Syncing",
    healthy: "The last sync succeeded.",
    failing: "The last sync failed.",
    failingLink: "CTFd connection, sync is failing",
    untried: "No sync yet.",
    lastSuccess: "Last success",
    lastFailure: "Last failure",
    nextSync: "Next sync",
    never: "None yet",
    next: {
      due: "Shortly",
      stopped:
        "Stopped until a captain enters a new credential or a manual sync succeeds",
      over: "None, the competition is over",
    },
    syncFailed: "This sync failed.",
    result: ({
      added,
      linked,
      updated,
      missing,
      skipped,
      announcements,
    }: CTFdSyncResult) => {
      const challenges = [
        added && `${added} added`,
        linked && `${linked} linked to existing challenges`,
        updated && `${updated} updated`,
        missing && `${missing} no longer on CTFd`,
        skipped && `${skipped} not readable, tried again next time`,
      ].filter(Boolean)
      const announced = [
        announcements.added && `${announcements.added} added`,
        announcements.updated && `${announcements.updated} updated`,
        announcements.withdrawn && `${announcements.withdrawn} withdrawn`,
      ].filter(Boolean)
      const parts = [
        challenges.length > 0 && `Challenges: ${challenges.join(", ")}.`,
        announced.length > 0 && `Announcements: ${announced.join(", ")}.`,
      ].filter(Boolean)
      return `Synced. ${parts.join(" ") || "Nothing has changed."}`
    },
    announcementsFailure: {
      title: "New announcements could not be added.",
      reasons: {
        credential_rejected: "CTFd rejected the credential.",
        forbidden: "CTFd does not allow the account to read announcements.",
        not_offered: "This CTFd does not provide announcements.",
        redirected: "The address of the announcements leads to another page.",
        rate_limited:
          "CTFd limits the number of requests. The next sync tries again.",
        server_error:
          "CTFd reported a server error. The next sync tries again.",
        unexpected_response:
          "The response of CTFd was incomplete or in an unknown format.",
        too_large: "The response of CTFd is larger than Reecho reads.",
        unreachable: "CTFd did not respond. The next sync tries again.",
        address_not_allowed:
          "The server does not connect to the address of the announcements.",
        limit_reached:
          "The competition has reached the limit of 500 synced announcements, so new ones are left out.",
      } satisfies Record<AnnouncementsFailureReason, string>,
    },
    connection: "Connection",
    address: "Address",
    account: "Account",
    credential: "Credential",
    credentialKind: "Credential type",
    credentials: { token: "Access token", session: "Session cookie" },
    interval: "Interval in minutes",
    frequency: "Frequency",
    everyMinutes: (minutes: number) =>
      minutes === 1
        ? "Every minute while the competition runs"
        : `Every ${minutes} minutes while the competition runs`,
    opened: (challenges: number) =>
      challenges === 1
        ? "CTFd shows 1 challenge as opened by this account, because Reecho read it."
        : `CTFd shows ${challenges} challenges as opened by this account, because Reecho read them.`,
    change: "Change connection",
    remove: {
      title: "Remove the CTFd connection?",
      consequence:
        "Syncing stops and Reecho deletes the credential. The challenges and announcements stay as the team's own, the challenges with their state and findings, and can then be edited and deleted. Locked challenges that nobody has changed and that have no content are deleted. The credential stays valid on CTFd until you delete the token or log out there.",
      action: "Remove connection",
      pending: "Removing",
    },
    form: {
      addressHint: "The front page, not the page with the challenges.",
      changedAddress:
        "With the address of another CTFd, the challenges and announcements so far become the team's own, and locked challenges without content that nobody has changed are deleted. The next sync matches them by name.",
      addressMissing: "Enter the address of the CTFd.",
      whereToFind: {
        token:
          "Generated on CTFd under Settings, Access Tokens, and valid until the date that you give it there.",
        session:
          "The value of the cookie named session in a logged-in browser, for a CTFd that gives no token; it stops working when you log out there.",
      },
      credentialMissing: "Enter the credential.",
      credentialCleared:
        "The credential field was cleared. Enter it again to retry.",
      minutesHint: `From 1 to ${maxSyncMinutes}. Reecho syncs only while the competition runs, and once after the end.`,
      effects: {
        title: "Before you connect",
        reads:
          "Reecho opens every challenge to read it. It never submits a flag or unlocks a hint.",
        account:
          "The credential decides which account that is. Where the platform allows it, use a separate account in your team, not your own.",
        secret:
          "Reecho never shows the credential again. Every change of the connection needs it anew.",
      },
      submit: "Check and connect",
      submitting: "Checking",
    },
    accounts: {
      title: "CTFd accounts",
      unassigned:
        "Solves of an account without a member are shown with the name of the account.",
      solves: (count: number) => (count === 1 ? "1 solve" : `${count} solves`),
      noMember: "No member",
      chooseMember: "Choose a member",
      byName: "Match by name",
      memberOf: (account: string) => `Member of ${account}`,
      notChanged: "Member not changed.",
    },
    nameConflicts: {
      title: "Name conflicts",
      reason:
        "These challenges of the team have the name of one from CTFd, and Reecho cannot tell whether they are the same. Link those that are, and close or rename the others.",
      describe: ({ category, points }: Challenge) =>
        [
          category || "No category",
          points === null
            ? "no points"
            : points === 1
              ? "1 point"
              : `${points} points`,
        ].join(", "),
      link: "Link",
      linkNamed: (name: string) => `Link ${name}`,
      linking: "Linking",
      linkTitle: "Link to a challenge on CTFd",
      consequence: (becomesSolved?: boolean) =>
        [
          "This challenge keeps its state and history, and takes the rest from CTFd. The one that the sync added is deleted.",
          becomesSolved === undefined
            ? "If the team has solved it on CTFd, it also moves to solved, and work on it ends."
            : becomesSolved
              ? "The team has solved it on CTFd, so it also moves to solved, and work on it ends."
              : "Its state stays as it is.",
          "This cannot be undone.",
        ].join(" "),
      onCTFd: "Challenge on CTFd",
      linked: (name: string) => `CTFd now manages ${name}.`,
    },
  },
  noLongerAvailable: (name: string) => `${name} (no longer available)`,
  challengeHints: {
    title: "Hints",
    numbered: (number: number) => `Hint ${number}`,
    cost: (points: number) =>
      points === 1 ? "costs 1 point" : `costs ${points} points`,
    notUnlocked: "Not unlocked on CTFd.",
    summary: (count: number, unlocked: number) =>
      `${count}, ${unlocked} unlocked`,
    locked: "Locked",
    unlocked: "Unlocked",
    free: "free",
    howToUnlock:
      "Unlock hints on CTFd. Their text appears here after the next sync.",
    showWhole: "Show whole hint",
  },
  attachments: attachmentsEn,
  announcements: announcementsEn,
  writeup: writeupEn,
  ctftime: ctftimeEn,
  challengeVersions: challengeVersionsEn,
  newCompetition: "New competition",
  editCompetition: "Edit competition",
  competitionName: "Competition name",
  competitionNameMissing: "Enter a competition name.",
  dateTimeUnreadable: "Enter a date and time such as 2026-12-24 18:00.",
  timesHint: (timeZone: string) =>
    `Times are in ${timeZone}. Leave them empty while they are not known.`,
  openCalendar: (label: string) => `Choose a date for ${label.toLowerCase()}`,
  delete: "Delete",
  deleting: "Deleting",
  deleteCompetition: {
    title: "Delete this competition?",
    action: "Delete competition",
    effect:
      "Its challenges, writeups, flags and files disappear for the whole team. A captain can restore it on the team page within 30 days.",
    consequence:
      "Its challenges, writeups, flags and files disappear for the whole team, and API tokens limited to it stop reaching it. A captain can restore it on the team page within 30 days. Its files count toward the storage limit of the team until then.",
    typeName: "Type the competition name to confirm",
  },
  teams: "Teams",
  deleteTeam: {
    title: "Delete this team?",
    action: "Delete team",
    effect:
      "All members and their API tokens lose access at once. A captain can restore the team on the start page within 30 days.",
    pending: "Deleting team",
    consequence: (competitions: number, members: number) =>
      `Competitions: ${competitions}. Members: ${members}, who all lose access at once, with their API tokens. A captain can restore the team on the start page within 30 days. After that it is removed with its challenges, writeups, flags and files.`,
    typeName: "Type the team name to confirm",
  },
  deletedTeams: {
    title: "Deleted teams",
    justDeleted:
      "The team was deleted. A captain can restore it here within 30 days.",
    newHandle: (name: string, handle: string) =>
      `${name} was restored. Another team has its URL name, so it is now ${handle}.`,
    gone: (name: string) => `${name} can no longer be restored.`,
  },
  deletedItem: {
    deletedBy: "Deleted by {actor}",
    purgedAt: "Permanent deletion on",
    restore: "Restore",
    restoring: "Restoring",
  },
  deletedCompetitions: {
    title: "Deleted competitions",
    newHandle: (name: string, handle: string) =>
      `${name} was restored. Another competition has its URL name, so it is now ${handle}.`,
    gone: (name: string) => `${name} can no longer be restored.`,
  },
  overview: "Overview",
  nameAndUrl: "Name and URL",
  upcoming: "Upcoming",
  showAllCompetitions: (count: number) => `Show all (${count} more)`,
  noTime: "No time set",
  pointsOfTotal: (solved: string, total: string) =>
    `${solved} / ${total} points`,
  stuckCount: (count: number) => `${count} stuck`,
  awaitingReview: (count: number) => `${count} to review`,
  writeupsIncomplete: (count: number) =>
    count === 1 ? "1 incomplete writeup" : `${count} incomplete writeups`,
  home: "Home",
  noneRunning: "No competition is running.",
  ownClaims: "Challenges in work",
  writeupsDue: "Writeups to write",
  next: "Next",
  onTeamPages: "Competitions are on the team pages:",
  moreChallenges: (count: number) => `${count} more`,
  membersNow: "Members now",
  notWorking: (names: string) => `No active work: ${names}`,
  allMembers: "All members",
  moreItems: (count: number) => `${count} more`,
  recentActivity: "Recent activity",
  allActivity: "All activity",
  teamSettings: "Team settings",
  editTeam: "Edit team",
  teamActivity: {
    title: "Team activity",
    link: "Activity",
    detail:
      "Changes to the team, its members, invites, API tokens and competitions. People and competitions appear under their current names. Challenge activity is not listed, except deleted, restored and permanently deleted files.",
    formerMember: "a former member",
    // {actor}, {member}, {inviter}, {invite}, {token}, {competition}, {from}, {to}, {fromHandle} and {toHandle} stand for names.
    sentences: {
      teamCreated: "{actor} created the team {to}",
      teamDeleted: "{actor} deleted the team",
      teamRestored: "{actor} restored the team",
      teamRenamed: "{actor} renamed the team from {from} to {to}",
      handleChanged:
        "{actor} changed the URL name of the team from {fromHandle} to {toHandle}",
      claimTimeChanged:
        "{actor} changed the work time limit from {from} to {to} minutes",
      alsoHandleChanged: ", and its URL name from {fromHandle} to {toHandle}",
      joined: "{member} joined, invited by {inviter}",
      withInvite: " with the invite {invite}",
      joinedAsCaptain: "{member} joined as captain",
      passwordReset: "{actor} reset their password with a link",
      left: "{member} left the team",
      removed: "{actor} removed {member} from the team",
      madeCaptain: "{actor} made {member} a captain",
      madeMember: "{actor} removed the captain role from {member}",
      steppedDown: "{member} stepped down as captain",
      inviteAdded: "{actor} created the invite {invite}",
      unnamedInviteAdded: "{actor} created an invite without a name",
      inviteDeleted: "{actor} deleted the invite {invite}",
      unnamedInviteDeleted: "{actor} deleted an invite without a name",
      tokenAdded: "{actor} created the API token {token}",
      tokenRevoked: "{actor} revoked their API token {token}",
      otherTokenRevoked: "{actor} revoked the API token {token} of {member}",
      competitionAdded: "{actor} added the competition {competition}",
      competitionEdited: "{actor} edited the competition {competition}",
      competitionRenamed: "{actor} renamed the competition from {from} to {to}",
      competitionDeleted: "{actor} deleted the competition {competition}",
      competitionRestored: "{actor} restored the competition {competition}",
      fileDeleted: "{actor} deleted the file {file}",
      fileRestored: "{actor} restored the file {file}",
      filePurged: "{actor} permanently deleted the file {file}",
      expiredFilePurged:
        "{file}, which {actor} deleted, was permanently deleted",
      competitionLogoSet: "{actor} set the logo of {competition}",
      competitionLogoRemoved: "{actor} removed the logo of {competition}",
      competitionPurged:
        "{competition}, which {actor} deleted, was permanently deleted",
      announcementAdded: "{actor} added an announcement to {competition}",
      announcementsImported:
        "{actor} added {count} announcements to {competition}",
      announcementEdited: "{actor} edited an announcement of {competition}",
      announcementDeleted: "{actor} deleted an announcement of {competition}",
      announcementWithdrawn:
        "{actor} withdrew an announcement of {competition}",
      announcementRestored: "{actor} restored an announcement of {competition}",
      ctfdConnected: "{actor} connected {competition} to CTFd",
      ctfdConnectionChanged:
        "{actor} changed the CTFd connection of {competition}",
      ctfdDisconnected: "{actor} removed the CTFd connection of {competition}",
      ctfdSyncRequested: "{actor} requested a CTFd sync of {competition}",
      ctfdAccountMember:
        "{actor} assigned the CTFd account {account} of {competition} to {member}",
      ctfdAccountNoMember:
        "{actor} removed the member of the CTFd account {account} of {competition}",
      unknown: "{actor} made an unrecognized change",
    },
    changed: (fields: string) => `. Changed: ${fields}`,
    // Keys are field names of the server.
    competitionFields: {
      handle: "URL name",
      starts_at: "start",
      ends_at: "end",
      format: "format",
      website: "website",
      ctftime_url: "CTFtime URL",
      weight: "CTFtime weight",
      team_size: "team size",
      flag_format: "flag format",
      links: "links",
      description: "description",
    },
  },
  logo: {
    label: "Logo",
    upload: "Upload",
    replace: "Replace",
    remove: "Remove",
  },
  members: "Members",
  myPage: "My page",
  memberPage: {
    competitions: "Competitions",
    solved: (count: number) => `${count} solved`,
    solvedByCategory: "Solved by category",
    workedOn: "Worked on",
    noCompetitions: "No competition history",
  },
  memberCard: {
    solved: "Solved in this competition",
    filterBoard: "Filter board",
  },
  profile: {
    title: "Profile",
    edit: "Edit profile",
    discord: "Discord user name",
    copyDiscord: "Copy Discord user name",
    links: "Links",
    link: (number: number) => `Link ${number}`,
    linkLimit: (max: number) => `At most ${max} links.`,
    sameLink: (number: number) => `Same address as link ${number}.`,
    picture: "Picture",
    upload: "Upload",
    replacePicture: "Replace",
    removePicture: "Remove",
    bio: "Bio",
  },
  specialties: {
    title: "Specialties",
    limit: (count: number) => `At most ${count}.`,
    full: (count: number) => `At most ${count}. Remove one to choose another.`,
  },
  you: " (you)",
  roles: { captain: "Captain", member: "Member" },
  invitedBy: (user: string) => `Invited by ${user}`,
  makeCaptain: {
    title: "Make this member a captain?",
    consequence:
      "Captains can manage members and invites, and delete competitions.",
    action: "Make captain",
  },
  makeMember: {
    title: "Remove captain role?",
    consequence:
      "They stay in the team, but can no longer manage members and invites or delete competitions.",
    action: "Make member",
  },
  stepDown: {
    title: "Step down as captain?",
    consequence:
      "You stay in the team. Only another captain can make you captain again.",
    action: "Step down as captain",
  },
  removeMember: {
    title: "Remove this member from the team?",
    consequence:
      "They lose access to everything in the team at once. They can join again with an open invite.",
    action: "Remove from team",
    pending: "Removing",
  },
  leaveTeam: {
    title: "Leave this team?",
    consequence:
      "You lose access to everything in the team at once. You need an invite to join again.",
    action: "Leave team",
    pending: "Leaving",
  },
  invites: "Invites",
  noInvites: "No open invites.",
  newInvite: "New invite",
  expires: "Expires",
  usesLeft: (uses: number) => `${uses} ${uses === 1 ? "use" : "uses"} left`,
  createdBy: (user: string) => `Created by ${user}`,
  inviteName: "Name (optional)",
  inviteNameHint: "The whole team can see it. The invited person cannot.",
  inviteLifetime: "Expires after",
  days: (days: number) => `${days} ${days === 1 ? "day" : "days"}`,
  inviteUses: "Number of uses",
  inviteUsesInvalid: `Enter a whole number from 1 to ${maxInviteUses}.`,
  inviteCreated: {
    title: "Invite created",
    detail:
      "Copy the link now: it cannot be shown again. Anyone who has it can join the team.",
    link: "Invite link",
  },
  copyField: {
    copy: "Copy",
    copied: "Copied.",
    copyFailed: "Could not copy. The text is selected; copy it manually.",
  },
  done: "Done",
  deleteInvite: {
    title: "Delete this invite?",
    consequence: "Its link stops working. Members who already joined stay.",
  },
  apiTokens: "API tokens",
  ownApiTokens: "My API tokens",
  apiTokensPurpose:
    "Scripts and AI agents such as Claude Code read and update the challenges of one team with an API token.",
  noOwnApiTokens: "No API tokens yet.",
  teamApiTokensHint:
    "Scripts and AI agents such as Claude Code read and update the challenges of this team with these tokens. Members create their own in their settings.",
  noTeamApiTokens: "No member has an API token for this team.",
  tokenOwner: (owner: string) => `Owner: ${owner}`,
  newApiToken: "New API token",
  tokenName: "Token name",
  tokenNameMissing: "Enter a token name.",
  team: "Team",
  tokenCompetition: "Competition",
  loadingCompetitions:
    "Loading competitions. Until then the token covers all of them.",
  competitionsNotLoaded:
    "Could not load the competitions, so the token can only cover all of them.",
  everyCompetition: "All competitions",
  deletedCompetition: "Limited to a deleted competition",
  tokenAccess: "Access",
  readAndWrite: "Read and write",
  readOnly: "Read-only",
  tokenLifetime: "Expires after",
  neverExpires: "Does not expire",
  expired: "Expired",
  lastUsed: "Last used",
  neverUsed: "Never used",
  created: "Created",
  tokenCreated: {
    title: "API token created",
    detail:
      "Copy the token now: it cannot be shown again. Anyone who has it can act as you in the team.",
    token: "API token",
  },
  mcpConfiguration: {
    title: "MCP configuration",
    hint: "For Claude Code, Grok Build (formerly Cursor), Antigravity and Gemini CLI. Other clients may need another format. It holds the token.",
  },
  revoke: "Revoke",
  revoking: "Revoking",
  revokeApiToken: {
    title: "Revoke this API token?",
    consequence:
      "The client loses access at once, and its work on challenges ends. What it wrote stays.",
  },
  accountNameHint: "1 to 32 letters, digits, dots, dashes or underscores.",
  invitation: {
    title: "Join a team",
    newAccount: "Create an account to join this team.",
    existingAccount: "Log in to join this team.",
    asUser: "You have been invited to this team.",
    join: "Join team",
    joining: "Joining",
    haveAccount: "Use an existing account",
    needAccount: "Create an account",
    otherAccount: "Use another account",
  },
  inviteUnusable: {
    title: "This invite does not work",
    detail:
      "It has expired, was used up or was deleted. Ask a captain of the team for a new one.",
  },
  inviteMissing: {
    title: "Open the invite link again",
    detail:
      "This page does not keep the invite, and reloading does not restore it. Open the whole link that you were sent.",
  },
  startsIn: (time: string) => `Starts in ${time}`,
  timeLeft: (time: string) => `${time} left`,
  board: "Board",
  information: "Information",
  competitionInformation: "Competition information",
  noCompetitionInformation: "No competition information yet.",
  competitionGone:
    "This competition no longer exists, or you are no longer in the team.",
  scheduleAndFormat: "Schedule and format",
  timeZone: (timeZone: string) => `Times are in ${timeZone}.`,
  format: "Format",
  formats: {
    jeopardy: "Jeopardy",
    attack_defense: "Attack-defense",
    other: "Other",
  },
  teamSize: "Team size",
  atMostPeople: (count: number) =>
    `At most ${count} ${count === 1 ? "person" : "people"}`,
  weight: "CTFtime weight",
  flagFormat: "Flag format",
  copyFlagFormat: "Copy flag format",
  flagFormatNotCopied:
    "Could not copy. The text is selected; copy it manually.",
  links: "Links",
  website: "Website",
  competitionDescription: "Rules and notes",
  unspecifiedFormat: "Not specified",
  flagFormatHint: "Such as flag{...}. Do not enter a real flag.",
  moreLinks: "More links",
  linkLabel: "Name",
  linkAddress: "Address",
  linkLabelMissing: "Enter a name.",
  linkLabelTooLong: (max: number) => `Use at most ${max} characters.`,
  linkAddressInvalid:
    "Enter an address that starts with https:// or http://, without spaces or a user name, of at most 2000 characters.",
  addLink: "Add link",
  removeLink: (number: number) => `Remove link ${number}`,
  linkLimit: "At most 10 links.",
  competitionDescriptionHint:
    "The whole team can read this. Do not enter flags or passwords.",
  noChallenges: "No challenges yet.",
  jump: {
    title: "Jump to challenge",
    current: "Current",
    none: "No matching challenge.",
  },
  notRefreshed: "Could not refresh. This may be out of date.",
  noMatchingChallenges: "No challenge matches the filters.",
  searchChallenges: "Search name or category",
  category: "Category",
  stateProperty: "State",
  anyCategory: "All categories",
  whoIsWorking: "Member",
  anyMember: "All members",
  clearFilters: "Clear filters",
  newChallenge: "New challenge",
  deleteChallenge: {
    title: "Delete this challenge?",
    consequence:
      "It disappears for the whole team, with its activity. This cannot be undone.",
  },
  findings: "Findings",
  noFindings: "No findings yet.",
  noFindingsWith: (status: string) => `No finding is ${status.toLowerCase()}.`,
  allFindingsClosed: "Every finding is closed.",
  findingFilter: "Filter findings",
  notClosed: "Not closed",
  findingStatuses: {
    open: "Open",
    confirmed: "Confirmed",
    closed: "Closed",
  },
  closeReasons: {
    dead_end: "Dead end",
    invalid: "Invalid",
    duplicate: "Duplicate",
  },
  closeReason: "Close reason",
  closeReasonMeanings: {
    dead_end: "Tried, and it does not lead to the flag.",
    invalid: "The content is incorrect.",
    duplicate: "Same content as another finding.",
  },
  original: "Duplicate of",
  originalMissing: "Choose the original finding.",
  judgements: {
    confirm: {
      title: (finding: string) => `Confirm ${finding}`,
      label: "Verification",
      missing: "Enter how it was verified.",
      action: "Confirm",
      done: (finding: string) => `${finding} is confirmed.`,
    },
    overturn: {
      title: (finding: string) => `Overturn ${finding}`,
      label: "Reason for overturning",
      missing: "Enter the reason for overturning.",
      action: "Overturn",
      done: (finding: string) => `${finding} is open again.`,
    },
    reopen: {
      title: (finding: string) => `Reopen ${finding}`,
      label: "Reason for reopening",
      missing: "Enter the reason for reopening.",
      action: "Reopen",
      done: (finding: string) => `${finding} is open again.`,
    },
    close: {
      title: (finding: string) => `Close ${finding}`,
      label: "Evidence",
      missing: "Enter the evidence.",
      action: "Close",
      done: (finding: string) => `${finding} is closed.`,
    },
  },
  undo: "Undo",
  undoing: "Undoing",
  undoHint: "Undo is at the end of the page.",
  undone: (finding: string) => `Verdict on ${finding} undone.`,
  notUndone: (finding: string) => `Could not undo the verdict on ${finding}.`,
  verdictConflict: (status: string) =>
    `Not sent: someone else judged it first. This finding is now ${status.toLowerCase()}.`,
  findingChanged: "Someone else changed it first. Review it, then decide.",
  unsentNote: "Your note",
  duplicateOf: (original: string) => `Duplicate of ${original}`,
  overturned: "Overturned",
  reopened: "Reopened",
  undoneAgo: (age: string) => `Undone ${age} ago`,
  newFinding: "New finding",
  editFinding: (finding: string) => `Edit ${finding}`,
  findingTitle: "Title",
  findingTitleHint: "One-line summary. Do not put a flag in it.",
  findingTitleMissing: "Enter a title.",
  findingBody: "Details",
  basedOnLabel: "Based on",
  basedOnHint: "Earlier findings that this one builds on.",
  removeBasis: (finding: string) => `Remove ${finding}`,
  noSuchFinding: "No finding matches.",
  add: "Add",
  adding: "Adding",
  basedOn: "Based on ",
  ledTo: "Led to ",
  basisOverturned: "overturned",
  beforeUpdate: "Before challenge update",
  editedBy: (member: string, age: string) => `Edited by ${member} ${age} ago`,
  ago: (age: string) => `${age} ago`,
  othersWorking: (names: string, count: number) =>
    `${names} ${count === 1 ? "is" : "are"} working on it. Ask them or a captain to move it.`,
  showOlderComments: (count: number) => `Show ${count} older`,
  flags: "Flags",
  flagStatuses: {
    unsubmitted: "To check",
    accepted: "Accepted",
    rejected: "Rejected",
  },
  flag: "Flag",
  flagNotAscii: "Contains characters that are not ASCII.",
  newFlag: "Add flag",
  flagHint: "Reecho does not submit it. A member submits it to the CTF.",
  flagMissing: "Enter the flag.",
  flagBasedOnHint: "The findings that led to this flag.",
  flagSaved: "Flag saved.",
  flagKnown: (status: string) => `This flag already exists. Status: ${status}.`,
  flagFormatMismatch:
    "The flag does not match the flag format of the competition. Check it before you submit it.",
  flagNotKept: "The flag may not be saved. Add it again.",
  challengeMovesTo: (state: string) => `The challenge moves to ${state}.`,
  challengeStaysIn: (state: string) => `The challenge stays in ${state}.`,
  flagJudgments: {
    accepted: {
      action: "Mark accepted",
      title: "Mark flag as accepted",
      done: "Flag marked as accepted.",
    },
    rejected: {
      action: "Mark rejected",
      title: "Mark flag as rejected",
      done: "Flag marked as rejected.",
    },
    unsubmitted: {
      action: "Check again",
      title: "Check flag again",
      done: "Flag marked to check again.",
    },
  },
  flagNote: "Note (optional)",
  flagConflict: (status: string) =>
    `Not saved. Someone else has changed the status of this flag to ${status}.`,
  flagNotJudged: "The status of a flag may not be saved. Review the flag.",
  flagNoteLost: "The note was not kept.",
  copyFlag: "Copy flag",
  showMoreFlags: (count: number) => `Show ${count} more`,
  discussion: "Discussion",
  newComments: (count: number) => `${count} new`,
  toReview: (count: number) => `${count} to review`,
  findingList: "List",
  noComments: "No comments yet.",
  comment: "Comment",
  yourComment: "Your comment",
  commentMissing: "Enter a comment.",
  send: "Send",
  sending: "Sending",
  activity: "Activity",
  timeline: "Timeline",
  findingCount: (count: number) =>
    `${count} ${count === 1 ? "finding" : "findings"}`,
  showAllActors: (count: number) => `Show all ${count}`,
  resultWas: (result: string) => `Result: ${result}`,
  findingMap: {
    name: "Finding map",
    view: "View",
    challenge: "Challenge",
    moreFiles: (count: number) => `${count} more`,
    arrows: "Arrows point from basis to result.",
    zoomOut: "Zoom out",
    zoomIn: "Zoom in",
    fit: "Fit",
    fullScreen: "Full screen",
    leaveFullScreen: "Exit full screen",
    held: "Updates when the pointer leaves the map.",
    premiseOverturned: "Premise overturned",
    workedOnBy: (names: string[]) => `${names.join(", ")} working on it`,
    flags: (count: number, status: string) =>
      `${count} ${count === 1 ? "flag" : "flags"}: ${status.toLowerCase()}`,
  },
  showOlder: "Show older",
  labelled: (label: string) => `${label}: `,
  notifications: {
    title: "Notifications",
    withUnread: (count: number) => `Notifications, ${count} unread`,
    unread: "Unread",
    filter: "Filter",
    filters: { all: "All", unread: "Unread", mentions: "Mentions" },
    emptyFiltered: {
      unread: "No unread notifications.",
      mentions: "No mentions.",
    },
    viewAll: "View all",
    open: "View",
    others: (count: number) => `${count} more`,
    newCount: (count: number) => `${count} new notifications`,
    markRead: "Mark as read",
    markAllRead: "Mark all as read",
    markingRead: "Marking as read",
    markFailed: "Could not mark as read.",
    empty:
      "No notifications yet. Changes to challenges you take part in, and mentions of you, appear here.",
    deletedChallenge: "Deleted challenge",
    // What someone did. Their name goes before it.
    mentionedYou: "mentioned you",
    mentionedYouOn: (finding: string) => `mentioned you on ${finding}`,
    assignedYou: "assigned you",
    namedYouWriteupAuthor: "assigned you the writeup",
    imported: (count: number) =>
      count === 1 ? "added a challenge" : `added ${count} challenges`,
    announcementsImported: (count: number) =>
      count === 1 ? "added an announcement" : `added ${count} announcements`,
  },
  /** What someone did. Their name goes before it. */
  events: {
    added: "added the challenge",
    updated: (fields: string) => `changed the ${fields.toLowerCase()}`,
    moved: (from: string, to: string) => `moved it from ${from} to ${to}`,
    /** Stands between what one event tells. */
    separator: " and ",
    locked: "marked it as locked",
    unlocked: "marked it as unlocked",
    missing: "marked it as missing",
    listedAgain: "marked it as listed again",
    linked: "linked it to CTFd",
    takenOver: "took over the challenge",
    replaced: "unlinked it: its CTFd ID now belongs to another challenge",
    hintsUnlocked: (count: number) =>
      `added the content of ${count} ${count === 1 ? "hint" : "hints"}`,
    noted: "changed the note",
    assigned: (member: string) => `assigned ${member}`,
    assignedSelf: "assigned themselves",
    unassigned: (member: string) => `unassigned ${member}`,
    unassignedSelf: "unassigned themselves",
    startedWork: "started working on it",
    renewedWork: "renewed work on it",
    stoppedWork: "stopped working on it",
    stoppedWorkOf: (member: string) => `ended the work of ${member}`,
    workExpired: "stopped working on it (time expired)",
    findingAdded: (finding: string) => `added ${finding}`,
    findingEdited: (finding: string) => `edited ${finding}`,
    findingJudged: {
      confirmed: (finding: string) => `confirmed ${finding}`,
      overturned: (finding: string) => `overturned ${finding}`,
      reopened: (finding: string) => `reopened ${finding}`,
      dead_end: (finding: string) => `closed ${finding} as a dead end`,
      invalid: (finding: string) => `closed ${finding} as invalid`,
      duplicate: (finding: string) => `closed ${finding} as a duplicate`,
    },
    verdictUndone: (finding: string) => `undid the verdict on ${finding}`,
    commented: "commented",
    commentedOn: (finding: string) => `commented on ${finding}`,
    flagAdded: "added a flag",
    flagJudged: {
      accepted: "marked a flag as accepted",
      rejected: "marked a flag as rejected",
      unsubmitted: "marked a flag to check again",
    },
    fileAdded: "added a file",
    fileDeleted: "deleted a file",
    fileRestored: "restored a file",
    filePurged: "permanently deleted a file",
    expiredFilePurged: "deleted a file, which is now permanently deleted",
    fileVersionAdded: (version: number) => `added version ${version} of a file`,
    announcementAdded: "added an announcement",
    announcementEdited: {
      text: "changed an announcement",
      linked: "linked an announcement",
      unlinked: "unlinked an announcement",
      withdrawn: "withdrew an announcement",
      restored: "restored an announcement",
    },
    announcementDeleted: "deleted an announcement",
    writeupAdded: "added the writeup",
    writeupUpdated: "updated the writeup",
    writeupCompleted: "marked the writeup as complete",
    writeupReopened: "reopened the writeup",
    writeupAuthorNamed: (name: string) => `assigned the writeup to ${name}`,
    writeupAuthorSelf: "assigned themselves the writeup",
    writeupAuthorReset: "returned the writeup to its default writer",
    unknown: "made an unrecognized change",
    formerMember: "a former member",
  },
  editChallenge: "Edit challenge",
  discardInput: {
    title: "Discard your input?",
    consequence: "Your input is not saved.",
    keepEditing: "Keep editing",
    discard: "Discard",
  },
  editConflict: {
    announcement:
      "Someone else changed this announcement while you were editing",
    writeup: "This writeup changed while you were writing",
    competition: "Someone else changed this competition while you were editing",
    finding: "Someone else changed this finding while you were editing",
    challenge: "Someone else changed this challenge while you were editing",
    detail:
      "Nothing is saved yet. Your changes are still below. Check them, then save again.",
    replaced: "You changed this too. Saving replaces it with yours.",
    applied: "Already applied to the form below.",
  },
  noValue: "none",
  changedText: "Changes",
  removedText: "removed",
  addedText: "added",
  unchangedText: "Unchanged text left out.",
  challengeName: "Challenge name",
  author: "Author",
  challengeNameMissing: "Enter a challenge name.",
  points: "Points",
  connection: "Connection",
  connectionHint: "Such as nc example.com 1337 or an address.",
  description: "Description",
  hints: "Hints",
  pictures: "Images",
  files: "Files",
  copyConnection: "Copy connection",
  textNotCopied: "Could not copy. The text is selected; copy it manually.",
  pointCount: (points: number) =>
    `${points} ${points === 1 ? "point" : "points"}`,
  forAge: (age: string) => `for ${age}`,
  challengeGone:
    "This challenge no longer exists, or you are no longer in the team. Changes cannot be saved.",
  noCards: "None",
  challengeStates: "States",
  states: {
    open: "Open",
    doing: "Doing",
    stuck: "Stuck",
    review: "Review",
    solved: "Solved",
    closed: "Closed",
  },
  workingNow: "Working now",
  solver: "Solver",
  moreWorking: (count: number) => `+${count} more working`,
  stuckFor: (age: string) => `Stuck for ${age}`,
  clientsAtWork: (names: string) => `Client: ${names}`,
  ownChallenges: "My challenges",
  unclaimed: "Unclaimed",
  needsAttention: "Needs attention",
  flagToCheck: "Flag to check",
  flagsToCheck: (count: number, age: string) =>
    `${count} ${count === 1 ? "flag" : "flags"} to check for ${age}`,
  startWork: "Start work",
  startingWork: "Starting",
  endWork: "End work",
  endingWork: "Ending",
  endWorkOf: (member: string) => `End work of ${member}`,
  workRenewed: (challenge: string) => `Work on ${challenge} renewed.`,
  workEnded: (challenge: string) => `Work on ${challenge} ended.`,
  workStarted: (challenge: string) => `Work on ${challenge} started.`,
  renew: "Renew",
  addWorkNote: "Add note",
  editWorkNote: "Edit note",
  workNote: "Note",
  claimTime: "Work time limit",
  claimTimeMinutes: "Minutes",
  claimTimeEffect:
    "Work on a challenge ends after this long without an update, and a challenge in Doing with nobody on it returns to Open. From 15 to 1440.",
  workNoteHint: "The whole team can read this. Do not put a flag in it.",
  addWorkResult: "Add result",
  latestResult: "Latest result",
  workResult: "Result",
  workResultMissing: "Enter the result.",
  collapseColumn: (state: string) => `Collapse ${state}`,
  expandColumn: (state: string, count: number) => `Expand ${state}, ${count}`,
  stateIs: (state: string) => `State: ${state}`,
  moveTo: "Move to",
  moving: "Moving",
  cardKeys:
    "Press Enter to open the challenge. Press Space to pick up the card, the left and right arrow keys to choose a state, and Space to put it down. Escape cancels.",
  cardLifted: (challenge: string, state?: string) =>
    state ? `${challenge}: over ${state}.` : `${challenge}: over no state.`,
  cardMoved: (challenge: string, state: string) =>
    `${challenge} moved to ${state}.`,
  cardReturned: (challenge: string) => `${challenge} went back to its place.`,
  unseenState: "State changed since you last opened it",
  listSeparator: ", ",
  sentences: (first: string, second: string) => `${first} ${second}`,
  notMoved: "Could not move it.",
  movedByOthers: (state: string) =>
    `Not moved: someone else moved it first. It is now in ${state}.`,
  notSavedAfterChange: "Your changes were not saved: it changed first.",
  moreFailures: (count: number) =>
    count === 1 ? "1 more failure" : `${count} more failures`,
  inputKept: (place: string) =>
    `Your input is kept for the next time you open ${place}.`,
  noteKept: (place: string) =>
    `Your note is kept for the next time you open ${place}.`,
  showInput: "Show your input",
  enteredInput: "Your input",
  quoted: (title: string) => `“${title}”`,
  commentFormOf: (finding: string) => `the comment form of ${finding}`,
  discussionForm: "the comment form of the discussion",
  challengeDeleted: "Not moved: someone else deleted this challenge.",
  stateNote: {
    hint: "The whole team can read this. Do not put a flag in it.",
    stuck: {
      title: "Mark as stuck",
      label: "Blocker and help needed (optional)",
      action: "Move to Stuck",
      missing: undefined as string | undefined,
    },
    closed: {
      title: "Close challenge",
      label: "Reason for closing",
      action: "Close challenge",
      missing: "Enter a reason." as string | undefined,
    },
  },
  renderFailure: {
    title: "Could not show this page",
    detail: "The page ran into an error. The browser console has the details.",
  },
  toReecho: "Go to Reecho",
  markdown: {
    details: "Details",
    viewSource: "View source",
    hideSource: "Hide source",
    viewSourceOf: (name: string) => `View source: ${name}`,
    hideSourceOf: (name: string) => `Hide source: ${name}`,
    sourceHasMore: "The source has more than is shown here.",
    image: "Image",
    originalPicture: "Open original",
    imageNamed: (name: string) => `Image: ${name}`,
    enlarge: (name: string) => `Enlarge ${name}`,
    pictureFailed: "The image could not be loaded.",
    done: "Done",
    notDone: "Not done",
    copyCode: "Copy code",
    codeBlock: "Code",
    table: "Table",
    copied: "Copied.",
    copyFailed: "Could not copy. The code is selected; copy it manually.",
  },
  editor: {
    references: "Findings and challenges",
    challenges: "Challenges",
    referencesFound: (count: number) =>
      `${count} ${count === 1 ? "entry" : "entries"} to link.`,
    moreMatches: (count: number) =>
      `${count} more ${count === 1 ? "matches" : "match"}. Type to narrow.`,
    members: "Members",
    membersFound: (count: number) =>
      `${count} ${count === 1 ? "member" : "members"} to mention`,
    edit: "Edit",
    preview: "Preview",
    reference: "Reference",
    empty: "Nothing to preview.",
    formatting: "Formatting",
    bold: "Bold",
    code: "Code",
    codeBlock: "Code block",
    link: "Link",
    list: "List",
    bytesUsed: (bytes: number, maxBytes: number) =>
      `${bytes.toLocaleString("en")} of ${maxBytes.toLocaleString("en")} bytes used.`,
    tooLong: (bytes: number, maxBytes: number) =>
      `Too long: ${bytes.toLocaleString("en")} bytes. Use at most ${maxBytes.toLocaleString("en")}.`,
  },
  clientOf: (client: string, owner: string) => `${client}, client of ${owner}`,
  timeRows: {
    now: (clock: string) => `Now ${clock}`,
    end: (clock: string) => `End ${clock}`,
    laterActivity:
      "There is activity after the end, which the timeline does not show.",
    timeShown: "Time shown",
    lastHours: (hours: number) => `${hours} h`,
    wholeTime: "All",
    runningClaim: (start: string, left: string) =>
      `Since ${start}, ${left} left`,
    endedClaim: (start: string, length: string) =>
      `From ${start} for ${length}`,
    workDetails: "Work details",
    openChallenge: "Open challenge",
    client: (client: string) => `Client ${client}`,
    clientsOf: (owner: string, count: number) =>
      count === 1 ? `1 client of ${owner}` : `${count} clients of ${owner}`,
  },
  dashboard: {
    title: "Dashboard",
    addOnBoard: "Add one on the board",
    points: "Points solved",
    part: (part: string, whole: string) => `${part} of ${whole}`,
    ago: (age: string) => `${age} ago`,
    showAll: (count: number) => `Show all ${count}`,
    showLess: "Show less",
    noChallengesToReview: "No challenges to review.",
    noUnsubmittedFlag: "no flag to check",
    flagsFrom: (count: number, oldestActor: string) =>
      count === 1
        ? `flag from ${oldestActor}`
        : `${count} flags, the oldest from ${oldestActor}`,
    needingAttentionFor: "Needs attention for",
    noneNeedingAttention: "No challenges need attention.",
    workingMembers: (working: number, members: number) =>
      `${working} of ${members} working`,
    workingClients: (count: number) =>
      `${count} ${count === 1 ? "client" : "clients"} working`,
    idle: (age: string) => `idle for ${age}`,
    noActivity: "no activity",
    leftTeam: "left the team",
    endReasons: {
      released: "Ended",
      expired: "Expired",
      solved: "Challenge solved",
      closed: "Challenge closed",
      left: "Left the team",
    },
    pointsByCategory: "Points by category",
    noCategory: "No category",
    noPoints: "No challenge has points.",
    changes: "Changed since your last visit",
    noEarlierVisit:
      "This browser has no record of an earlier visit. After a break of 30 minutes, this lists what changed in between.",
    noChanges: "No changes.",
    isNew: "New",
    movedTo: "to",
    changeCounts: {
      findings: (count: number) =>
        `${count} new ${count === 1 ? "finding" : "findings"}`,
      verdicts: (count: number) =>
        `${count} ${count === 1 ? "verdict" : "verdicts"}`,
      flags: (count: number) =>
        `${count} new ${count === 1 ? "flag" : "flags"}`,
      flagJudgments: (count: number) =>
        `${count} ${count === 1 ? "flag" : "flags"} judged`,
      announcements: (count: number) =>
        `${count} new ${count === 1 ? "announcement" : "announcements"}`,
      comments: (count: number) =>
        `${count} ${count === 1 ? "comment" : "comments"}`,
      claims: (count: number) =>
        `work started ${count === 1 ? "once" : `${count} times`}`,
      edits: (count: number) => `${count} ${count === 1 ? "edit" : "edits"}`,
    },
  },
  theme: { label: "Theme", system: "System", light: "Light", dark: "Dark" },
  desktopNotifications: {
    label: "Desktop notifications",
    on: "On",
    off: "Off",
    scope:
      "Mentions and verdicts on your findings. This browser only, while a tab of Reecho is open.",
    unavailable: {
      denied:
        "Blocked by the browser. Allow notifications in its settings for this site.",
      unsupported: "Not supported by this browser. Use a desktop browser.",
      insecure: "Requires HTTPS. Open Reecho at its https:// address.",
    },
  },
}

export type Text = typeof en
