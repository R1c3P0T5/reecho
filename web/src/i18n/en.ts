import { maxInviteUses, minPasswordLength } from "@/api"

export const en = {
  loading: "Loading",
  retry: "Try again",
  logIn: "Log in",
  loggingIn: "Logging in",
  logInTo: (host: string) => `Log in to ${host}`,
  logOut: "Log out",
  logOutFailed: "Could not log out.",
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
  show: "Show",
  hide: "Hide",
  showPassword: (label: string) => `Show ${label.toLowerCase()}`,
  hidePassword: (label: string) => `Hide ${label.toLowerCase()}`,
  saving: "Saving",
  requiredChange: {
    title: "Set a new password",
    reason: "This password is temporary. Replace it to continue.",
    submit: "Save and continue",
  },
  noAnswer: (host: string) =>
    `No answer from ${host}. Check that Reecho is running.`,
  unexpectedAnswer: (httpStatus: number) =>
    `Unexpected answer, HTTP ${httpStatus}. Check the Reecho or proxy log.`,
  // Keys are server error codes.
  errors: {
    wrong_credentials: "Wrong name or password.",
    wrong_password: "The current password is wrong.",
    invalid_password: `The password is too short or too long. Use at least ${minPasswordLength} characters and at most 1024 bytes.`,
    password_reused: "Choose a password that differs from the current one.",
    invalid_title:
      "Use 1 to 64 characters. At least one must be visible, and none may be a control character.",
    invalid_handle:
      "Use 1 to 32 letters, digits, dots, dashes or underscores, and not just one or two dots.",
    handle_taken: "This address name is taken. Choose another one.",
    version_conflict:
      "Someone else has changed this. Copy what you want to keep, then close this and open it again.",
    invalid_times: "The end must be after the start.",
    action_not_allowed: "Only a captain of the team can do this.",
    last_captain:
      "A team needs at least one captain. Make another member captain first.",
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
    forbidden:
      "The server took this for a request from another site. Check that the proxy keeps the Host header.",
  },
  nameUnchanged: "This is your name already. Enter a new one.",
  changeName: "Change name",
  nameChangeEffect:
    "You log in with this name. Everything you did will show the new one, and others can take the old one.",
  changePassword: "Change password",
  passwordChangeEffect: "Changing it logs you out everywhere else.",
  passwordChanged: "Password changed. You are logged out everywhere else.",
  close: "Close",
  menu: "Menu",
  openMenu: "Open menu",
  account: "Account",
  accountOf: (user: string) => `Account of ${user}`,
  role: "Role on this server",
  administrator: "System administrator",
  user: "User",
  userSettings: "Your settings",
  mainNavigation: "Main",
  pageNotFound: {
    title: "Page not found",
    detail:
      "There is no page at this address, or it belongs to a team that you are not in.",
  },
  systemLog: {
    title: "System log",
    detail:
      "What happened to the accounts on this server, under their current names. Each client address is cleared after 180 days, and commands on the server have none.",
    empty: "Nothing recorded yet.",
    showOlder: "Show older entries",
    address: "Client address",
    // {actor}, {subject}, {inviter}, {from} and {to} stand for names.
    sentences: {
      accountCreated: "The account {subject} was created on the server",
      signedUp: "{subject} signed up, invited by {inviter}",
      loggedIn: "{subject} logged in",
      loginRefused: "Login as {subject} refused: wrong password",
      unknownLoginRefused: "Login refused: no account had the name entered",
      loggedOut: "{subject} logged out",
      passwordChanged: "{subject} changed their password",
      passwordChangeRefused:
        "Password change by {subject} refused: wrong current password",
      passwordReset: "The password of {subject} was reset on the server",
      renamed: "{from} changed their name to {to}",
      renameRefused: "Name change by {subject} refused: wrong password",
      unknownAbout: "Something that this page cannot name, about {subject}",
      unknown: "Something that this page cannot name",
      nowNamed: ", now {subject}",
      doneBy: " (by {actor})",
    },
  },
  language: "Language",
  sidebar: {
    label: "Sidebar",
    expanded: "Always expanded",
    hover: "Expand on hover",
    collapsed: "Always collapsed",
  },
  competitions: "Competitions",
  toCompetitions: "Go to the competitions",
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
    title: "You are not in a team yet",
    detail:
      "Competitions belong to a team. Create one, or open an invite link from the captain of an existing team.",
  },
  cancel: "Cancel",
  create: "Create",
  creating: "Creating",
  newTeam: "New team",
  teamName: "Team name",
  teamNameMissing: "Enter a team name.",
  handle: "Address name",
  handleRule: "1 to 32 letters, digits, dots, dashes or underscores.",
  handleMissing: "Enter an address name.",
  teamAddress: (handle: string) =>
    `Addresses of the team start with /teams/${handle}.`,
  changedTeamAddress: (handle: string) =>
    `Addresses of the team start with /teams/${handle}. If you change this, old links stop working.`,
  save: "Save",
  edit: "Edit",
  actionsFor: (name: string) => `Actions for ${name}`,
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
    consequence: "It disappears for the whole team. This cannot be undone.",
  },
  teams: "Teams",
  teamSettings: "Team settings",
  editTeam: "Edit team",
  members: "Members",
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
    title: "Take the captain role away?",
    consequence:
      "They stay in the team, but can no longer manage members and invites or delete competitions.",
    action: "Make member",
  },
  stepDown: {
    title: "Give up your captain role?",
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
      "You lose access to everything in the team at once. You need an invite to come back.",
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
    copy: "Copy",
    copied: "Copied.",
    copyFailed:
      "The browser refused to copy. The link is selected, copy it yourself.",
    done: "Done",
  },
  deleteInvite: {
    title: "Delete this invite?",
    consequence: "Its link stops working. Members who already joined stay.",
  },
  accountNameHint: "1 to 32 letters, digits, dots, dashes or underscores.",
  invitation: {
    title: "Join a team",
    newAccount: "Create an account to join this team.",
    existingAccount: "Log in to join this team.",
    asUser: "You have been invited to this team.",
    join: "Join team",
    joining: "Joining",
    haveAccount: "I already have an account",
    needAccount: "I need a new account",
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
      "This page does not keep the invite, so reloading it is not enough. Open the whole link that you were sent.",
  },
  toReecho: "Go to Reecho",
  theme: { label: "Theme", system: "System", light: "Light", dark: "Dark" },
}

export type Text = typeof en
