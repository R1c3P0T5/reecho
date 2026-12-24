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
  overview: "Overview",
  account: "Account",
  accountOf: (user: string) => `Account of ${user}`,
  role: "Role",
  administrator: "System administrator",
  member: "User",
  userSettings: "Your settings",
  mainNavigation: "Main",
  pageNotFound: {
    title: "Page not found",
    detail: "There is no page at this address.",
    home: "Go to the overview",
  },
  language: "Language",
  sidebar: {
    label: "Sidebar",
    expanded: "Always expanded",
    hover: "Expand on hover",
    collapsed: "Always collapsed",
  },
  serverStatus: {
    checking: {
      title: "Checking the server",
      detail: (host: string) => `Waiting for ${host} to answer.`,
    },
    healthy: {
      title: "Server is running",
      detail: (host: string) => `${host} is ready.`,
    },
    failing: {
      title: "Server has a problem",
      detail: (httpStatus: number) =>
        `/healthz answered with HTTP ${httpStatus}. Check the Reecho or proxy log.`,
    },
    unreachable: {
      title: "Server is unreachable",
      detail: (host: string) =>
        `Check that Reecho is running at ${host}. This page keeps trying.`,
    },
  },
  theme: { label: "Theme", system: "System", light: "Light", dark: "Dark" },
}

export type Text = typeof en
