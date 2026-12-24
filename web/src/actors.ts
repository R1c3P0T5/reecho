import type { Actor, EventActor } from "@/api"

export const systemNames = { ctfd: "CTFd" }

export const actorName = ({ user, agent, system }: EventActor) => {
  if (system) return systemNames[system]
  return agent ? `${user.name} / ${agent.name}` : user.name
}

/** False for the agents of the user. */
export const isUser = ({ user, agent }: Actor, userId: string) =>
  user.id === userId && !agent

export const isSameActor = (a: Actor, b: EventActor) =>
  a.user.id === b.user?.id && a.agent?.id === b.agent?.id
