export const en = {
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
