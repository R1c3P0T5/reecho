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
  theme: { label: "Theme", system: "System", light: "Light", dark: "Dark" },
}

export type Text = typeof en
