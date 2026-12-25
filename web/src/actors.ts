import type { Actor, EventActor } from "@/api"

export const systemNames = { ctfd: "CTFd" }

export const actorName = ({ user, client, system }: EventActor) => {
  if (system) return systemNames[system]
  return client ? `${user.name} / ${client.name}` : user.name
}

/** False for the clients of the user. */
export const isUser = ({ user, client }: Actor, userId: string) =>
  user.id === userId && !client

export const isSameActor = (a: Actor, b: EventActor) =>
  a.user.id === b.user?.id && a.client?.id === b.client?.id
