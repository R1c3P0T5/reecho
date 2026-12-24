import { minPasswordLength } from "@/api"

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
    invalid_times: "The end must be after the start.",
    action_not_allowed: "Only a captain of the team can do this.",
    last_captain:
      "A team needs at least one captain. Make another member captain first.",
    not_found: "It no longer exists, or you are no longer in the team.",
    too_many_requests: "Too many attempts. Wait a minute, then try again.",
    busy: "The server is busy. Try again in a moment.",
    forbidden:
      "The server took this for a request from another site. Check that the proxy keeps the Host header.",
  },
  changePassword: "Change password",
  passwordChangeEffect: "Changing it logs you out everywhere else.",
  passwordChanged: "Password changed. You are logged out everywhere else.",
  close: "Close",
  menu: "Menu",
  openMenu: "Open menu",
  account: "Account",
  accountOf: (user: string) => `Account of ${user}`,
  role: "Role",
  administrator: "System administrator",
  user: "User",
  userSettings: "Your settings",
  mainNavigation: "Main",
  pageNotFound: {
    title: "Page not found",
    detail:
      "There is no page at this address, or it belongs to a team that you are not in.",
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
  teamSettings: "Team settings",
  rename: "Rename",
  renameTeam: "Rename team",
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
  theme: { label: "Theme", system: "System", light: "Light", dark: "Dark" },
}

export type Text = typeof en
